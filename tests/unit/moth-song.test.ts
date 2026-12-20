import { Vector3 } from 'three';
import { TraversalCollisionSystem } from '../../src/player/TraversalCollisionSystem';
import { EchoBearing } from '../../src/world/EchoBearing';
import { describe, expect, it } from 'vitest';
import { BLOOM_CHARMS } from '../../src/content/layout/worldLayout';
import { EventBus } from '../../src/core/EventBus';
import { echoRoute, echoes, PulseMelody, recoveredEchoes } from '../../src/world/MothSong';
import { WorldState } from '../../src/world/WorldState';

describe('The Moth’s Song', () => {
  it('plays each local verse at the gardener’s own pace without stacking rustles', () => {
    const melody = new PulseMelody();
    for (const [i, { regionId, notes }] of echoes.entries()) {
      const t = i * 30;
      expect(melody.tap(regionId, t)).toEqual({ pitch: notes[0], rustle: true });
      expect(melody.tap(regionId, t + .03)).toBeUndefined();
      expect(melody.tap(regionId, t + .4)).toEqual({ pitch: notes[1], rustle: false });
      expect(melody.tap(regionId, t + 25)).toEqual({ pitch: notes[2], rustle: true });
      expect(melody.tap(regionId, t + 25.4)?.pitch).toBe(notes[3]);
      expect(melody.tap(regionId, t + 25.7)?.pitch).toBe(notes[0]);
    }
  });

  it('gives each hidden find one playable verse and a clue in its own region', () => {
    const hidden = BLOOM_CHARMS.filter(charm => charm.id.startsWith('echo-'));
    expect(echoes.map(echo => echo.id)).toEqual(hidden.map(charm => charm.id));
    expect(new Set(echoes.map(echo => echo.region)).size).toBe(5);
    expect(new Set(echoes.map(echo => echo.notes.join())).size).toBe(5);
    for (const echo of echoes) {
      expect(echo.notes).toHaveLength(4);
      expect(echo.notes.every(n => Number.isInteger(n) && n >= 0 && n < 6)).toBe(true);
      expect(echo.clue).toBeTruthy();
      expect(echo.discoveryText).toBeTruthy();
    }
  });

  it('points to the right gate on every leg, including detours and a return for the ribbon', () => {
    const [ribbon, key] = echoes;
    expect(echoRoute(key, 'cloudmill_ridge').id).toBe('return_to_hub_cloudmill_ridge');
    expect(echoRoute(key, 'heart_grove').id).toBe('portal_sunken_garden');
    expect(echoRoute(key, 'sunken_garden').id).toBe(key.id);
    expect(echoRoute(ribbon, 'sunken_garden').id).toBe('return_to_hub_sunken_garden');
    expect(echoRoute(ribbon, 'heart_grove').id).toBe(ribbon.id);
  });

  it('recovers the score in musical order across saves without advancing restoration', () => {
    const world = new WorldState(new EventBus());
    world.restartJourney();
    world.collectBloomCharm('charm-sunken-lotus');
    expect(recoveredEchoes(world)).toEqual([]);
    for (const echo of [...echoes].reverse()) {
      expect(world.collectBloomCharm(echo.id)).toBeTruthy();
      expect(world.collectBloomCharm(echo.id)).toBeNull();
    }
    const restored = new WorldState(new EventBus());
    expect(recoveredEchoes(restored)).toEqual(echoes);
    expect(restored.getValleySummary().completedTasks).toBe(0);
    expect(restored.getBloomCharmSummary().collected).toBe(6);
    restored.restartJourney();
    expect(recoveredEchoes(restored)).toEqual([]);
  });
});

describe('the moth’s flight', () => {
  it('steers around a lamp and a rotated bed, then settles over the find', () => {
    const traversal = new TraversalCollisionSystem([
      { kind: 'circle', x: 0, z: 2, radius: .2 },
      { kind: 'box', x: 0, z: -3, halfX: 1.1, halfZ: .6, rotation: .3 },
    ]);
    const flight = new EchoBearing(traversal);
    const from = new Vector3(0, 1.1, 4);
    const to = new Vector3(0, 1.1, -10);
    expect(flight.toward(from, to)).toBeGreaterThan(0);
    for (let step = 0; step < 90 && from.distanceTo(to) > 3; step++) {
      const angle = flight.toward(from, to);
      from.copy(traversal.move(from, new Vector3(Math.sin(angle) * .22, 0, -Math.cos(angle) * .22)));
    }
    expect(from.distanceTo(to)).toBeLessThanOrEqual(3);
    expect(flight.toward(from, to)).toBeCloseTo(Math.atan2(to.x - from.x, from.z - to.z));
  });
});
