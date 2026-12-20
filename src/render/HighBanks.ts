import {
  CanvasTexture, Color, DoubleSide, Frustum, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  Scene, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import type { GameSceneId } from './regions/types';

// A single instanced layer of folded, gold-veined leaves at a subset of
// the meadow's surveyed roots. Never plant over a path, a task or a stream.
const foliage = {
  hub: ['#497743','#b1c965','#ffe495'], sunken_garden: ['#217466','#71c88a','#d7f3ac'],
  mosslight_hollow: ['#285465','#56b6a1','#9aecce'], cinder_meadow: ['#9e512d','#d69833','#ffd796'],
  cloudmill_ridge: ['#416566','#82a9a6','#ebebcc'],
};

export function unfurl(scene: Scene, grass: InstancedMesh, id: GameSceneId) {
  const g = gardenGeometry();
  const [root,mid,tip] = foliage[id];
  for (let i=0; i<7; i++) {
    const angle = i*2.4, dx = Math.cos(angle), dz = Math.sin(angle);
    const span = (.36-.031*i)*(id === 'sunken_garden' ? 1.17 : 1);
    const blade = (t: number, offset: number, vein: number, color: string) => {
      const h = (.24+i*.028)*Math.sin(2.33*t)+.032*t;
      return g.vertex(dx*t*span-dz*offset,h+vein,dz*t*span+dx*offset,color);
    };
    const base = blade(0,0,0,root);
    const ridge = blade(.57,0,.029,tip);
    const apex = blade(1,0,0,mid);
    for (const side of [-1,1]) {
      const edge = blade(.52,side*span*.215,0,side<0 ? mid : root);
      const tooth = blade(.8,side*span*.148,.007,mid);
      g.tri(base,ridge,edge);
      g.tri(edge,ridge,tooth);
      g.tri(tooth,ridge,apex);
    }
  }
  const material = new MeshLambertMaterial({side: DoubleSide, vertexColors:true});
  material.onBeforeCompile = shader => {
    shader.uniforms.hg_time = scene.userData.canopyClock;
    shader.vertexShader = 'uniform float hg_time;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float dist = length((modelViewMatrix*instanceMatrix[3]).xyz);
      float sway = sin(hg_time*1.22+dot(instanceMatrix[3].xz,vec2(.51,.45)));
      transformed.xz += vec2(.12,.067)*sway*position.y;
      transformed *= 1.-smoothstep(9.,16.,dist);
    `);
  };
  const leaves = new InstancedMesh(g.finish(),material,Math.ceil(grass.count/6));
  leaves.name = 'Illuminated understory';
  leaves.receiveShadow = true;
  const pose = new Matrix4();
  grass.updateWorldMatrix(true,false);
  for (let i=0; i<leaves.count; i++) {
    grass.getMatrixAt(i*6,pose);
    leaves.setMatrixAt(i,pose.premultiply(grass.matrixWorld));
  }
  scene.add(leaves);
  return () => {
    leaves.removeFromParent();
    leaves.geometry.dispose();
    material.dispose();
    leaves.dispose();
  };
}

/** Ground contacts at the actual roots, not on the moving leaf tips. A single
 * garden-local stamp sheet also seats the pads and rushes in the water. */
export function rootContacts(scene: Scene) {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 1024;
  const ctx = sheet.getContext('2d')!;
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 48;
  const pen = stamp.getContext('2d')!;
  const shade = pen.createRadialGradient(24,24,0,24,24,24);
  shade.addColorStop(0,'#fff');
  shade.addColorStop(.48,'#ffffff99');
  shade.addColorStop(1,'#ffffff00');
  pen.fillStyle = shade;
  pen.fillRect(0,0,48,48);
  const center = scene.userData.lightingRig.sun.target.position;
  const at = new Matrix4();
  scene.traverse(mesh => {
    if (!(mesh instanceof InstancedMesh)) return;
    const radius = mesh.userData.rootRadius;
    if (!radius) return;
    mesh.updateWorldMatrix(true, false);
    ctx.globalAlpha = radius > .3 ? .84 : .46;
    for (let i=0; i<mesh.count; i++) {
      mesh.getMatrixAt(i, at);
      at.premultiply(mesh.matrixWorld);
      const m = at.elements;
      const r = Math.min(15, Math.max(2,radius*16*Math.hypot(m[0],m[1],m[2])));
      const x = 512+(m[12]-center.x)*16, y = 512+(m[14]-center.z)*16;
      if (Math.abs(x-512)<496 && Math.abs(y-512)<496) ctx.drawImage(stamp,x-r,y-r,2*r,2*r);
    }
  });
  const texture = new CanvasTexture(sheet);
  texture.flipY = false;
  return texture;
}

/** Reflect just the static bank landmarks across the surveyed pool plane.
 * Unlit proxies borrow their geometry and cutouts. No scene recursion, post,
 * shadow pass or frame readback. Reuse the reflection while the camera rests. */
export class PondMirror {
  private readonly banks = new Scene();
  private readonly target = new WebGLRenderTarget(448, 280);
  private readonly last = new Matrix4();
  private readonly clip = new Matrix4();
  private readonly view = new Frustum();
  private readonly clear = new Color();
  private readonly finishes = new Set<MeshBasicMaterial>();
  readonly texture = this.target.texture;

  constructor(scene: Scene, private readonly water: Mesh) {
    water.updateWorldMatrix(true,false);
    const plane = water.geometry.getAttribute('position').getY(0) + water.matrixWorld.elements[13];
    const mirror = new Matrix4().makeScale(1,-1,1).setPosition(0,plane*2,0);
    scene.traverse(mesh => {
      if (!(mesh instanceof Mesh) || !mesh.userData.reflectInPond) return;
      mesh.updateWorldMatrix(true,false);
      const pigment = new MeshBasicMaterial({
        vertexColors: true, map: mesh.material.map, alphaTest: mesh.material.alphaTest,
        side: DoubleSide, color: '#bed6cf',
      });
      this.finishes.add(pigment);
      const proxy = new Mesh(mesh.geometry, pigment);
      proxy.matrixAutoUpdate = false;
      proxy.matrix.multiplyMatrices(mirror,mesh.matrixWorld);
      this.banks.add(proxy);
    });
  }

  render(renderer: WebGLRenderer, camera: PerspectiveCamera) {
    camera.updateWorldMatrix(true,false);
    this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if (this.clip.equals(this.last) || !this.view.setFromProjectionMatrix(this.clip).intersectsObject(this.water)) return;
    const previous = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    try {
      renderer.setRenderTarget(this.target);
      renderer.setClearColor(0,0);
      renderer.clear();
      renderer.render(this.banks,camera);
      this.last.copy(this.clip);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.setClearColor(this.clear,alpha);
    }
  }

  dispose() {
    for (const pigment of this.finishes) pigment.dispose();
    this.target.dispose();
  }
}
