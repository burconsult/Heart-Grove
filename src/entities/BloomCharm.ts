import { Group, MathUtils, type Vector3, type Vector4 } from 'three';
import { createBloomCharm, createRegionalKeepsake } from '../assets/RegionalKeepsakes';
import type { Interactable, InteractionContext } from './Interactable';
import type { WorldState } from '../world/WorldState';
export class BloomCharm implements Interactable {
  readonly kind = 'pickup';
  readonly object: Group;
  private readonly holder = new Group();
  private readonly phase: number;

  constructor(
    readonly id: string,
    position: [number, number, number],
    accent: string,
    private readonly world: WorldState,
    private readonly unlocksWhen?: (world: WorldState) => boolean,
    private readonly displayName = 'Bloom Charm',
  ) {
    this.object = new Group();
    this.object.position.set(position[0], position[1], position[2]);
    this.object.add(this.holder);

    this.holder.add(createRegionalKeepsake(id) ?? createBloomCharm(accent));
    this.phase = position[0] * 0.17 + position[2] * 0.23;
    this.syncVisibility();
  }

  isActive(world: WorldState): boolean {
    return !world.isBloomCharmCollected(this.id) && this.isUnlocked(world);
  }

  getPrompt(world: WorldState): string | null {
    return this.isActive(world) ? `E Gather ${this.displayName.replace('Echo Keepsake: ', '')}` : null;
  }

  interact(context: InteractionContext): void {
    if (!this.isUnlocked(context.world)) {
      return;
    }

    const result = context.world.collectBloomCharm(this.id);
    if (!result) {
      return;
    }

    context.audio.playPulseTone();
    context.bloom.spawnBurst(this.object.position.clone(), result.accent, 1.15);
    this.syncVisibility();
  }

  update(elapsed: number): void {
    this.syncVisibility();
    if (!this.object.visible) {
      return;
    }

    this.holder.rotation.y = elapsed * 0.62 + this.phase;
    this.holder.position.y = Math.sin(elapsed * 1.7 + this.phase) * 0.065;
  }

  // Keep a spinning charm from eclipsing the gardener when the camera
  // swings through it. The pickup and its interaction radius stay in place.
  clearLens(eye: Vector3, focus?: Vector4): void {
    if (!this.object.visible) return;
    const at = this.object.position;
    let scale = MathUtils.smoothstep(eye.distanceTo(at), .48, 2.85);
    if (focus?.w) {
      // An uncollected charm can also sit halfway down the boom, right
      // over the coat. Test at its own depth so an overhead view stays clear.
      const dx = eye.x - focus.x, dz = eye.z - focus.z;
      const x = at.x - focus.x, z = at.z - focus.z;
      const length = Math.hypot(dx, dz);
      const t = (x*dx + z*dz) / Math.max(.01, length*length);
      if (t > 0 && t < 1) {
        const mid = MathUtils.lerp(focus.y, eye.y, t);
        const vertical = Math.max(0, Math.abs(at.y - mid) - (1-t)*.92);
        const gap = Math.hypot(x-t*dx, z-t*dz, vertical);
        scale *= 1 - MathUtils.smoothstep(t*length, 0, .46) * (1 - MathUtils.smoothstep(gap, .29, .73));
      }
    }
    this.holder.scale.setScalar(scale);
  }

  private isUnlocked(world: WorldState): boolean {
    return this.unlocksWhen ? this.unlocksWhen(world) : true;
  }

  private syncVisibility(): void {
    this.object.visible = !this.world.isBloomCharmCollected(this.id) && this.isUnlocked(this.world);
  }
}
