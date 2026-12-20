import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/EventBus';
import { WorldState } from '../../src/world/WorldState';
import { migrateSaveData } from '../../src/core/SaveStore';
import { festivalReel, ReelPlayhead } from '../../src/content/festivalReel';
import { groveChapter, storyPages, storyTarget } from '../../src/world/GroveStory';
import { storyPerformance } from '../../src/content/dialogue/storyPerformance';

describe('the lantern path and Night Bloom Festival', () => {
  it('looks for the missing answer, protects the flame and offers the gardener a flower', () => {
    const [quiet, watch, spark] = storyPages.mission;
    expect(storyPerformance(quiet, 1, false).mood).toBe('listening');
    expect(storyPerformance(quiet, 5, false).mood).toBe('memory');
    expect(storyPerformance(quiet, 9, false).turn).toBeGreaterThan(.3);
    expect(storyPerformance(watch, 7.74, false).dim).toBe(1);
    expect(storyPerformance(watch, 10, false).dim).toBe(0);
    expect(storyPerformance(spark, 2.72, false).offer).toBe(1);
    for (const page of Object.values(storyPages).flat()) {
      expect(storyPerformance(page, 3, true)).toEqual({ mood: page.focus });
      expect(storyPerformance(page, 25, false).shut ?? 0).toBe(0);
    }
  });

  it('brings a new gardener in through the mist and keeps their lit lantern on reload', () => {
    const save = { version: 5, regions: {}, journey: {} };
    expect(migrateSaveData(save)?.journey?.groveMilestone).toBe('trail');
    expect(migrateSaveData({ ...save, journey: { groveMilestone: 'lantern', talkedNpcIds: ['mira'] } })?.journey?.groveMilestone).toBe('lantern');
  });

  it('lets gardeners with earlier progress carry on, including collectors', () => {
    for (const oldProgress of [
      { journey: { firstBloomComplete: true } },
      { collectibles: { collectedCharmIds: ['a-charm'] } },
      { regions: { sunken_garden: { completedTasks: ['repair_irrigation'] } } },
    ]) expect(migrateSaveData({ version: 5, ...oldProgress })?.journey?.groveMilestone).toBe('gardens');
  });

  it('leads a restored gardener home, then to Juniper and Sable, and remembers their farewell', () => {
    const party = groveChapter('gardens', true);
    expect(storyTarget(party, false, 'cloudmill_ridge')).toBe('return_to_hub_cloudmill_ridge');
    expect(storyTarget(party, true, 'heart_grove')).toBe('juniper');
    expect(storyTarget(groveChapter('celebrated', true), true, 'heart_grove')).toBe('sable');
    expect(storyTarget(groveChapter('farewell', true), true, 'heart_grove')).toBeNull();
    expect(groveChapter('gardens', false)).toBe('gardens');
  });

  it('checkpoints once before each performance; replays never reset tasks or advance twice', () => {
    const world = new WorldState(new EventBus());
    world.restartJourney();
    world.advanceGroveStory('lantern');
    world.advanceGroveStory('gardens');
    expect(world.advanceGroveStory('celebrated')).toBe(false);
    for (const id of world.getOuterRegionIds()) {
      for (const task of world.getTasksForRegion(id)) world.completeTask(task.id);
    }
    const complete = world.getValleySummary();
    expect(world.advanceGroveStory('farewell')).toBe(false);
    expect(world.advanceGroveStory('celebrated')).toBe(true);
    const afterDance = new WorldState(new EventBus());
    expect(afterDance.getGroveMilestone()).toBe('celebrated');
    expect(afterDance.advanceGroveStory('celebrated')).toBe(false);
    expect(afterDance.advanceGroveStory('farewell')).toBe(true);
    const afterExit = new WorldState(new EventBus());
    expect(afterExit.getGroveMilestone()).toBe('farewell');
    expect(afterExit.advanceGroveStory('celebrated')).toBe(false);
    expect(afterExit.advanceGroveStory('farewell')).toBe(false);
    expect(afterExit.getValleySummary()).toEqual(complete);
    afterExit.restartJourney();
  });

  it('keeps the dance on beat when the score loads late or is muted mid-step', () => {
    const reel = new ReelPlayhead();
    let silentClock = 20;
    let audioClock = 4;
    const start = reel.useClock(() => silentClock);
    silentClock += 1.8;
    expect(reel.useClock(() => audioClock)).toBeCloseTo(start + 1.8);
    audioClock += 2.4;
    expect(reel.useClock(() => silentClock)).toBeCloseTo(start + 4.2);
    silentClock += 1;
    expect(reel.age()).toBeCloseTo(start + 5.2);
    reel.finish();
    expect(reel.age()).toBe(festivalReel.duration);
  });
});
