import type { Footfall } from '../assets/CharacterVisual';
import type { WaterTest } from './WaterSteps';
import {
  Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, Object3D, type Scene, Vector3,
} from 'three';
import { groveFlowerGeometry } from './GroveWildflowers';
import { festivalColors, festivalReel } from '../content/festivalReel';

const count = 136;
const spacing = 1.04;
const lifetime = 6.5;
const cream = new Color('#fff5ed');
const rose = new Color('#ff88ac');
const festival = festivalColors.map(tint => new Color(tint));
const bars = festival.length * 2;
const firstFlower = festivalReel.finalNote - bars * festivalReel.bar;
const danceBar = (age: number) => Math.floor((age - firstFlower) / festivalReel.bar + 1e-8);

/**
 * Leave a short ribbon of flowers in actual travelled distance, including at
 * low frame rates. Each plant has a fixed root and its own uncurling time.
 * All flowers belong to one scene and reuse the same instance buffer.
 */
export class StepGarden {
  private readonly times = new InstancedBufferAttribute(new Float32Array(count * 2).fill(-100), 2);
  private readonly clock = { value: 0 };
  private readonly still = { value: false };
  private readonly previous = new Vector3();
  private readonly stem = new Object3D();
  private readonly tint = new Color();
  private readonly petal = new Color();
  private readonly flowers: InstancedMesh;
  private cursor = 0;
  private lastFade = -100;
  private travelled = 0;
  private grounded = false;
  private side = 1;

  private readonly wake?: Vector3;

  constructor(scene: Scene, private readonly waterAt?: WaterTest) {
    this.wake = scene.userData.season?.waterStep;
    const geometry = groveFlowerGeometry('daisy', true);
    geometry.setAttribute('flowerTimes', this.times);
    const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false });
    material.onBeforeCompile = shader => {
      shader.uniforms.gardenAge = this.clock;
      shader.uniforms.still = this.still;
      shader.vertexShader = `uniform float gardenAge; uniform bool still;
        attribute vec3 budPosition; attribute vec2 flowerTimes;\n` +
        shader.vertexShader.replace('#include <begin_vertex>', `
          float t = gardenAge - flowerTimes.x;
          float grow = still ? step(0.,t) : smoothstep(0.,.26,t);
          float open = still ? 1. : smoothstep(.045,.4,t);
          float fade = 1. - smoothstep(flowerTimes.y - 2.4, flowerTimes.y, gardenAge);
          vec3 transformed = mix(budPosition, position, open) * (grow * fade);
          // Keep the foliage green and the centre honey-coloured under any dye.
          float edge = smoothstep(.28, .72, color.b);
          float newBud = 1.-smoothstep(.3,.9,t);
          vColor.rgb = color * mix(vec3(.84), instanceColor * (1.7 + .65*newBud), edge);
          // An opened bloom lights its neighbour along the two advancing
          // garlands. Tie the crest to each bud's recorded birth time.
          float spark = still ? 0. : 1.-smoothstep(0.,.56,abs(t-.41));
          vColor.rgb += vec3(1.62,.74,.21)*spark*edge;
        `);
    };
    this.flowers = new InstancedMesh(geometry, material, count);
    this.flowers.name = 'Flowers from the gardener’s footsteps';
    this.flowers.frustumCulled = false; // New roots can appear anywhere along the walk.
    this.flowers.count = 0;
    this.flowers.visible = false;
    scene.add(this.flowers);
  }

  setAccent(color: string) {
    this.petal.set(color).lerp(new Color('#ffd49a'), .18);
  }

  setReducedMotion(reduced: boolean) {
    this.still.value = reduced;
    if (reduced && this.wake) this.wake.z = 2;
  }

  clear(): void {
    if (this.wake) this.wake.z = 2;
    this.cursor = 0;
    this.travelled = 0;
    this.grounded = false;
    this.lastFade = -100;
    this.flowers.visible = false;
    this.flowers.count = 0;
  }

  private plant(x: number, y: number, z: number, size: number, delay: number, tint = this.petal, hold = lifetime) {
    if (this.waterAt?.(x, z)) return;
    const i = this.cursor;
    this.stem.position.set(x, y, z);
    this.stem.rotation.set(0, i * 2.4, Math.sin(5 * i) * .17);
    this.stem.scale.setScalar(size);
    this.stem.updateMatrix();
    this.flowers.setMatrixAt(i, this.stem.matrix);
    this.tint.copy(tint);
    if (i % 5 === 1) this.tint.lerp(cream, .86);
    if (tint === this.petal && i % 5 === 3) this.tint.lerp(rose, .7);
    this.flowers.setColorAt(i, this.tint);
    const birth = this.clock.value + (this.still.value ? 0 : delay);
    this.times.setXY(i, birth, birth + hold);
    this.lastFade = Math.max(this.lastFade, birth + hold);
    this.times.needsUpdate = this.flowers.instanceMatrix.needsUpdate = this.flowers.instanceColor!.needsUpdate = true;
    this.flowers.count = Math.min(count, this.flowers.count + 1);
    this.flowers.visible = true;
    this.cursor = (i + 1) % count;
  }

  bloom(at: Vector3, radius: number) {
    const n = radius > 1 ? 32 : 14;
    for (let i = 0; i < n; i++) {
      const angle = i * 2.4;
      const r = radius * (.49 + .51 * Math.sqrt(i / n));
      this.plant(at.x + r * Math.cos(angle), at.y - 1.08, at.z + r * Math.sin(angle),
        .69 + .34 * Math.cos(i * 5.17), r * .18);
    }
  }

  /** Two strands meet around the dancers, then weave back in a new colour.
   * Use the reel's own clock so taking a step away also ends the garland. */
  dance(visitor: Vector3, partner: Vector3, previous: number, age: number) {
    if (this.still.value) return;
    const step = danceBar(age);
    if (step < 0 || step >= bars || danceBar(previous) === step) return;
    const dx = partner.x - visitor.x, dz = partner.z - visitor.z;
    const length = Math.hypot(dx, dz);
    const bearing = Math.atan2(dz, dx);
    const cos = Math.cos(bearing), sin = Math.sin(bearing);
    const x = visitor.x + dx * .5, z = visitor.z + dz * .5;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const t = (step + i / 6) * 2 * Math.PI / bars;
        const r = .67 + .12 * Math.cos(5 * t) + .09 * Math.sin(3 * i);
        const along = side * Math.cos(t) * (length * .5 + r);
        const across = side * Math.sin(t) * (r + .34);
        this.plant(x + along * cos - across * sin, partner.y + .018, z + along * sin + across * cos,
          .82 + .23 * Math.cos(i * 2.7), i * .076, festival[Math.floor(step / 2)], festivalReel.duration - age + 2.5);
      }
    }
  }

  update(delta: number, at: Vector3, onSoil: boolean, landed: boolean, foot?: Readonly<Footfall> | null) {
    this.clock.value += delta;
    if (this.flowers.visible && this.clock.value > this.lastFade) this.flowers.visible = false;
    const dx = at.x - this.previous.x, dz = at.z - this.previous.z;
    const distance = Math.hypot(dx, dz);
    if (this.wake) this.wake.z += delta;
    const mark = foot ?? at;
    if (onSoil && this.waterAt?.(mark.x, mark.z)) {
      if (this.wake && !this.still.value && (landed || (foot && this.wake.z > .36))) {
        this.wake.set(mark.x, mark.z, 0);
      }
      onSoil = false;
    }
    if (onSoil && landed) this.bloom(at, .94);
    // The large flowers grow exactly where a boot was planted, after
    // toe-off. Smaller buds flank the path between long running steps.
    if (onSoil && foot && !landed && !this.still.value) {
      this.plant(foot.x, (foot.level ?? at.y) - 1.08, foot.z, .91 + .086*Math.cos(this.cursor*4.1), .14);
    }
    if (this.still.value || !this.grounded || !onSoil || distance > 1.5) {
      this.travelled = 0;
    } else if (distance > 0) {
      this.travelled += distance;
      while (this.travelled >= spacing) {
        this.travelled -= spacing;
        this.side *= -1;
        const offset = this.side * (.27 + .065 * Math.cos(this.cursor * 1.7));
        const x = at.x + (dz * offset - dx * this.travelled) / distance;
        const z = at.z - (dx * offset + dz * this.travelled) / distance;
        this.plant(x, at.y - 1.08, z, .48 + .117 * Math.cos(this.cursor * 4.1), .085);
      }
    }
    this.previous.copy(at);
    this.grounded = onSoil;
  }
}
