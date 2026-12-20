import npcData from './dialogue/npcs.json';
import { festivalLines, gardenerFarewell, journeyLines } from './dialogue/journey';
import type { NpcDefinition, RegionStage } from '../world/types';

const stages: readonly RegionStage[] = ['blighted', 'awakening', 'thriving'];

export const dialogueVoiceSamples = Object.fromEntries(
  (npcData as NpcDefinition[]).map(({ id, dialoguePools }) => {
    const stageLines = stages.flatMap((stage) =>
      dialoguePools[stage].map((line, index) => [line, `/audio/voices/${id}-${stage}-${index}.mp3`]),
    );
    const storyLines = Object.entries(journeyLines)
      .filter(([, line]) => line.speakerId === id)
      .map(([key, line]) => [line.text, `/audio/voices/${id}-${key}.mp3`]);
    const festival = festivalLines[id];
    if (festival) storyLines.push([festival, `/audio/voices/${id}-festival.mp3`]);
    return [id, Object.fromEntries([...stageLines, ...storyLines])];
  }),
) as Record<string, Record<string, string>>;

dialogueVoiceSamples.gardener = { [gardenerFarewell]: '/audio/voices/gardener-farewell.mp3' };

// Linear playback trims for the original takes, measured against the -24 LUFS story mix.
const archivedVoiceTrims: Record<string, readonly number[]> = {
  juniper: [1, 1.23, 1.119, 1.481, 1.236, 1],
  lumen: [1, 0.875, 0.866, 0.863, 1, 1],
  mira: [1, 0.632, 0.403, 0.649, 1, 0.6],
  rowan: [1, 1, 1, 1.155, 1, 1],
};

const dialogueGains = new Map<string, number>(stages.flatMap((stage, stageIndex) =>
  Object.entries(archivedVoiceTrims).flatMap(([id, trims]) =>
    [0, 1].map((index) => [
      `/audio/voices/${id}-${stage}-${index}.mp3`,
      trims[stageIndex * 2 + index],
    ] as const),
  ),
));

export function dialogueGainFor(url: string | undefined): number {
  if (url === '/audio/voices/juniper-quiet.mp3') return 1.105;
  return url ? dialogueGains.get(url) ?? 1 : 1;
}

export const taskFxSamples = {
  plant: '/audio/sfx/bloom-plant.mp3',
  repair: '/audio/sfx/bloom-repair.mp3',
  release: '/audio/sfx/bloom-release.mp3',
  pulse: '/audio/sfx/bloom-pulse.mp3',
  lanternAwaken: '/audio/sfx/lantern-awaken.mp3',
  restorationCue: '/audio/sfx/restoration-cue.mp3',
  soilBrush: '/audio/sfx/soil-brush.mp3',
  ropeDraw: '/audio/sfx/rope-draw.mp3',
} as const;

export const movementFxSamples = {
  footstepA: '/audio/sfx/step-soft-a.mp3',
  footstepB: '/audio/sfx/step-soft-b.mp3',
  jump: '/audio/sfx/jump-soft.mp3',
  land: '/audio/sfx/land-soft.mp3',
  dash: '/audio/sfx/dash-whoosh.mp3',
  passage: '/audio/sfx/gate-breeze.mp3',
} as const;

export const reviewAnimalFxSamples = {
  wolf: '/audio/review/wolf-howl.mp3',
  fox: '/audio/review/fox-chirp.mp3',
  crow: '/audio/review/crow-caw.mp3',
  hummingbird: '/audio/review/hummingbird-flutter.mp3',
  deer: '/audio/review/deer-snort.mp3',
} as const;

export const ambienceLoopSamples = {
  musicBed: '/audio/music/valley-bed-loop.mp3',
  musicBloom: '/audio/music/valley-bloom-loop.mp3',
  wind: '/audio/loops/valley-wind.mp3',
  water: '/audio/loops/water-loop.mp3',
  windmill: '/audio/loops/windmill-loop.mp3',
} as const;

export const habitatPhraseSamples = {
  bees: ['/audio/sfx/bee-pass-a.mp3', '/audio/sfx/bee-pass-b.mp3'],
  birds: ['/audio/sfx/bird-chip-a.mp3', '/audio/sfx/bird-chip-b.mp3'],
  chimes: ['/audio/loops/chimes-loop.mp3'],
  hollow: ['/audio/sfx/mooncap-resonance.mp3'],
} as const;

export const uiNarrationSamples = {
  intro: '/audio/ui/intro-narration.mp3',
} as const;

export const allDialogueSampleUrls = Object.values(dialogueVoiceSamples).flatMap((lines) =>
  Object.values(lines),
);

export const allEffectSampleUrls = [
  ...new Set([
    ...Object.values(taskFxSamples),
    ...Object.values(movementFxSamples),
    ...Object.values(reviewAnimalFxSamples),
    ...Object.values(habitatPhraseSamples).flat(),
  ]),
];

export const allLoopSampleUrls = Object.values(ambienceLoopSamples);
