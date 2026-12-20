import { ambienceLoopSamples } from '../content/audioSamples';

// Only wind and score follow the listener. Everything else must have a source in the scene.
export const valleyLoops = {
  wind: ambienceLoopSamples.wind,
  musicBed: ambienceLoopSamples.musicBed,
  musicBloom: ambienceLoopSamples.musicBloom,
};
export type LoopId = keyof typeof valleyLoops;
export type HabitatId = 'water' | 'windmill' | 'birds' | 'bees' | 'chimes' | 'hollow';
export type JourneyMood = 'trail' | 'lantern' | 'gardens' | 'festival' | 'farewell';

export interface WorldMixState {
  valleyProgress: number;
  localProgress?: number;
  activeRegionId: string;
  journeyMood?: JourneyMood;
  tasks: {
    repairIrrigation: boolean;
    freePollinators: boolean;
    ringWindChimes?: boolean;
    awakenFungiLanterns: boolean;
    restartWindmill: boolean;
    guideBirdsSkyward: boolean;
  };
}

const quiet: Record<LoopId | HabitatId, number> = {
  wind: 0, birds: 0, bees: 0, water: 0, hollow: 0, windmill: 0, chimes: 0,
  musicBed: 0, musicBloom: 0,
};

export function getValleyMix(state: WorldMixState) {
  const { activeRegionId: region, tasks, journeyMood = 'gardens' } = state;
  const progress = Math.max(0, Math.min(1, state.localProgress ?? state.valleyProgress));
  const levels = { ...quiet };
  if (journeyMood === 'trail' || journeyMood === 'lantern') {
    const lit = journeyMood === 'lantern';
    levels.wind = lit ? 0.11 : 0.16;
    levels.musicBed = lit ? 0.15 : 0.11;
    return { levels, cutoff: lit ? 1340 : 640 };
  }
  levels.musicBed = 0.19 * Math.max(0, 1 - progress / 0.67);
  levels.musicBloom = 0.26 * Math.max(0, (progress - 0.34) / 0.66);
  levels.birds = progress * 0.39;
  switch (region) {
    case 'sunken_garden':
      levels.wind = 0.12 - progress * 0.08;
      levels.water = tasks.repairIrrigation ? 0.11 : 0.045;
      levels.bees = tasks.freePollinators ? 0.18 : 0;
      break;
    case 'cinder_meadow':
      levels.wind = 0.18 - 0.11 * progress;
      levels.chimes = tasks.ringWindChimes ? 0.32 : 0;
      break;
    case 'mosslight_hollow':
      levels.wind = 0.08 - 0.05 * progress;
      levels.hollow = tasks.awakenFungiLanterns ? 0.26 : 0;
      levels.birds *= 0.45;
      break;
    case 'cloudmill_ridge':
      levels.wind = 0.21 - 0.10 * progress;
      levels.water = 0.063;
      levels.windmill = tasks.restartWindmill ? 0.87 : 0;
      levels.birds = tasks.guideBirdsSkyward ? 0.46 : 0.13 * progress;
      break;
    default:
      levels.wind = 0.13 - 0.08 * progress;
      break;
  }
  if (journeyMood === 'festival' || journeyMood === 'farewell') {
    levels.musicBed = 0;
    levels.musicBloom = journeyMood === 'festival' ? 0.32 : 0.23;
    levels.wind = 0.045;
    levels.birds = 0.29;
  }
  return { levels, cutoff: 950 + progress * 8900 };
}
