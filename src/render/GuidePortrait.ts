import { Color, DirectionalLight, Fog, HemisphereLight, Mesh, PerspectiveCamera, PointLight, Scene, type WebGLRenderer } from 'three';
import type { GuideBust } from '../assets/CharacterVisual';
import { drawPortraitFrame } from './PortraitFrame';
import { usePortraitDetail } from './SculptDetail';

/** A portrait for a voice across the clearing. Borrow the live costume, eyelids
 * and voice shapes. Only the small framing transforms belong to this scene. */
export class GuidePortrait {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(27, 1, .1, 4);
  private readonly head: Mesh;
  private readonly key = new DirectionalLight('#ffe4be', 2.1);
  private lastDraw = -Infinity;
  private readonly accessories: Array<[Mesh, Mesh]> = [];

  constructor(readonly source: GuideBust) {
    this.camera.position.set(0, 1.54, 1.51);
    this.camera.lookAt(0, 1.48, 0);
    this.scene.background = new Color('#38685f');
    // Match the valley's lighting rig so an arrival greeting can reuse
    // the programs just drawn for the keeper in the clearing.
    this.scene.fog = new Fog('#284258', 26, 120);
    this.key.position.set(-3, 4, 4);
    const rim = new PointLight('#ffd697', 6.3, 6, 2);
    rim.position.set(1.22, 2.74, -1.3);
    const fill = new PointLight('#ffdfba', .29, 3, 2);
    fill.position.set(.58, 1.29, .82);
    this.head = source.head.clone(false);
    for (const child of source.head.children) {
      if (!(child instanceof Mesh)) continue;
      const copy = child.clone(false);
      copy.morphTargetInfluences = child.morphTargetInfluences;
      this.head.add(copy);
      this.accessories.push([child, copy]);
    }
    const [coat, ...details] = source.clothes;
    const torso = coat.clone(false);
    torso.position.set(0, 0, 0);
    torso.rotation.set(0, .22, 0);
    torso.add(this.head);
    for (const mesh of details) {
      const shape = mesh.clone(false);
      shape.morphTargetInfluences = mesh.morphTargetInfluences;
      shape.rotation.set(0, 0, 0);
      torso.add(shape);
    }
    usePortraitDetail(torso);
    this.scene.add(torso, new HemisphereLight('#fff6e0', '#ffcda8', 1.54), rim, this.key, fill);
  }

  draw(renderer: WebGLRenderer, canvas: HTMLCanvasElement, elapsed: number, reduced: boolean) {
    if (elapsed - this.lastDraw < (reduced ? .3 : 1 / 22)) return;
    this.lastDraw = elapsed;
    // Three keys programs by shadow-casting light count even when shadow
    // maps are off. Match the sun in that case. Never render a portrait map.
    this.key.castShadow = !renderer.shadowMap.enabled;
    for (const [original, copy] of this.accessories) {
      copy.visible = original.visible;
      copy.scale.copy(original.scale);
      copy.quaternion.copy(original.quaternion);
    }
    const pose = this.source.head.rotation;
    this.head.rotation.set(pose.x * .64, pose.y * .15 - .095, pose.z);
    drawPortraitFrame(renderer, this.scene, this.camera, canvas, 1, 198);
  }
}
