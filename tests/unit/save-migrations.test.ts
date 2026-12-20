import { describe, expect, it } from 'vitest';
import { browserStorage } from '../../src/core/BrowserStorage';
import { EventBus } from '../../src/core/EventBus';
import { WorldState } from '../../src/world/WorldState';
import { migrateSaveData, SaveStore, SAVE_VERSION } from '../../src/core/SaveStore';

describe('save migrations', () => {
  it('backs up a pre-3 journey before upgrading it, once', () => {
    const key = 'bloombound-save';
    const backup = key + '-pre-3';
    const first = JSON.stringify({ version: 6, regions: {} });
    try {
      browserStorage.setItem(key, first);
      expect(new SaveStore().load()?.version).toBe(SAVE_VERSION);
      expect(browserStorage.getItem(backup)).toBe(first);
      browserStorage.setItem(key, JSON.stringify({ version: 5, regions: {} }));
      new SaveStore().load();
      expect(browserStorage.getItem(backup)).toBe(first);
    } finally {
      browserStorage.removeItem(key);
      browserStorage.removeItem(backup);
    }
  });

  it('preserves archived quests through a garden save and clears them on restart', () => {
    const key = 'bloombound-save';
    const post = { letters: ['ridge'], visited: { meadow: true } };
    browserStorage.setItem(key, JSON.stringify({ version: 7, regions: {}, skyPost: post }));
    try {
      const world = new WorldState(new EventBus());
      world.recordCreatureInteraction('sunken_hummingbird_mint');
      const saved = new SaveStore().load();
      expect(saved?.journey?.interactedCreatureIds).toContain('sunken_hummingbird_mint');
      expect(saved?.skyPost).toEqual(post);
      world.restartJourney();
      expect(new SaveStore().load()?.skyPost).toBeUndefined();
    } finally {
      browserStorage.removeItem(key);
    }
  });

  it('migrates an older valid save without losing progress', () => {
    const result = migrateSaveData({
      version: 3,
      regions: {
        sunken_garden: {
          vitality: 60,
          completedTasks: ['repair_irrigation', 'plant_lotus_seeds'],
        },
      },
      npcState: {
        ferrin: 'awakening',
      },
      collectibles: {
        collectedCharmIds: ['charm-one', 'charm-one'],
        unspentBloomCharms: 2,
        lifetimeBloomCharms: 4,
        unlockFlags: ['first-bloom'],
      },
      journey: {
        talkedNpcIds: ['ferrin'],
      },
    });

    expect(result).not.toBeNull();
    expect(result?.version).toBe(SAVE_VERSION);
    expect(result?.regions.sunken_garden?.vitality).toBe(60);
    expect(result?.regions.sunken_garden?.completedTasks).toEqual([
      'repair_irrigation',
      'plant_lotus_seeds',
    ]);
    expect(result?.collectibles?.collectedCharmIds).toEqual(['charm-one']);
    expect(result?.journey?.interactedCreatureIds).toEqual([]);
    expect(result?.journey?.firstBloomComplete).toBe(false);
  });

  it('preserves the completed first-bloom introduction', () => {
    const result = migrateSaveData({
      version: 4,
      regions: {},
      npcState: {},
      journey: {
        talkedNpcIds: [],
        firstBloomComplete: true,
      },
    });

    expect(result?.version).toBe(SAVE_VERSION);
    expect(result?.journey?.firstBloomComplete).toBe(true);
  });

  it('rejects malformed, future, and non-object saves', () => {
    expect(migrateSaveData(null)).toBeNull();
    expect(migrateSaveData({ version: SAVE_VERSION + 1 })).toBeNull();
    expect(migrateSaveData({ version: '3', regions: {} })).toBeNull();
  });

  it('normalizes unsafe numeric and collection values', () => {
    const result = migrateSaveData({
      version: 2,
      regions: {
        heart_grove: {
          vitality: -100,
          completedTasks: ['valid', 4, null],
        },
      },
      npcState: {
        valid: 'thriving',
        invalid: 'finished',
      },
      collectibles: {
        unspentBloomCharms: -8,
      },
    });

    expect(result?.regions.heart_grove?.vitality).toBe(0);
    expect(result?.regions.heart_grove?.completedTasks).toEqual(['valid']);
    expect(result?.npcState).toEqual({ valid: 'thriving' });
    expect(result?.collectibles?.unspentBloomCharms).toBe(0);
  });
});
