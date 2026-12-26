import {
  Box3, Color, DoubleSide, Frustum, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Scene,
  Vector3, WebGLRenderTarget, type Material, type Object3D, type PerspectiveCamera, type Texture, type WebGLRenderer,
} from 'three';
import { reflectedMooncap } from './MooncapLight';
import { planting } from './VisiblePlants';

// Keep disconnected pools and the meanders of narrow channels separate. A
// single bounding sphere would draw the entire reflection from most of a valley.
function wetPatches(water: Mesh) {
  const { index, attributes: { position } } = water.geometry;
  const cells = new Map<number, Box3>();
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const read = (v: Vector3, i: number) =>
    v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(water.matrixWorld);
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    read(a, i);
    read(b, i + 1);
    read(c, i + 2);
    const key = 1024 * Math.floor((a.x + b.x + c.x) / 6) + Math.floor((a.z + b.z + c.z) / 6);
    let cell = cells.get(key);
    if (!cell) cells.set(key, cell = new Box3());
    cell.expandByPoint(a).expandByPoint(b).expandByPoint(c);
  }
  return [...cells.values()];
}

type Landmark = Mesh<Mesh['geometry'], Material & { color: Color; map: Texture | null }>;

interface Reflection {
  source: Landmark;
  world: Matrix4;
  root?: Matrix4;
  tint?: Color;
  bounds: Box3;
  moving: boolean;
  active: boolean;
}

interface Batch {
  proxy: Mesh<Mesh['geometry'], MeshBasicMaterial>;
  entries: Reflection[];
}

// Group identical planks, posts and trees into a draw each. For foliage, use
// the permanent planting, as the main camera compacts its own visible set.
function collect(scene: Object3D, moving: Object3D[]) {
  const groups = new Map<string, Reflection[]>();
  scene.traverse(root => {
    const planted = root instanceof InstancedMesh && root.geometry.userData.reflectInPond;
    if (!planted && !root.userData.reflectInPond) return;
    const animate = root.userData.reflectInPond === 'moving';
    if (animate) moving.push(root);
    root.updateWorldMatrix(true, true);
    root.traverse(source => {
      if (!(source instanceof Mesh) || (!planted && source instanceof InstancedMesh)) return;
      const { material, geometry } = source;
      if (!material.color || (material.transparent && !material.alphaTest && !material.userData.treeSightline)) return;
      const key = planted || source.morphTargetInfluences ? source.uuid : geometry.uuid + material.uuid;
      let batch = groups.get(key);
      if (!batch) groups.set(key, batch = []);
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const roots = planted ? planting(root) : undefined;
      for (let i = 0; i < (roots?.count ?? 1); i++) {
        const world = source.matrixWorld.clone();
        const pose = roots ? new Matrix4() : undefined;
        if (pose && roots) {
          roots.getMatrixAt(i, pose);
          world.multiply(pose);
        }
        const bounds = geometry.boundingBox.clone().applyMatrix4(world);
        const tint = roots && planted && root.instanceColor ? new Color() : undefined;
        if (tint && roots) roots.getColorAt(i, tint);
        batch.push({ source, world, root: pose, tint, bounds, moving: animate, active: false });
      }
    });
  });
  return groups.values();
}

function visible(object: Object3D): boolean {
  return object.visible && (!object.parent || visible(object.parent));
}

/** One linear-light target per active watershed. Reflect only the selected
 * landmarks and actors, clipping their submerged parts in the bank material.
 * Borrow geometry and cutouts without touching the live graph or its lights. */
export class PondMirror {
  private readonly banks = new Scene();
  private readonly target = new WebGLRenderTarget(576, 324);
  private readonly last = new Matrix4();
  private readonly clip = new Matrix4();
  private readonly view = new Frustum();
  private readonly clear = new Color();
  private readonly mirror = new Matrix4();
  private readonly eye = new Vector3();
  private readonly sun = new Vector3(0, 1, 0);
  private readonly patches: Box3[];
  private readonly active: Box3[] = [];
  private readonly moving: Object3D[] = [];
  private readonly batches: Batch[] = [];
  private readonly reflectedView = new Matrix4();
  private readonly tide?: { value: number };
  private lastTide = -1;
  private lastWind = -1;
  readonly texture = this.target.texture;
  readonly height: number;

  constructor(private readonly scene: Scene, private readonly water: Mesh) {
    water.updateWorldMatrix(true, false);
    this.patches = wetPatches(water);
    // The alder spring drops just 26 mm from one basin to the other. Project
    // both at the mean level and correct the height in the surface shader.
    const bounds = new Box3().setFromObject(water);
    this.height = (bounds.min.y + bounds.max.y) / 2;
    this.mirror.makeScale(1, -1, 1).setPosition(0, this.height * 2, 0);
    const light = scene.userData.lightingRig?.sun;
    if (light) this.sun.subVectors(light.position, light.target.position).normalize();

    this.tide = scene.userData.season?.tide;
    this.lastTide = this.tide?.value ?? 0;
    this.install(scene);
  }

  private install(root: Object3D) {
    for (const entries of collect(root, this.moving)) {
      if (!entries.length) continue;
      const { source, root } = entries[0];
      const { geometry, material } = source;
      const pigment = new MeshBasicMaterial({
        color: material.color, map: material.map, vertexColors: material.vertexColors,
        alphaTest: material.alphaTest, side: DoubleSide,
      });
      pigment.customProgramCacheKey = () => root ? 'planted-bank:' + material.customProgramCacheKey() : 'reflected-bank';
      pigment.onBeforeCompile = (shader, renderer) => {
        if (root) {
          // Keep the mooncaps' actual unfolding and wind, but shade them
          // like the other reflected landmarks without a second light rig.
          const fragment = shader.fragmentShader;
          material.onBeforeCompile(shader, renderer);
          shader.fragmentShader = fragment;
          if (material.userData.mooncap) reflectedMooncap(shader);
        }
        shader.uniforms.waterHeight = { value: this.height };
        shader.uniforms.bankSun = { value: this.sun };
        shader.vertexShader = 'uniform float waterHeight; uniform vec3 bankSun; varying vec2 bankLight;\n' +
          shader.vertexShader.replace('#include <project_vertex>', `
            #include <project_vertex>
            vec4 bankPoint = vec4(transformed,1.);
            vec3 bankNormal = normal;
            #ifdef USE_INSTANCING
              bankPoint = instanceMatrix * bankPoint;
              bankNormal = mat3(instanceMatrix) * bankNormal;
            #endif
            // Undo the Y reflection for lighting, retain it for clipping.
            vec3 n = inverseTransformDirection(normalMatrix * bankNormal, viewMatrix) * vec3(1.,-1.,1.);
            float above = waterHeight - (modelMatrix * bankPoint).y;
            bankLight = vec2(above,.47+.14*n.y+.69*max(.0,dot(n,bankSun)));
          `);
        shader.fragmentShader = 'varying vec2 bankLight;\n' + shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>', 'if(bankLight.x<0.) discard; diffuseColor.rgb*=bankLight.y;');
      };
      const proxy = root || entries.length > 1
        ? new InstancedMesh(geometry, pigment, entries.length) : new Mesh(geometry, pigment);
      proxy.matrixAutoUpdate = proxy.matrixWorldAutoUpdate = proxy.frustumCulled = false;
      proxy.matrixWorld.copy(this.mirror);
      if (root) proxy.matrixWorld.multiply(source.matrixWorld);
      this.banks.add(proxy);
      this.batches.push({ proxy, entries });
    }
  }

  // Project the bounds through the eye onto the water. A visible tree above
  // a channel only contributes if its reflected rays actually cross the wet area.
  private overlaps({ min, max }: Box3) {
    if (max.y < this.height) return false;
    const { x, y, z } = this.eye;
    const a = (y - this.height) / (y + max.y - 2 * this.height);
    const b = (y - this.height) / (y + Math.max(min.y, this.height) - 2 * this.height);
    const x0 = x + (min.x - x) * (min.x < x ? b : a);
    const x1 = x + (max.x - x) * (max.x > x ? b : a);
    const z0 = z + (min.z - z) * (min.z < z ? b : a);
    const z1 = z + (max.z - z) * (max.z > z ? b : a);
    // Include a margin for ripples, especially at grazing angles.
    const pad = .23 + .055 * Math.max(Math.abs(x0 - x), Math.abs(x1 - x), Math.abs(z0 - z), Math.abs(z1 - z));
    for (const patch of this.active) {
      if (x1 + pad >= patch.min.x && x0 - pad <= patch.max.x &&
          z1 + pad >= patch.min.z && z0 - pad <= patch.max.z) return true;
    }
    return false;
  }

  render(renderer: WebGLRenderer, camera: PerspectiveCamera) {
    if (!visible(this.water)) return;
    camera.updateWorldMatrix(true, false);
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    if (this.eye.y <= this.height) return;
    this.clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.view.setFromProjectionMatrix(this.clip);
    this.active.length = 0;
    for (const patch of this.patches) if (this.view.intersectsBox(patch)) this.active.push(patch);
    if (!this.active.length) return;

    // The mirror runs before the main render updates world transforms. A
    // stationary camera can still see a running gardener or revolving sail.
    const tide = this.tide?.value ?? 0;
    // The last repair plants an additional bed while the valley is active.
    // Discover it at the start of the wave, including when the pool was off camera.
    if (this.lastTide === 0 && tide > 0) this.scene.traverse(object => {
      if (object instanceof InstancedMesh && object.geometry.userData.reflectInPond &&
          !this.batches.some(batch => batch.entries[0].source === object)) this.install(object);
    });
    // The bloom wave and wind deform planted instances in the vertex
    // shader. No matrix changes as they bend. Refresh only if a visible bed
    // is reflected, and retain the cached view when its clock is frozen.
    const wind = this.scene.userData.canopyClock?.value ?? 0;
    let dirty = !this.last.equals(this.clip) || tide !== this.lastTide;
    this.view.setFromProjectionMatrix(this.reflectedView.multiplyMatrices(this.clip, this.mirror));
    for (const root of this.moving) if (visible(root)) root.updateWorldMatrix(true, true);
    for (const { proxy, entries } of this.batches) {
      for (const entry of entries) {
        const { source, world, bounds } = entry;
        if (entry.moving && !world.equals(source.matrixWorld)) {
          world.copy(source.matrixWorld);
          bounds.copy(source.geometry.boundingBox!).applyMatrix4(world);
          if (entry.active) dirty = true;
        }
        const active = visible(source) && source.material.visible &&
          this.view.intersectsBox(bounds) && this.overlaps(bounds);
        if (active !== entry.active) dirty = true;
        entry.active = active;
        if (!active) continue;
        if (entry.root && wind !== this.lastWind) dirty = true;
        if (!proxy.material.color.equals(source.material.color)) {
          proxy.material.color.copy(source.material.color);
          dirty = true;
        }
        if (proxy.morphTargetInfluences && source.morphTargetInfluences) {
          for (let i = 0; i < proxy.morphTargetInfluences.length; i++) {
            if (proxy.morphTargetInfluences[i] !== source.morphTargetInfluences[i]) dirty = true;
            proxy.morphTargetInfluences[i] = source.morphTargetInfluences[i];
          }
        }
      }
    }
    if (!dirty) return;
    for (const { proxy, entries } of this.batches) {
      if (proxy instanceof InstancedMesh) {
        let count = 0;
        for (const entry of entries) if (entry.active) {
          if (entry.tint) proxy.setColorAt(count, entry.tint);
          proxy.setMatrixAt(count++, entry.root ?? entry.world);
        }
        if (proxy.instanceColor) proxy.instanceColor.needsUpdate = true;
        proxy.count = count;
        proxy.visible = count > 0;
        proxy.instanceMatrix.needsUpdate = true;
      } else {
        proxy.visible = entries[0].active;
        proxy.matrixWorld.multiplyMatrices(this.mirror, entries[0].world);
      }
    }
    this.lastTide = -1; // Retry even a stationary view if rendering is interrupted.
    const width = Math.max(256, Math.min(640, Math.round(360 * camera.aspect)));
    this.target.setSize(width, 360);
    const previous = renderer.getRenderTarget();
    const face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel();
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    try {
      renderer.setRenderTarget(this.target);
      renderer.setClearColor(0, 0);
      if (!renderer.autoClear || !renderer.autoClearColor || !renderer.autoClearDepth) renderer.clear();
      renderer.render(this.banks, camera);
      this.last.copy(this.clip);
      this.lastTide = tide;
      this.lastWind = wind;
    } finally {
      renderer.setRenderTarget(previous, face, mip);
      renderer.setClearColor(this.clear, alpha);
    }
  }

  dispose() {
    for (const { proxy } of this.batches) {
      proxy.material.dispose();
      if (proxy instanceof InstancedMesh) proxy.dispose();
    }
    this.target.dispose();
  }
}
