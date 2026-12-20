import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dialogueGainFor, dialogueVoiceSamples } from '../../src/content/audioSamples';
import { gateSong } from '../../src/content/dialogue/gateSong';
import { festivalLines, gardenerFarewell, journeyLines, restorationReplies } from '../../src/content/dialogue/journey';
import guides from '../../src/content/dialogue/npcs.json';
import { EventBus } from '../../src/core/EventBus';
import { WorldState } from '../../src/world/WorldState';
import { SpeechMotion } from '../../src/audio/SpeechMotion';
import { storyPages } from '../../src/world/GroveStory';

describe('the valley voice cast', () => {
  it('plays a shipped recording of the speaker’s own line for each stage and story beat', () => {
    const check = (speaker: string, caption: string, take: string) => {
      const url = dialogueVoiceSamples[speaker][caption];
      expect(url).toBe(`/audio/voices/${speaker}-${take}.mp3`);
      expect(existsSync(new URL(`../../public${url}`, import.meta.url))).toBe(true);
    };
    expect(gardenerFarewell).toBe('I’m so glad I could help you all! Listen — the whole valley’s singing again!');
    check('gardener', gardenerFarewell, 'farewell');
    expect(dialogueGainFor(dialogueVoiceSamples.gardener[gardenerFarewell])).toBe(1);
    for (const guide of guides) {
      for (const [stage, lines] of Object.entries(guide.dialoguePools)) {
        lines.forEach((line, index) => check(guide.id, line, `${stage}-${index}`));
      }
    }
    for (const [beat, { speakerId, text }] of Object.entries(journeyLines)) {
      check(speakerId, text, beat);
    }
    for (const [id, line] of Object.entries(festivalLines)) check(id, line, 'festival');
  });

  it('lets the song start with Juniper and resolves the duet before the dance', () => {
    const combined = [...gateSong.quiet, ...gateSong.free_pollinators];
    expect(gateSong.answer.map(note => note.pitch)).toEqual(combined.map(note => note.pitch));
    const [first, second, third] = gateSong.answer;
    expect(third.at - second.at).toBeGreaterThan(second.at - first.at);
    expect(gateSong.reunion.map(note => note.pitch)).toEqual([3, 5, 5]);
    expect(storyPages.mission.map(p => p.line)).toEqual(['quiet', 'watch', 'spark']);
    expect(storyPages.welcome.map(p => journeyLines[p.line].speakerId)).toEqual(['juniper', 'ferrin', 'juniper']);
    expect(storyPages.farewell.map(p => journeyLines[p.line].speakerId)).toEqual(['sable']);
  });

  it('saves festival memories for the reunion even when the Heart Tree blooms early', () => {
    const world = new WorldState(new EventBus());
    world.restartJourney();
    const tasks = world.getOuterRegionIds().flatMap(id => world.getTasksForRegion(id));
    const last = tasks.pop()!;
    for (const task of tasks) world.completeTask(task.id);
    expect(world.getRegionStage('heart_grove')).toBe('thriving');
    const hosts = guides.filter(npc => npc.regionId === 'heart_grove');
    const resumed = new WorldState(new EventBus());
    for (const host of hosts) expect(resumed.getNpcStage(host.id)).toBe('awakening');
    resumed.completeTask(last.id);
    for (const host of hosts) expect(resumed.getNpcStage(host.id)).toBe('thriving');
    resumed.restartJourney();
  });

  it('keeps the next repair a surprise, even after a conversation and a reload', () => {
    const world = new WorldState(new EventBus());
    world.restartJourney();
    for (const id of world.getOuterRegionIds()) {
      const guide = guides.find(npc => npc.regionId === id)!;
      const [first, second, last] = world.getTasksForRegion(id);
      const hear = (state: WorldState) => state.pickNpcDialogue(guide.id, state.getNpcStage(guide.id));
      expect(hear(world)).toBe(guide.dialoguePools.blighted[0]);
      expect(world.completeTask(first.id)?.stage).toBe('awakening');
      const reply = guide.dialoguePools.awakening[restorationReplies[first.id]];
      expect(hear(world)).toBe(reply);
      expect(hear(world)).toBe(reply);
      expect(hear(new WorldState(new EventBus()))).toBe(reply);
      expect(world.completeTask(second.id)?.stage).toBe('awakening');
      expect(world.pickNpcDialogue(guide.id, 'awakening', restorationReplies[second.id])).not.toBe(reply);
      expect(world.completeTask(last.id)?.stage).toBe('thriving');
      expect(hear(world)).toBe(guide.dialoguePools.thriving[1]);
      expect(festivalLines[guide.id]).toBeTruthy();
    }
    world.restartJourney();
  });

  it.each([22050, 44100, 48000])('follows vowels, consonants and silence at %i Hz', rate => {
    const samples = Float32Array.from({ length: rate }, (_, i) => {
      const t = i/rate;
      return t > .3 && t < .7 ? 0 : .12 * Math.sin(t * Math.PI * 2 * (t < .5 ? 220 : 5000));
    });
    const face = new SpeechMotion(samples, rate);
    const vowel = { ...face.at(.1) };
    expect(vowel.open).toBeGreaterThan(.7);
    expect(vowel.round).toBeGreaterThan(.6);
    expect(face.at(.8).open).toBeLessThan(vowel.open);
    expect(face.at(.8).round).toBe(0);
    for (const t of [-.1, .5, 1, 2]) expect(face.at(t)).toEqual({ open: 0, round: 0 });
    expect(face.at(.1)).toEqual(vowel);
  });
});
