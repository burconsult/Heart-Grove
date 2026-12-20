import { npcDefinitions, regionDefinitions, taskDefinitions } from '../content';
import { restorationReplies } from '../content/dialogue/journey';
import { BLOOM_CHARMS, TOTAL_BLOOM_CHARMS } from '../content/layout/worldLayout';
import type { EventBus } from '../core/EventBus';
import type { GameEvents } from '../core/GameEvents';
import { SAVE_VERSION, SaveStore } from '../core/SaveStore';
import {
  type BloomCharmResult,
  type GroveMilestone,
  type NpcDefinition,
  type RegionDefinition,
  type RegionSnapshot,
  type RegionStage,
  type SaveData,
  type TaskCompletionResult,
  type TaskDefinition,
  type ValleySummary,
} from './types';
import { VitalitySystem } from './VitalitySystem';

interface RegionProgress {
  vitality: number;
  completedTasks: Set<string>;
}

export class WorldState {
  readonly events: EventBus<GameEvents>;
  private readonly saveStore = new SaveStore();
  private readonly vitalitySystem = new VitalitySystem(regionDefinitions);
  private readonly regions = new Map<string, RegionDefinition>();
  private readonly tasks = new Map<string, TaskDefinition>();
  private readonly taskOrder = new Map<string, TaskDefinition[]>();
  private readonly npcs = new Map<string, NpcDefinition>();
  private readonly progress = new Map<string, RegionProgress>();
  private readonly npcStages = new Map<string, RegionStage>();
  private readonly dialogueCursor = new Map<string, number>();
  private readonly talkedNpcIds = new Set<string>();
  private readonly interactedCreatureIds = new Set<string>();
  private readonly collectedCharmIds = new Set<string>();
  private readonly unlockFlags = new Set<string>();
  private firstBloomComplete = false;
  private groveMilestone: GroveMilestone = 'trail';
  private archivedPost?: SaveData['skyPost'];
  private journeyStarted = false;
  private unspentBloomCharms = 0;
  private lifetimeBloomCharms = 0;

  constructor(events: EventBus<GameEvents>) {
    this.events = events;

    for (const definition of regionDefinitions) {
      this.regions.set(definition.id, definition);
    }

    for (const definition of taskDefinitions) {
      this.tasks.set(definition.id, definition);
      const bucket = this.taskOrder.get(definition.regionId) ?? [];
      bucket.push(definition);
      this.taskOrder.set(definition.regionId, bucket);
    }

    for (const definition of npcDefinitions) {
      this.npcs.set(definition.id, definition);
    }

    const saved = this.saveStore.load();
    this.journeyStarted = saved !== null;
    this.hydrate(saved);
    this.syncNpcStages();
  }

  getRegionSnapshot(regionId: string): RegionSnapshot {
    const definition = this.getRegionDefinition(regionId);
    const region = this.getRegionProgress(regionId);
    const totalTasks = this.getTasksForRegion(regionId).length;

    if (regionId === 'heart_grove') {
      const valleyProgress = this.getOuterRegions().reduce((sum, currentRegion) => {
        const current = this.getRegionProgress(currentRegion.id);
        return sum + current.vitality / currentRegion.vitality.max;
      }, 0);
      const completionRatio = valleyProgress / Math.max(this.getOuterRegions().length, 1);
      const vitality = Math.round(definition.vitality.max * completionRatio);
      const stage = this.vitalitySystem.getStage(regionId, vitality);
      return {
        id: definition.id,
        displayName: definition.displayName,
        vitality,
        maxVitality: definition.vitality.max,
        stage,
        completionRatio,
        completedTasks: [],
        totalTasks,
        description: definition.description,
        accent: definition.accent,
      };
    }

    const stage = this.vitalitySystem.getStage(regionId, region.vitality);
    // Older saves may have the vitality of a retired task. Keep that value,
    // but don't announce a thriving garden before its keeper can come home.
    const stillWorking = stage === 'thriving' && region.completedTasks.size < totalTasks;

    return {
      id: definition.id,
      displayName: definition.displayName,
      vitality: region.vitality,
      maxVitality: definition.vitality.max,
      stage: stillWorking ? 'awakening' : stage,
      completionRatio: region.vitality / definition.vitality.max,
      completedTasks: [...region.completedTasks],
      totalTasks,
      description: definition.description,
      accent: definition.accent,
    };
  }

  getTasksForRegion(regionId: string): TaskDefinition[] {
    return this.taskOrder.get(regionId) ?? [];
  }

  getRegionDefinition(regionId: string): RegionDefinition {
    const definition = this.regions.get(regionId);
    if (!definition) {
      throw new Error(`Unknown region definition: ${regionId}`);
    }
    return definition;
  }

  getRegionStage(regionId: string): RegionStage {
    return this.getRegionSnapshot(regionId).stage;
  }

  getTaskDefinition(taskId: string): TaskDefinition {
    return this.getTask(taskId);
  }

  getRegionIds(): string[] {
    return [...this.regions.keys()];
  }

  getOuterRegionIds(): string[] {
    return this.getOuterRegions().map((region) => region.id);
  }

  isTaskComplete(taskId: string): boolean {
    const task = this.getTask(taskId);
    return this.getRegionProgress(task.regionId).completedTasks.has(taskId);
  }

  areTaskPrerequisitesMet(taskId: string): boolean {
    const task = this.getTask(taskId);
    return task.prerequisites.every((prerequisite) => this.isTaskComplete(prerequisite));
  }

  completeTask(taskId: string): TaskCompletionResult | null {
    const task = this.getTask(taskId);
    if (this.isTaskComplete(taskId) || !this.areTaskPrerequisitesMet(taskId)) {
      return null;
    }

    const region = this.getRegionProgress(task.regionId);
    region.completedTasks.add(task.id);
    region.vitality = this.vitalitySystem.clamp(
      task.regionId,
      region.vitality + task.vitalityReward,
    );

    const taskResult = this.snapshotTaskResult(task);
    this.syncNpcStages();
    this.persist();
    this.events.emit('taskCompleted', taskResult);
    this.events.emit('regionStateChanged', this.getRegionSnapshot(task.regionId));
    this.events.emit('regionStateChanged', this.getRegionSnapshot('heart_grove'));

    return taskResult;
  }

  getNextIncompleteTask(regionId: string): TaskDefinition | null {
    const regionTasks = this.getTasksForRegion(regionId);
    const nextInRegion =
      regionTasks.find(
        (task) => !this.isTaskComplete(task.id) && this.areTaskPrerequisitesMet(task.id),
      ) ??
      regionTasks.find((task) => !this.isTaskComplete(task.id));

    if (nextInRegion) {
      return nextInRegion;
    }

    for (const outerRegionId of this.getOuterRegionIds()) {
      const tasks = this.getTasksForRegion(outerRegionId);
      const nextTask =
        tasks.find(
          (task) =>
            !this.isTaskComplete(task.id) && this.areTaskPrerequisitesMet(task.id),
        ) ?? tasks.find((task) => !this.isTaskComplete(task.id));
      if (nextTask) {
        return nextTask;
      }
    }

    return null;
  }

  getNpcStage(npcId: string): RegionStage {
    return this.npcStages.get(npcId) ?? 'blighted';
  }

  /** A guest earns the crossing by finishing the actual repairs, independently
   * of stage thresholds, the other gardens and the festival cutscene. */
  canVisitGrove(npcId: string): boolean {
    const { regionId } = this.getNpcDefinition(npcId);
    return regionId === 'heart_grove' || this.getRepairFraction(regionId) === 1;
  }

  getNpcRestoration(npcId: string): number {
    return this.getRepairFraction(this.getNpcDefinition(npcId).regionId);
  }

  /** Faces, windows and the crossing should agree, including on a resumed visit. */
  getRepairFraction(regionId: string): number {
    const regions = regionId === 'heart_grove' ? this.getOuterRegionIds() : [regionId];
    let done = 0, total = 0;
    for (const id of regions) {
      for (const task of this.getTasksForRegion(id)) {
        total++;
        if (this.isTaskComplete(task.id)) done++;
      }
    }
    return total ? done / total : 0;
  }

  getNpcDefinition(npcId: string): NpcDefinition {
    const definition = this.npcs.get(npcId);
    if (!definition) {
      throw new Error(`Unknown NPC: ${npcId}`);
    }
    return definition;
  }

  getNpcDefinitions(): NpcDefinition[] {
    return [...this.npcs.values()];
  }

  getNpcInteractionSummary(): { talked: number; total: number } {
    return {
      talked: this.talkedNpcIds.size,
      total: this.npcs.size,
    };
  }

  getCreatureInteractionCount(validCreatureIds?: readonly string[]): number {
    if (!validCreatureIds) {
      return this.interactedCreatureIds.size;
    }

    const validCreatures = new Set(validCreatureIds);
    return [...this.interactedCreatureIds].filter((creatureId) =>
      validCreatures.has(creatureId),
    ).length;
  }

  recordNpcInteraction(npcId: string): void {
    const definition = this.getNpcDefinition(npcId);
    const wasNew = !this.talkedNpcIds.has(npcId);
    this.talkedNpcIds.add(npcId);
    if (wasNew) {
      this.persist();
    }
    this.events.emit('npcInteracted', {
      npcId,
      displayName: definition.displayName,
      regionId: definition.regionId,
    });
  }

  recordCreatureInteraction(creatureId: string): void {
    if (this.interactedCreatureIds.has(creatureId)) {
      return;
    }

    this.interactedCreatureIds.add(creatureId);
    this.persist();
  }

  hasCompletedFirstBloom(): boolean {
    return this.firstBloomComplete;
  }

  getGroveMilestone(): GroveMilestone {
    return this.groveMilestone;
  }

  advanceGroveStory(next: Exclude<GroveMilestone, 'trail'>): boolean {
    const previous = { lantern: 'trail', gardens: 'lantern', celebrated: 'gardens', farewell: 'celebrated' } as const;
    if (this.groveMilestone !== previous[next]) return false;
    if (next === 'celebrated') {
      const valley = this.getValleySummary();
      if (valley.completedTasks !== valley.totalTasks) return false;
    }
    this.groveMilestone = next;
    this.persist();
    return true;
  }

  completeFirstBloom(): void {
    if (this.firstBloomComplete) {
      return;
    }
    this.firstBloomComplete = true;
    this.persist();
  }

  getValleySummary(): ValleySummary {
    const outerSnapshots = this.getOuterRegionIds().map((regionId) =>
      this.getRegionSnapshot(regionId),
    );
    const completedTasks = outerSnapshots.reduce(
      (sum, snapshot) => sum + snapshot.completedTasks.length,
      0,
    );
    const totalTasks = outerSnapshots.reduce(
      (sum, snapshot) => sum + snapshot.totalTasks,
      0,
    );
    const thrivingRegions = outerSnapshots.filter(
      (snapshot) => snapshot.stage === 'thriving',
    ).length;

    return {
      completedTasks,
      totalTasks,
      thrivingRegions,
      totalRegions: outerSnapshots.length,
      heartStage: this.getRegionStage('heart_grove'),
    };
  }

  getBloomCharmSummary(): { collected: number; total: number; unspent: number } {
    return {
      collected: this.collectedCharmIds.size,
      total: TOTAL_BLOOM_CHARMS,
      unspent: this.unspentBloomCharms,
    };
  }

  isBloomCharmCollected(charmId: string): boolean {
    return this.collectedCharmIds.has(charmId);
  }

  collectBloomCharm(charmId: string): BloomCharmResult | null {
    if (this.collectedCharmIds.has(charmId)) {
      return null;
    }

    const definition = BLOOM_CHARMS.find((charm) => charm.id === charmId);
    if (!definition) {
      throw new Error(`Unknown bloom charm: ${charmId}`);
    }

    this.collectedCharmIds.add(charmId);
    this.lifetimeBloomCharms += 1;
    this.unspentBloomCharms += 1;
    this.persist();

    const result: BloomCharmResult = {
      id: charmId,
      accent: definition.accent,
      collected: this.collectedCharmIds.size,
      total: TOTAL_BLOOM_CHARMS,
      unspent: this.unspentBloomCharms,
    };
    this.events.emit('collectibleCollected', result);
    return result;
  }

  pickNpcDialogue(npcId: string, stage: RegionStage, take?: number): string {
    const definition = this.getNpcDefinition(npcId);
    const pool = definition.dialoguePools[stage];
    // Keep a conversation in step with the garden, including after a reload.
    // Only the first reply is true until the second repair. The first thriving
    // take belongs to the moment of release, the second to later visits.
    if (take === undefined && definition.regionId !== 'heart_grove') {
      const [first, second] = this.getTasksForRegion(definition.regionId);
      if (stage === 'awakening' && first && second && !this.isTaskComplete(second.id)) {
        take = restorationReplies[first.id];
      }
      if (stage === 'thriving') take = 1;
    }
    // The guests arrive before the arch opens. Keep the invitation for after Sable’s farewell.
    if (stage === 'thriving' && this.groveMilestone !== 'farewell' &&
        (npcId === 'sable' || npcId === 'juniper')) return pool[1];
    // Once their friend is back, retire the lines about waiting for them.
    if (stage === 'blighted' && ((npcId === 'rowan' && this.canVisitGrove('ferrin')) ||
        (npcId === 'mira' && this.canVisitGrove('ember')))) return pool[1];
    const key = npcId + '/' + stage;
    const cursor = take ?? this.dialogueCursor.get(key) ?? 0;
    this.dialogueCursor.set(key, cursor + 1);
    return pool[cursor % pool.length] ?? pool[0] ?? 'The valley is listening.';
  }

  get hasSavedJourney(): boolean {
    return this.journeyStarted;
  }

  beginJourney(): void {
    if (!this.journeyStarted) this.persist();
  }

  restartJourney(): void {
    this.hydrate(null);
    this.dialogueCursor.clear();
    this.syncNpcStages();
    this.persist();
  }

  private hydrate(saved: SaveData | null): void {
    this.archivedPost = saved?.skyPost;
    for (const definition of regionDefinitions) {
      const snapshot = saved?.regions?.[definition.id];
      // Old saves can contain retired IDs or omit the vitality earned by a
      // repair. A stale entry must never count as a third repair or a guest.
      const completedTasks = new Set((snapshot?.completedTasks ?? []).filter(id =>
        this.tasks.get(id)?.regionId === definition.id,
      ));
      const earned = this.getTasksForRegion(definition.id).reduce((total, task) =>
        total + (completedTasks.has(task.id) ? task.vitalityReward : 0), 0);
      this.progress.set(definition.id, {
        vitality: this.vitalitySystem.clamp(
          definition.id,
          Math.max(earned, snapshot?.vitality ??
            (definition.initialState === 'blighted' ? 0 : definition.vitality.awakeningThreshold)),
        ),
        completedTasks,
      });
    }

    this.collectedCharmIds.clear();
    for (const charmId of saved?.collectibles?.collectedCharmIds ?? []) {
      this.collectedCharmIds.add(charmId);
    }
    this.unspentBloomCharms = saved?.collectibles?.unspentBloomCharms ?? 0;
    this.lifetimeBloomCharms = saved?.collectibles?.lifetimeBloomCharms ?? 0;
    this.unlockFlags.clear();
    for (const flag of saved?.collectibles?.unlockFlags ?? []) {
      this.unlockFlags.add(flag);
    }
    this.talkedNpcIds.clear();
    for (const npcId of saved?.journey?.talkedNpcIds ?? []) {
      if (this.npcs.has(npcId)) {
        this.talkedNpcIds.add(npcId);
      }
    }
    this.interactedCreatureIds.clear();
    for (const creatureId of saved?.journey?.interactedCreatureIds ?? []) {
      this.interactedCreatureIds.add(creatureId);
    }
    this.firstBloomComplete = saved?.journey?.firstBloomComplete ?? false;
    this.groveMilestone = saved?.journey?.groveMilestone ?? 'trail';
    // A stale ending flag must not open the departure arch while a garden
    // still has a locked keeper. Keep every valid repair and collectible.
    if ((this.groveMilestone === 'celebrated' || this.groveMilestone === 'farewell')
        && this.getRepairFraction('heart_grove') < 1) this.groveMilestone = 'gardens';
  }

  private syncNpcStages(): void {
    // The Heart Tree can flourish before the last guest arrives. The keepers'
    // last memories are of the reunion, which needs all four gardens.
    const valley = this.getValleySummary();
    const grove = valley.heartStage === 'thriving' && valley.completedTasks < valley.totalTasks
      ? 'awakening' : valley.heartStage;
    for (const npc of this.npcs.values()) {
      const stage = npc.regionId === 'heart_grove' ? grove : this.getRegionStage(npc.regionId);
      this.npcStages.set(npc.id, stage);
    }
  }

  private persist(): void {
    const regions = Object.fromEntries(
      [...this.progress.entries()].map(([regionId, progress]) => [
        regionId,
        {
          vitality: progress.vitality,
          completedTasks: [...progress.completedTasks],
        },
      ]),
    );

    const npcState = Object.fromEntries(this.npcStages.entries());

    this.saveStore.save({
      version: SAVE_VERSION,
      skyPost: this.archivedPost,
      regions,
      npcState,
      collectibles: {
        collectedCharmIds: [...this.collectedCharmIds],
        unspentBloomCharms: this.unspentBloomCharms,
        lifetimeBloomCharms: this.lifetimeBloomCharms,
        unlockFlags: [...this.unlockFlags],
      },
      journey: {
        groveMilestone: this.groveMilestone,
        talkedNpcIds: [...this.talkedNpcIds],
        interactedCreatureIds: [...this.interactedCreatureIds],
        firstBloomComplete: this.firstBloomComplete,
      },
    });
    this.journeyStarted = true;
  }

  private snapshotTaskResult(task: TaskDefinition): TaskCompletionResult {
    const snapshot = this.getRegionSnapshot(task.regionId);
    return {
      regionId: task.regionId,
      taskId: task.id,
      taskName: task.displayName,
      kind: task.kind,
      reward: task.vitalityReward,
      stage: snapshot.stage,
      vitality: snapshot.vitality,
    };
  }

  private getRegionProgress(regionId: string): RegionProgress {
    const progress = this.progress.get(regionId);
    if (!progress) {
      throw new Error(`Unknown region progress: ${regionId}`);
    }
    return progress;
  }

  private getTask(taskId: string): TaskDefinition {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(`Unknown task: ${taskId}`);
    }
    return task;
  }

  private getOuterRegions(): RegionDefinition[] {
    return regionDefinitions.filter((definition) => definition.id !== 'heart_grove');
  }
}
