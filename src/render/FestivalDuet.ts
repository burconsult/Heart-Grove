import {
  CanvasTexture, Group, MathUtils, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, type Scene,
} from 'three';
import { answerLead, gateSong } from '../content/dialogue/gateSong';
import type { NPC } from '../entities/NPC';

/** The same musical note as in Juniper's picture book, now in the clearing. */
function songNote() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  const glow = c.createRadialGradient(64, 64, 4, 64, 64, 64);
  glow.addColorStop(0, '#ffffffbf');
  glow.addColorStop(.38, '#fffbe95c');
  glow.addColorStop(1, '#ffffff00');
  c.fillStyle = glow;
  c.fillRect(0, 0, 128, 128);
  c.translate(60, 69);
  c.scale(2.7, 2.7);
  c.lineJoin = 'round';
  const note = new Path2D('M2-13V1Q-9-1-7 6Q-3 12 5 5V-7Q15-4 10 1Q20-4 2-13Z');
  c.lineWidth = .84;
  c.strokeStyle = '#745639a6';
  c.stroke(note);
  c.fillStyle = '#ffffff';
  c.fill(note);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Listen to the friend beside you. The notes travel between their pins
 * in the same order as the bells, even with the sound switched off. */
export class FestivalDuet {
  readonly audience = new Vector3();
  private readonly group = new Group();
  private readonly ink = songNote();
  private readonly notes = gateSong.answer.map(() => {
    const sprite = new Sprite(new SpriteMaterial({ map: this.ink, depthWrite: false, toneMapped: false }));
    sprite.renderOrder = 9;
    this.group.add(sprite);
    return sprite;
  });

  constructor(scene: Scene, readonly juniper: NPC, readonly ferrin: NPC) {
    const a = juniper.object.position, b = ferrin.object.position;
    // Local +x runs along the line between the singers, +z faces the audience.
    this.group.position.lerpVectors(a, b, .5);
    this.group.rotation.y = Math.atan2(a.z - b.z, b.x - a.x);
    this.group.name = 'A song across the gate';
    scene.add(this.group);
    this.group.localToWorld(this.audience.set(0, 0, .76));
  }

  update(line: 'answer' | 'reunion', age: number, still: boolean) {
    const time = age + (line === 'answer' ? answerLead : 0);
    const melody = gateSong[line];
    this.notes.forEach((sprite, i) => {
      const cue = melody[i];
      const t = (time - (cue?.at ?? 0)) / 1.27;
      sprite.visible = !still && !!cue && t > 0 && t < 1;
      if (!sprite.visible) return;
      const call = line === 'answer' && i < 2;
      const arc = Math.sin(Math.PI * t);
      const x = .33 - .66 * MathUtils.smoothstep(t, 0, 1);
      sprite.position.set(call ? -x : x, 1.26 + (.24 + cue.pitch * .044) * arc, .26 + .09 * arc);
      sprite.scale.setScalar(.075 + .135 * arc);
      sprite.material.color.set(call ? '#ffe58c' : '#a3fff7');
      sprite.material.opacity = Math.min(1, arc * 2.7);
      sprite.material.rotation = .29 * Math.cos(5*t + i);
    });
  }

  dispose() {
    this.group.removeFromParent();
    this.ink.dispose();
    for (const note of this.notes) note.material.dispose();
  }
}
