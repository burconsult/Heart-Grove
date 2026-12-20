import {
  Color, CylinderGeometry, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, Scene, ShaderMaterial, type WebGLRenderer,
} from 'three';
import { drawPortraitFrame } from './PortraitFrame';
import { buildPlayerAvatar } from '../player/PlayerAvatar';
import { disposeValleyScene } from './disposeValleyScene';

export interface PortraitView {
  canvas: HTMLCanvasElement;
  color: string;
  back: boolean;
}

/** A tiny dressing room. Borrow the idle game's drawing buffer only while
 * the title is up, so trying a colour never touches the player's outfit. */
export class GardenerPortrait {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(27, .75, .05, 10);
  private readonly actor;
  private readonly glow = new Color();
  private time = 0;
  private lastDraw = -1;
  private back = false;
  private color = '';
  private yaw = .24;

  constructor(view: PortraitView, flowers: number, reduced: boolean, mask?: number, lit = false) {
    this.actor = buildPlayerAvatar(view.color);
    this.actor.group.position.y = 0;
    this.actor.setRestoredWorlds(flowers, mask);
    this.actor.setSpark(lit);
    this.actor.setReducedMotion(reduced);
    if (!reduced) this.actor.playGesture('greet');
    this.camera.position.set(0, 1.15, 4.48);
    this.camera.lookAt(0, .86, 0);

    const sun = new DirectionalLight('#fff0d7', 2.25);
    sun.position.set(-2, 2.7, 3.6);
    const edge = new DirectionalLight('#ffe0a1', 2.8);
    edge.position.set(2.5, 3, -3);
    const dais = new Mesh(new CylinderGeometry(.73, .71, .13, 48),
      new MeshStandardMaterial({ color: '#689764', roughness: .95 }));
    dais.position.y = -.066;
    const rim = new Mesh(new CylinderGeometry(.74, .73, .036, 48),
      new MeshStandardMaterial({ color: '#f4b559', roughness: .5 }));
    rim.position.y = -.085;
    const wall = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: { glow: { value: this.glow } }, depthWrite: false,
      vertexShader: `varying vec2 p;
        void main() { p=position.xy; gl_Position=vec4(p,.999,1.); }`,
      fragmentShader: `varying vec2 p; uniform vec3 glow;
        void main() {
          float d=length(vec2(p.x*.75,p.y-.11));
          vec3 tint=mix(glow,vec3(.62,.95,.78),.18);
          vec3 col=vec3(.012,.062,.062)+tint*(.5*(1.-smoothstep(.16,1.07,d)));
          col+=tint*.34*(1.-smoothstep(.002,.006,abs(d-.691)));
          col+=tint*.18*(1.-smoothstep(.002,.006,abs(d-.666)));
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`,
    }));
    wall.frustumCulled = false;
    wall.renderOrder = -100;
    this.scene.add(this.actor.group, new HemisphereLight('#fff8eb', '#ffd7b8', 1.84), sun, edge, dais, rim, wall);
  }

  draw(renderer: WebGLRenderer, view: PortraitView, delta: number, reduced: boolean) {
    this.time += delta;
    const { canvas, color, back } = view;
    if (this.back === back && this.color === color && this.time - this.lastDraw < (reduced ? .5 : 1 / 30)) return;
    if (renderer.getContext().isContextLost()) return;
    const dt = Math.min(.1, this.time - this.lastDraw);
    this.lastDraw = this.time;
    this.back = back;
    if (this.color !== color) {
      this.color = color;
      this.glow.set(color);
      this.actor.setAccent(color);
    }
    const turn = back ? Math.PI - .22 : .24;
    this.yaw += (turn - this.yaw) * (reduced ? 1 : 1 - Math.exp(-8 * dt));
    this.actor.group.rotation.y = this.yaw;
    this.actor.updateMotion(reduced ? 0 : this.time, 0, true, false);

    drawPortraitFrame(renderer, this.scene, this.camera, canvas, .75, 630);
  }

  dispose() { disposeValleyScene(this.scene); }
}
