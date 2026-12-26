import { leafLight } from './LeafLight';
import { treeSightline } from './TreeSightline';
import { BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3 } from 'three';
import type { TraversalCollider } from '../player/TraversalCollisionSystem';
import { gardenRandom } from './ValleySky';

const tau = Math.PI * 2;
type Random = () => number;

// One indexed mesh per tree keeps the trees independently culled and lets the
// camera pass through the openings between their crowns.
class WoodlandGeometry {
  private positions: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private silhouette: number[] = [];
  keepInShadow = true;
  private uvs: number[] = [];

  // Two coordinates within the same white swatch distinguish bark and
  // untextured undergrowth. The leaf cutouts have their own full-range UVs.
  constructor(private readonly swatch = .014) {}

  vertex(point: Vector3, color: Color, u = this.swatch, v = this.swatch) {
    this.positions.push(point.x, point.y, point.z);
    this.uvs.push(u, v);
    this.colors.push(color.r, color.g, color.b);
    return this.positions.length / 3 - 1;
  }

  face(a: number, b: number, c: number) {
    this.indices.push(a, b, c);
    if (this.keepInShadow) this.silhouette.push(a, b, c);
  }

  geometry() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    if (this.silhouette.length && this.silhouette.length < this.indices.length) {
      geometry.setIndex(this.indices.concat(this.silhouette));
      geometry.setDrawRange(0, this.indices.length);
    }
    return geometry;
  }
}

const bark = new Color('#66483e');
const barkSun = new Color('#bf9362');
const shade = new Color('#3c7068');
const leaf = new Color('#689860');
const leafSun = new Color('#e7ce6b');
const fernShade = new Color('#617c4c');
const fernSun = new Color('#b9b96b');
const vertical = new Vector3(0, 1, 0);
const forward = new Vector3(0, 0, 1);

// A cutout painted from short sprays gives every fork its own porous edge.
// The lower-left swatch is opaque for the trunk and the bracken in the same draw.
function paintFoliage() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  const random = gardenRandom(1537);
  const palette = ['#a3beae', '#e5eabc', '#bbd5af', '#f8f2bf', '#d1e1b8', '#bfceb2'];
  for (let tier = 0; tier < 2; tier++) {
    const branchCount = tier ? 11 : 8;
    for (let b = 0; b < branchCount; b++) {
      const angle = (b + random() * 0.6) / branchCount * tau;
      const length = (tier ? 85 : 76) + random() * 22;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const curve = (random() - 0.5) * 20;
      const pos = (t: number, w: number) => [
        128 + dx * length * t - dy * (w + curve * t * t),
        127 + dy * length * t + dx * (w + curve * t * t),
      ];
      const [bx, by] = pos(1, 0);
      ctx.beginPath();
      ctx.moveTo(128, 127);
      ctx.quadraticCurveTo(128 + dx*length*.5, 127 + dy*length*.5, bx, by);
      ctx.lineWidth = tier ? 1.4 : 2.2;
      ctx.strokeStyle = tier ? '#b39770' : '#837d62';
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const t = (i + random() * 0.35) / 8;
        for (const side of [-1, 1]) {
          const [x, y] = pos(t, side * (random() * 2.7));
          const tilt = angle + side * (0.30 + random() * 0.90);
          const reach = (12 + 8 * Math.sin(t * Math.PI) + random() * 4) * (tier ? 0.87 : 1);
          const width = 6.3 + random() * 3.8;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(tilt);
          ctx.scale(reach, width);
          const pigment = palette[Math.floor(random()*palette.length)];
          // The fold turns toward the tip. Leave a fine line of reflected
          // daylight on the top face and a cooler reverse half.
          ctx.fillStyle = pigment;
          ctx.beginPath();
          ctx.moveTo(-.12, 0);
          ctx.bezierCurveTo(.26, -.89, .56, -.22, 1, -.2);
          ctx.bezierCurveTo(.63, -.04, .5, .061, -.12, 0);
          ctx.fill();
          ctx.fillStyle = tier ? '#b3c7a3' : '#96a998';
          ctx.beginPath();
          ctx.moveTo(-.12, 0);
          ctx.bezierCurveTo(.5,.061, .63,-.04, 1,-.2);
          ctx.bezierCurveTo(.62, .31, .36, .71, -.12, 0);
          ctx.fill();
          ctx.strokeStyle = '#f8efbb';
          ctx.lineWidth = .05;
          ctx.beginPath(); ctx.moveTo(.0, 0); ctx.quadraticCurveTo(.36,.086,.75,-.096); ctx.stroke();
          ctx.restore();
        }
      }
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 239, 17, 17);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function stem(mesh: WoodlandGeometry, points: Vector3[], radii: number[], sides: number, phase: number) {
  const direction = new Vector3(), across = new Vector3(), up = new Vector3();
  const point = new Vector3(), tint = new Color();
  let previous: number[] = [];
  for (let row = 0; row < points.length; row++) {
    direction.subVectors(points[Math.min(row + 1, points.length - 1)], points[Math.max(0, row - 1)]).normalize();
    if (row === 0) across.crossVectors(direction, Math.abs(direction.y) > .8 ? forward : vertical);
    across.addScaledVector(direction, -across.dot(direction)).normalize();
    up.crossVectors(direction, across).normalize();
    const ring: number[] = [];
    for (let i = 0; i < sides; i++) {
      const angle = tau * i / sides + row * (sides > 6 ? .146 : .065);
      const ridge = radii[row] * (1 + .106 * Math.sin(i * 4.6 + phase + .16 * row));
      point.copy(points[row]).addScaledVector(across, Math.cos(angle) * ridge).addScaledVector(up, Math.sin(angle) * ridge);
      tint.copy(bark).lerp(barkSun, 0.1 + 0.25 * (0.5 + 0.5 * Math.sin(angle + phase)));
      tint.multiplyScalar((.66 + .34 * Math.min(1, point.y * 1.7)) * (.93 + .14 * Math.cos(angle * 5 + phase)));
      ring.push(mesh.vertex(point, tint));
    }
    for (let i = 0; row > 0 && i < sides; i++) {
      const j = (i + 1) % sides;
      mesh.face(previous[i], previous[j], ring[i]);
      mesh.face(previous[j], ring[j], ring[i]);
    }
    previous = ring;
  }
}

// Interleaved bent fans give the crown volume in profile. Each shares the
// cutout atlas with the trunk. The gradient bakes in the shade below the crown.
function spray(mesh: WoodlandGeometry, center: Vector3, breadth: number, angle: number, light: number, random: Random) {
  const tint = leaf.clone().lerp(leafSun, light * .74);
  const base = shade.clone().lerp(leaf, light * .34);
  for (let layer = 0; layer < 3; layer++) {
    mesh.keepInShadow = layer === 0;
    const a = angle + layer * 2.32;
    const radius = breadth * (layer === 0 ? 1.04 : .67 + random() * .21);
    const tilt = layer === 0 ? .21 * Math.sin(angle * 4) : .53 + random() * .71;
    const x = Math.cos(a), z = Math.sin(a);
    const origin = center.clone().add(new Vector3(x * .19, layer * .115, z * .19).multiplyScalar(breadth));
    const vertex = (u: number, v: number, rise: number) => {
      const y = rise + v * Math.sin(tilt) * .79 + u*.171*Math.sin(a*1.37);
      const w = v * Math.cos(tilt) * .81;
      const p = new Vector3(x*u-z*w, y, z*u+x*w).multiplyScalar(radius).add(origin);
      const pigment = base.clone().lerp(tint, Math.min(1, Math.max(0, .35 + y * .76 + layer * .11)));
      return mesh.vertex(p, pigment, .5 + u * .487, .5 + v * .487);
    };
    const middle = vertex(0, 0, .205 + .092*Math.sin(a));
    const count = 9;
    for (let i = 0; i < count; i++) {
      const theta = tau * i / count;
      vertex(Math.cos(theta), Math.sin(theta), .01 - .31 * random());
    }
    for (let i = 0; i < count; i++) mesh.face(middle, middle + 1 + (i + 1) % count, middle + 1 + i);
  }
  mesh.keepInShadow = true;
}

function makeTree(height: number, spread: number, random: Random) {
  const mesh = new WoodlandGeometry();
  const leaves = gardenRandom(Math.floor(height * 7263 + spread * 877));
  const lean = (0.11 + 0.10 * random()) * spread;
  const bend = Math.sin(height * 12.47 + spread * 7);
  const spine = (t: number) => new Vector3(
    height * lean * (.89 * t * t + .34 * bend * Math.sin(t * 7.4)),
    height * t,
    height * (.045 * Math.sin(t * 6.5) + .052 * t * bend),
  );
  const trunkRadius = height * 0.049;
  const levels = [0, 0.075, 0.18, 0.29, 0.40, 0.51, 0.62, 0.73, 0.84, 0.97];
  stem(mesh, levels.map(spine), [1.44, 1, .88, .80, .73, .63, .52, .41, .25, .02].map(n => n * trunkRadius), 11, random() * tau);

  const phase = random() * tau;
  for (let i = 0; i < 5; i++) {
    const angle = phase + i * tau / 5 + random() * 0.30;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const along = (radial: number, y: number, bend: number) => new Vector3(
      (dx * radial - dz * bend) * trunkRadius, y * trunkRadius, (dz * radial + dx * bend) * trunkRadius,
    );
    stem(mesh, [along(0.53, 2.22, 0), along(0.86, 0.63, 0.08), along(1.55, 0.17, 0.21), along(2.24, -0.03, 0.05)],
      [0.32, 0.41, 0.21, 0.01].map(r => r * trunkRadius), 6, phase);
  }
  for (let i = 0; i < 11; i++) {
    const t = 0.38 + (i + random() * 0.72) * 0.049;
    const angle = phase + i * 2.39996 + random() * 0.30;
    const length = height * (0.6 - t * 0.4) * spread * (0.79 + random() * 0.34);
    const k = levels.findIndex(value => value > t);
    const start = spine(levels[k-1]).lerp(spine(levels[k]), (t-levels[k-1]) / (levels[k]-levels[k-1]));
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const reach = (distance: number, lift: number, sideways: number) => new Vector3(
      start.x + length * (dx * distance - dz * sideways),
      start.y + lift * height,
      start.z + length * (dz * distance + dx * sideways),
    );
    const sway = .087 * Math.sin(2.76 * angle + t);
    const elbow = reach(.35, .029 + leaves() * .069, sway);
    const fork = reach(.69, .085 + sway*.37, sway*.54);
    const end = reach(1.01, .106 + leaves() * .065 + sway*.42, -.035);
    const radius = trunkRadius * (0.63 - t * 0.32);
    stem(mesh, [start, elbow, fork, end], [radius, radius * 0.70, radius * 0.36, 0.012], 6, phase);
    const feeder = reach(.52, .108 + leaves() * .072, -.175);
    stem(mesh, [elbow, feeder], [radius * .38, .01], 4, phase);
    spray(mesh, feeder, height * .125 * spread, angle, t * .68, leaves);
    const lit = Math.min(1, t * 0.71 + 0.24 * random());
    const width = height * (0.272 - 0.075 * t) * spread;
    spray(mesh, end, width * (0.78 + random() * 0.3), angle + 0.38, lit, random);
    for (const side of [-1, 1]) {
      const twig = reach(.78 + random() * .09, .07 + random() * .112, side * (.18 + random() * .18));
      stem(mesh, [elbow, fork, twig], [radius * 0.43, radius * 0.27, 0.009], 5, phase);
      spray(mesh, twig, width * (0.69 + random() * 0.33), angle + side * 0.77, lit + random() * 0.09, random);
    }
  }
  spray(mesh, spine(0.975), height * 0.18 * spread, phase + 0.4, 1, random);
  return mesh.geometry();
}

// Five feathered fronds open from one crown. Each pair of pinnae shares a
// ridge down its rachis, catching a thin highlight when lit from the side.
function addFern(mesh: WoodlandGeometry, x: number, z: number, size: number, random: Random) {
  const phase = random() * tau;
  for (let frond = 0; frond < 5; frond++) {
    const angle = phase + frond / 5 * tau + random() * 0.3;
    const length = size * (0.64 + random() * 0.36);
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const at = (t: number, width: number, lift = 0) => new Vector3(
      x + length * (dx * t - dz * width), 0.012 + length * (1.37 * t - 0.98 * t * t + lift),
      z + length * (dz * t + dx * width),
    );
    for (let i = 0; i < 8; i++) {
      const t = i / 8;
      const a = mesh.vertex(at(t, -0.009), fernShade), b = mesh.vertex(at(t, 0.009), fernSun);
      const c = mesh.vertex(at(t + 0.125, -0.006), fernShade), d = mesh.vertex(at(t + 0.125, 0.006), fernSun);
      mesh.face(a,b,c); mesh.face(b,d,c);
      if (i === 0) continue;
      const width = (1 - t) * 0.23 + 0.032;
      for (const side of [-1, 1]) {
        const root = mesh.vertex(at(t, 0), fernShade);
        const shoulder = mesh.vertex(at(t + 0.028, side * width * 0.54, 0.021), fernSun);
        const outer = mesh.vertex(at(t + 0.110, side * width, 0.021), fernSun);
        const heel = mesh.vertex(at(t + 0.105, side * width * 0.36), fernShade);
        mesh.face(root, shoulder, outer); mesh.face(root, outer, heel);
      }
    }
  }
}

// Young leaves and fallen petals gather in the low gaps between the major
// roots. Keep these in the fern draw so they stay planted as a crown fades.
function rootBeds(mesh: WoodlandGeometry) {
  const random = gardenRandom(72047);
  const bud = new Color('#456552'), vein = new Color('#c3be6e'), underside = new Color('#599367');
  const rose = new Color('#e58994'), blush = new Color('#ffd0b6');
  const pos = new Vector3();
  function sprig(x: number, z: number, size: number) {
    for (let i = 0; i < 7; i++) {
      const a = i*tau/7+random()*.8, dx = Math.cos(a), dz = Math.sin(a);
      const length = size * (.51 + .6*random()), h = size * (.43 + .56*random());
      const at = (d: number, y: number, w: number, c: Color) =>
        mesh.vertex(pos.set(x + length*(d*dx-w*dz), y*h, z+length*(d*dz+w*dx)),c);
      const bottom = at(0, -.08, 0, bud), spine = at(.53,.79,0,vein);
      const left = at(.36,.56,-.18, underside), right = at(.36,.53,.18, bud);
      const curl = at(.71,.73,-.145, underside), rim = at(.79,.7,.134, underside);
      const tip = at(1,.64,.088,vein);
      mesh.face(bottom,left,spine); mesh.face(spine,left,curl); mesh.face(spine,curl,tip);
      mesh.face(bottom,spine,right); mesh.face(spine,rim,right); mesh.face(spine,tip,rim);
    }
  }
  for (let i = 0; i < 43; i++) {
    const a = i * 2.39996, r = 1.04 + random()*.58;
    sprig(Math.cos(a)*r, Math.sin(a)*r, .15 + .27*random());
  }
  for (const [x, z, h] of groveWoodlandStands) {
    for (let i = 0; i < 3; i++) {
      const a = x + i*tau/3, r = h*(.094 + random()*.088);
      sprig(x + Math.cos(a)*r, z + Math.sin(a)*r, .16 + .17*random());
    }
  }
  for (let i = 0; i < 97; i++) {
    const a = random()*tau, r = 1.16 + random()**2*1.32;
    const x = Math.cos(a)*r, z = Math.sin(a)*r;
    const theta = random()*tau, dx = .076*Math.cos(theta), dz = .076*Math.sin(theta);
    const y = .008 + random()*.009;
    const base = mesh.vertex(pos.set(x, y, z), rose);
    const left = mesh.vertex(pos.set(x+dx-.44*dz, y+.011, z+dz+.44*dx), blush);
    const rim = mesh.vertex(pos.set(x+1.34*dx, y+.021, z+1.34*dz), rose);
    const right = mesh.vertex(pos.set(x+dx+.46*dz, y+.007, z+dz-.46*dx), blush);
    mesh.face(base, left, rim); mesh.face(base, rim, right);
  }
}

// Authored stands leave the portal and guide vistas open, including the long
// view over the player's shoulders from both spawn positions.
export const groveWoodlandStands: [x: number, z: number, height: number, spread: number, yaw: number][] = [
  [-20, -9.7, 5.1, 1.23, 0.46], [-18.8, -13.3, 3.7, 0.69, 0.29],
  [-11.2, -18, 5.5, 0.94, 0.55], [-9.5, -19.5, 3.9, 0.58, -0.2],
  [3.6, -20.2, 5.1, 0.58, -0.3], [5, -19.4, 4.2, 0.62, 0.42],
  [16.9, -15.5, 6.6, 1.18, -0.36], [19, -12.5, 4.1, 0.67, 0.32],
  [19.1, 7.7, 5.9, 1.19, -0.60], [19.6, 10.5, 3.6, 0.76, 0.12],
  [12.5, 18.5, 4.2, 0.79, -0.18], [-10.2, 19, 5.5, 1.04, 0.46],
  [-12.1, 20, 3.9, 0.62, -0.17], [-20.6, 10.6, 5.3, 1.08, -0.2],
  [-19.43, 17.58, 4.8, 0.87, -0.68],
  [-3.85, 22.2, 5.28, 0.86, -0.95], [4.1, 22.9, 4.87, 0.91, 1.26],
  [3.35, 16.32, 4.35, 0.76, 0.6], [-4.7, 17.8, 3.86, 0.66, -0.82],
];

export function createGroveWoodland(colliders: TraversalCollider[]) {
  const group = new Group();
  group.name = 'Grove woodland';
  const random = gardenRandom(4829);
  const foliage = paintFoliage();
  const material = new MeshStandardMaterial({
    map: foliage, alphaTest: 0.31, vertexColors: true, roughness: 0.94, side: DoubleSide,
  });
  const breeze = {value: 0}, warmth = {value: 0};
  material.userData.finish = 'woodland';
  material.onBeforeRender = (_renderer, scene) => {
    warmth.value = scene.userData.gardenLight ?? 0;
  };
  material.onBeforeCompile = shader => {
    shader.uniforms.woodlandTime = breeze;
    shader.uniforms.woodlandLight = warmth;
    shader.vertexShader = 'uniform float woodlandTime; varying vec3 vBole; varying float vGap;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vBole = position;
        vec3 site = modelMatrix[3].xyz;
        float wind = sin(woodlandTime * 1.17 + site.x + position.y * .8)
                   + sin(woodlandTime * 1.83 + site.z + position.z * 1.6) * .42;
        float flutter = sin(woodlandTime * 2.03 + dot(position,vec3(2.43,1.7,-.88)));
        float tip = smoothstep(.035,.24, uv.x + uv.y)*smoothstep(.01,.24,position.y);
        transformed.xz += tip * wind * vec2(.041,.021);
        transformed.y += tip * (.018*flutter + .009*wind);
        vGap = smoothstep(-1.14,1.23, sin(2.19*position.x - 1.31*position.z + site.z + .21*wind)
          + .64*sin(3.3*position.y + site.x + .22*flutter));
      `);
    shader.fragmentShader = 'varying vec3 vBole; varying float vGap; uniform float woodlandLight;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float leafMask = step(.05, vMapUv.x + vMapUv.y);
        vec2 p = vBole.xz + .008*sin(vBole.yy*vec2(8.,12.) + vBole.zx*6.);
        vec2 d = fwidth(p);
        float flute = sin(p.x*68. + sin(p.y*27.)) * cos(p.y*56. + sin(p.x*38.))
          * (1.-smoothstep(.007,.033,max(d.x,d.y)));
        float grain = sin(147.*p.x + 154.*p.y + 2.5*sin(vBole.y*4.))
          * (1.-smoothstep(.003,.017,d.x+d.y));
        float moss = smoothstep(.24,.86, .5 + .26 * sin(p.x*13.) + .17*flute - vBole.y*.37);
        vec3 bark = diffuseColor.rgb * (1. + .23*flute + .12*grain);
        diffuseColor.rgb = mix(mix(bark, vec3(.118,.163,.058), moss*.8), diffuseColor.rgb, leafMask);
      `).replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor *= 1. - .27*leafMask*smoothstep(.28,.97,sampledDiffuseColor.g);
      `).replace('#include <opaque_fragment>', `
        // Translucent foliage cools before the wick is lit. Keep the
        // solid trunks out of the transmission term, even in backlight.
        float high = leafMask * smoothstep(.21,1.,vBole.y);
        vec3 sun = mix(vec3(.66,.78,.91),vec3(1.31,1.16,.82),vGap);
        outgoingLight += diffuseColor.rgb * leafMask * vec3(.177,.216,.169);
        outgoingLight *= mix(vec3(1.),sun,high);
        ${leafLight('leafMask*(.42+.55*vGap)')}
        outgoingLight *= mix(vec3(.73,.89,1.35), vec3(1.),woodlandLight);
        #include <opaque_fragment>
      `);
  };
  group.userData.breeze = breeze;
  // The bracken is batched at the world origin. It shares the atlas and
  // breeze, but shouldn't fade with a tree on the other side of the grove.
  const bracken = material.clone();
  bracken.onBeforeCompile = material.onBeforeCompile;
  bracken.onBeforeRender = material.onBeforeRender;
  treeSightline(material);
  material.addEventListener('dispose', () => foliage.dispose());
  const ferns = new WoodlandGeometry(.044);
  ferns.keepInShadow = false;
  for (const [x, z, height, spread, yaw] of groveWoodlandStands) {
    const tree = new Mesh(makeTree(height, spread, random), material);
    tree.name = 'Windswept grove tree';
    const full = tree.geometry.drawRange.count;
    const silhouette = tree.geometry.index!.count - full;
    tree.onBeforeShadow = () => tree.geometry.setDrawRange(full, silhouette);
    tree.onAfterShadow = () => tree.geometry.setDrawRange(0, full);
    tree.position.set(x, 0, z);
    tree.rotation.y = yaw;
    tree.castShadow = tree.receiveShadow = true;
    group.add(tree);
    colliders.push({ kind: 'circle', x, z, radius: height * 0.07 });
    for (let i = 0; i < 3; i++) {
      const angle = random() * tau, offset = 0.45 + random() * 1.8;
      addFern(ferns, x + Math.cos(angle) * offset, z + Math.sin(angle) * offset, 0.63 + random() * 0.47, random);
    }
  }
  rootBeds(ferns);
  const understory = new Mesh(ferns.geometry(), bracken);
  understory.userData.cameraPassThrough = true;
  understory.name = 'Woodland bracken';
  understory.receiveShadow = true;
  group.add(understory);
  return group;
}
