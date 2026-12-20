import { Group, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { PlayerController } from '../../src/player/PlayerController';
import { TraversalCollisionSystem } from '../../src/player/TraversalCollisionSystem';
import type { Input } from '../../src/core/Input';

vi.mock('../../src/player/PlayerAvatar', () => ({
  buildPlayerAvatar: () => ({ group: new Group(), updateMotion: () => {} }),
}));

describe('Bloom Leap', () => {
  it('permits one midair leap after unlocking and recharges at landing', () => {
    let pressed = false;
    const input = {
      consumeJumpRequest() { const edge = pressed; pressed = false; return edge; },
      isDown: () => false,
      getVirtualMove: () => ({ x: 0, y: 0 }),
    } as Input;
    const player = new PlayerController(new Vector3(0, 1.1, 0), '#dec27d', new TraversalCollisionSystem([]));
    const tick = () => player.update(1 / 60, input, 0);
    const jump = () => { pressed = true; return tick(); };

    expect(jump()).toBe(false);
    expect(player.isGrounded).toBe(false);
    expect(jump()).toBe(false);
    player.setBloomLeapUnlocked(true);
    expect(jump()).toBe(true);
    expect(jump()).toBe(false);
    for (let i = 0; i < 120; i++) expect(tick()).toBe(false);
    expect(player.isGrounded).toBe(true);
    expect(jump()).toBe(false);
    expect(jump()).toBe(true);
  });
});
