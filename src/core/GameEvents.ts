import type {
  BloomCharmResult,
  SettingsData,
  TaskCompletionResult,
  RegionSnapshot,
} from '../world/types';

export interface GameEvents {
  taskCompleted: TaskCompletionResult;
  collectibleCollected: BloomCharmResult;
  regionStateChanged: RegionSnapshot;
  npcInteracted: {
    npcId: string;
    displayName: string;
    regionId: string;
  };
  settingsChanged: SettingsData;
}
