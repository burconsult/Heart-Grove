import { browserStorage } from './BrowserStorage';
import type { GroveMilestone, RegionSaveState, RegionStage, SaveData } from '../world/types';

const SAVE_KEY = 'bloombound-save';
const BACKUP_KEY = 'bloombound-save-recovery';
export const SAVE_VERSION = 7;

export class SaveStore {
  load(): SaveData | null {
    const raw = browserStorage.getItem(SAVE_KEY);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw);
      const migrated = migrateSaveData(parsed);
      if (!migrated) {
        this.preserveForRecovery(raw);
        return null;
      }
      if (parsed.version !== SAVE_VERSION) {
        if (parsed.version < 7 && !browserStorage.getItem('bloombound-save-pre-3')) {
          browserStorage.setItem('bloombound-save-pre-3', raw);
        }
        this.save(migrated);
      }
      return migrated;
    } catch {
      this.preserveForRecovery(raw);
      return null;
    }
  }

  save(data: SaveData): void {
    const normalized = migrateSaveData({ ...data, version: SAVE_VERSION });
    if (!normalized) {
      throw new Error('Refused to write invalid Heart Grove save data.');
    }
    browserStorage.setItem(SAVE_KEY, JSON.stringify(normalized));
  }

  private preserveForRecovery(raw: string): void {
    browserStorage.setItem(
      BACKUP_KEY,
      JSON.stringify({ capturedAt: new Date().toISOString(), raw }),
    );
  }
}

export function migrateSaveData(value: unknown): SaveData | null {
  if (!isRecord(value)) {
    return null;
  }

  const version = toFiniteNumber(value.version);
  if (version === null || version < 1 || version > SAVE_VERSION) {
    return null;
  }

  const regions: Record<string, RegionSaveState> = {};
  if (isRecord(value.regions)) {
    for (const [regionId, rawRegion] of Object.entries(value.regions)) {
      if (!isRecord(rawRegion)) {
        continue;
      }
      regions[regionId] = {
        vitality: Math.max(0, toFiniteNumber(rawRegion.vitality) ?? 0),
        completedTasks: stringArray(rawRegion.completedTasks),
      };
    }
  }

  const rawCollectibles = isRecord(value.collectibles) ? value.collectibles : {};
  const rawJourney = isRecord(value.journey) ? value.journey : {};
  const rawNpcState = isRecord(value.npcState) ? value.npcState : {};
  const formerJourney = rawJourney.firstBloomComplete === true ||
    Object.values(regions).some(region => region.completedTasks.length > 0) ||
    stringArray(rawCollectibles.collectedCharmIds).length > 0 ||
    stringArray(rawJourney.talkedNpcIds).length > 0 ||
    stringArray(rawJourney.interactedCreatureIds).length > 0;
  const milestones: readonly GroveMilestone[] = ['trail', 'lantern', 'gardens', 'celebrated', 'farewell'];
  const milestone = milestones.find(step => step === rawJourney.groveMilestone) ??
    (formerJourney ? 'gardens' : 'trail');
  const npcState: Record<string, RegionStage> = {};
  for (const [npcId, stage] of Object.entries(rawNpcState)) {
    if (stage === 'blighted' || stage === 'awakening' || stage === 'thriving') {
      npcState[npcId] = stage;
    }
  }

  return {
    version: SAVE_VERSION,
    regions,
    skyPost: isRecord(value.skyPost) ? value.skyPost : undefined,
    npcState,
    collectibles: {
      collectedCharmIds: stringArray(rawCollectibles.collectedCharmIds),
      unspentBloomCharms: Math.max(
        0,
        toFiniteNumber(rawCollectibles.unspentBloomCharms) ?? 0,
      ),
      lifetimeBloomCharms: Math.max(
        0,
        toFiniteNumber(rawCollectibles.lifetimeBloomCharms) ?? 0,
      ),
      unlockFlags: stringArray(rawCollectibles.unlockFlags),
    },
    journey: {
      groveMilestone: milestone,
      talkedNpcIds: stringArray(rawJourney.talkedNpcIds),
      interactedCreatureIds: stringArray(rawJourney.interactedCreatureIds),
      firstBloomComplete: rawJourney.firstBloomComplete === true,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return [...new Set(value.filter((item): item is string => typeof item === 'string'))];
}

function toFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
