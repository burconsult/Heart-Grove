import { regionDefinitions } from '../content';
import { BLOOM_CHARMS } from '../content/layout/worldLayout';
import type { WorldState } from './WorldState';

type Verse = {
  clue: string;
  symbol: 'ribbon' | 'key' | 'bell' | 'vial' | 'pennant';
  notes: number[];
};

// Each four-beat phrase can stand alone or follow any previously recovered phrase.
const verses: Record<string, Verse> = {
  'echo-heart-lost-ribbon': {
    clue: 'Mira hung a ribbon by the old well. Follow the roots southwest, beyond the stones.',
    symbol: 'ribbon', notes: [0, 2, 3, 2],
  },
  'echo-sunken-brass-key': {
    clue: 'Look past the potting bench at the southwest edge of the waterworks. Brass still glints in the silt.',
    symbol: 'key', notes: [1, 2, 4, 3],
  },
  'echo-cinder-fox-bell': {
    clue: 'A fox ran southeast past the burrow. Listen for the little bell it left in the barley.',
    symbol: 'bell', notes: [2, 4, 5, 4],
  },
  'echo-hollow-mooncap-vial': {
    clue: 'Walk west of the Whisper Tree, then a little north. A glass vial holds the last light of the mooncaps.',
    symbol: 'vial', notes: [5, 3, 2, 1],
  },
  'echo-cloudmill-blue-pennant': {
    clue: 'The wind carried a scrap of blue to the far southeast of the ridge. Look for it below the skyline.',
    symbol: 'pennant', notes: [2, 1, 3, 0],
  },
};

export const echoes = BLOOM_CHARMS.filter(charm => verses[charm.id]).map(charm => ({
  ...charm, ...verses[charm.id],
  region: regionDefinitions.find(region => region.id === charm.regionId)!.displayName,
  name: charm.displayName!.replace('Echo Keepsake: ', ''),
}));
export type Echo = typeof echoes[number];
export const beatSeconds = 0.32;

/** Pulse plays one note of the local verse per tap. Only the accompanying
 * rustle depends on tempo. A long pause leaves the next note in place. */
export class PulseMelody {
  private verse?: Echo;
  private index = 0;
  private last = -Infinity;

  tap(region: string, seconds: number) {
    const verse = echoes.find(echo => echo.regionId === region);
    if (!verse) return;
    const changed = this.verse !== verse;
    const gap = seconds - this.last;
    if (!changed && gap < .085) return; // Ignore duplicate input from the same tap.
    if (changed) this.index = 0;
    const pitch = verse.notes[this.index];
    this.verse = verse;
    this.index = (this.index + 1) % verse.notes.length;
    this.last = seconds;
    return { pitch, rustle: changed || gap > 2.4 };
  }
}

export function recoveredEchoes(world: Pick<WorldState, 'isBloomCharmCollected'>): Echo[] {
  return echoes.filter(echo => world.isBloomCharmCollected(echo.id));
}

/** Only the next leg exists in the current scene. Re-evaluate after every crossing. */
export function echoRoute(echo: Echo, region: string) {
  if (region === echo.regionId) return { id: echo.id, title: 'Find the ' + echo.name };
  if (region === 'heart_grove') return { id: 'portal_' + echo.regionId, title: 'Enter ' + echo.region };
  return { id: 'return_to_hub_' + region, title: 'Return to Heart Grove' };
}
