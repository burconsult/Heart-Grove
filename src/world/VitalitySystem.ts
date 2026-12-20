import type { RegionDefinition, RegionStage } from './types';

export class VitalitySystem {
  private readonly regions = new Map<string, RegionDefinition>();

  constructor(definitions: RegionDefinition[]) {
    for (const definition of definitions) {
      this.regions.set(definition.id, definition);
    }
  }

  clamp(regionId: string, value: number): number {
    const definition = this.getDefinition(regionId);
    return Math.max(0, Math.min(value, definition.vitality.max));
  }

  getStage(regionId: string, vitality: number): RegionStage {
    const definition = this.getDefinition(regionId);

    if (vitality >= definition.vitality.thrivingThreshold) {
      return 'thriving';
    }

    if (vitality >= definition.vitality.awakeningThreshold) {
      return 'awakening';
    }

    return 'blighted';
  }

  getDefinition(regionId: string): RegionDefinition {
    const definition = this.regions.get(regionId);
    if (!definition) {
      throw new Error(`Unknown region: ${regionId}`);
    }
    return definition;
  }
}
