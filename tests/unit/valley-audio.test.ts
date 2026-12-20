import { describe, expect, it } from 'vitest';
import { getValleyMix, type WorldMixState } from '../../src/audio/ValleyMix';

import { habitatFalloff } from '../../src/audio/HabitatAudio';

const valley: WorldMixState = {
  valleyProgress: 1,
  activeRegionId: 'heart_grove',
  tasks: {
    repairIrrigation: true,
    freePollinators: true,
    ringWindChimes: true,
    awakenFungiLanterns: true,
    restartWindmill: true,
    guideBirdsSkyward: true,
  },
};

describe('garden soundscapes', () => {
  it('lets the lantern interrupt the wind on an otherwise hushed path', () => {
    const trail = getValleyMix({ ...valley, journeyMood: 'trail' });
    const lit = getValleyMix({ ...valley, journeyMood: 'lantern' });
    expect(trail.levels.birds).toBe(0);
    expect(trail.levels.musicBloom).toBe(0);
    expect(lit.levels.wind).toBeLessThan(trail.levels.wind);
    expect(lit.cutoff).toBeGreaterThan(trail.cutoff);
  });

  it('keeps the mill and the chimes in their habitats even after the entire valley heals', () => {
    const levels = (activeRegionId: string) => getValleyMix({ ...valley, activeRegionId }).levels;
    expect(levels('cloudmill_ridge').windmill).toBeGreaterThan(0);
    expect(levels('sunken_garden').windmill).toBe(0);
    expect(levels('mosslight_hollow').chimes).toBe(0);
    expect(levels('cinder_meadow').chimes).toBeGreaterThan(0);
    expect(levels('mosslight_hollow').hollow).toBeGreaterThan(levels('cloudmill_ridge').hollow);
  });

  it('reserves wing passes for the released Sunken pollinators and leaves still water quiet', () => {
    expect(getValleyMix({ ...valley, activeRegionId: 'sunken_garden' }).levels.bees).toBeGreaterThan(0);
    expect(getValleyMix({ ...valley, activeRegionId: 'sunken_garden', tasks: { ...valley.tasks, freePollinators: false } }).levels.bees).toBe(0);
    for (const activeRegionId of ['heart_grove', 'cinder_meadow', 'mosslight_hollow', 'cloudmill_ridge']) {
      expect(getValleyMix({ ...valley, activeRegionId }).levels.bees).toBe(0);
    }
    expect(getValleyMix({ ...valley, activeRegionId: 'mosslight_hollow' }).levels.water).toBe(0);
    expect(getValleyMix({ ...valley, activeRegionId: 'heart_grove', journeyMood: 'festival' }).levels.chimes).toBe(0);
    expect(getValleyMix({ ...valley, activeRegionId: 'cloudmill_ridge', tasks: { ...valley.tasks, restartWindmill: false } }).levels.windmill).toBe(0);
  });

  it('fades a source to silence as the listener leaves its audible radius', () => {
    expect(habitatFalloff(0.8, 6)).toBe(1);
    expect(habitatFalloff(3.6, 6)).toBeCloseTo(0.5);
    expect(habitatFalloff(6, 6)).toBe(0);
    expect(habitatFalloff(24, 6)).toBe(0);
  });

  it('opens the score more at every local task even when the other gardens are thriving', () => {
    for (const activeRegionId of ['sunken_garden', 'cinder_meadow', 'mosslight_hollow', 'cloudmill_ridge']) {
      const stages = [0, 1 / 3, 2 / 3, 1].map((localProgress) =>
        getValleyMix({ ...valley, localProgress, activeRegionId }),
      );
      for (let i = 1; i < stages.length; i++) {
        expect(stages[i].levels.wind).toBeLessThan(stages[i - 1].levels.wind);
        expect(stages[i].cutoff).toBeGreaterThan(stages[i - 1].cutoff);
      }
      expect(stages[0].levels.musicBloom).toBe(0);
      expect(stages[3].levels.musicBed).toBe(0);
    }
  });
});
