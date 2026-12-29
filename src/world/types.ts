export type RegionStage = 'blighted' | 'awakening' | 'thriving';

export type TaskKind = 'plant' | 'free' | 'repair' | 'guide' | 'listen';

export interface RegionDefinition {
  id: string;
  displayName: string;
  description: string;
  initialState: RegionStage;
  accent: string;
  vitality: {
    awakeningThreshold: number;
    thrivingThreshold: number;
    max: number;
  };
  spawnPoint: [number, number, number];
  tasks: string[];
}

export interface TaskDefinition {
  id: string;
  displayName: string;
  kind: TaskKind;
  regionId: string;
  prerequisites: string[];
  vitalityReward: number;
  description: string;
  resultDescription?: string;
}

export interface NpcDefinition {
  id: string;
  displayName: string;
  title?: string;
  role?: string;
  visualTheme?: string;
  signatureItem?: string;
  keepsake?: string;
  biography?: string;
  regionId: string;
  accent: string;
  position: [number, number, number];
  dialoguePools: Record<RegionStage, string[]>;
}

export interface RegionSaveState {
  vitality: number;
  completedTasks: string[];
}

export type GroveMilestone = 'trail' | 'lantern' | 'gardens' | 'celebrated' | 'farewell';

export interface SaveData {
  version: number;
  /** Opaque data from the separate 3.1 edition. Never used by the valley. */
  skyPost?: Record<string, unknown>;
  regions: Record<string, RegionSaveState>;
  npcState: Record<string, RegionStage>;
  collectibles?: {
    collectedCharmIds: string[];
    unspentBloomCharms: number;
    lifetimeBloomCharms: number;
    unlockFlags: string[];
  };
  journey?: {
    groveMilestone?: GroveMilestone;
    talkedNpcIds: string[];
    interactedCreatureIds?: string[];
    firstBloomComplete?: boolean;
  };
}

export interface SettingsData {
  muted: boolean;
  subtitles: boolean;
  reducedMotion: boolean;
  cameraFollow: boolean;
  highContrast: boolean;
  textScale: 'default' | 'large';
  quality: 'auto' | 'economy' | 'low' | 'high';
}

export interface RegionSnapshot {
  id: string;
  displayName: string;
  vitality: number;
  maxVitality: number;
  stage: RegionStage;
  completionRatio: number;
  completedTasks: string[];
  totalTasks: number;
  description: string;
  accent: string;
}

export interface TaskCompletionResult {
  regionId: string;
  taskId: string;
  taskName: string;
  kind: TaskKind;
  reward: number;
  stage: RegionStage;
  vitality: number;
}

export interface ValleySummary {
  completedTasks: number;
  totalTasks: number;
  thrivingRegions: number;
  totalRegions: number;
  heartStage: RegionStage;
}

export interface BloomCharmResult {
  id: string;
  accent: string;
  collected: number;
  total: number;
  unspent: number;
}
