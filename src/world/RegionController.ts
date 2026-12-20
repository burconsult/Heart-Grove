import type { EventBus } from '../core/EventBus';
import type { GameEvents } from '../core/GameEvents';
import type { RegionSnapshot } from './types';
import type { WorldState } from './WorldState';

export class RegionController {
  private readonly unsubscribe: () => void;

  constructor(
    private readonly regionId: string,
    private readonly world: WorldState,
    events: EventBus<GameEvents>,
    private readonly apply: (snapshot: RegionSnapshot) => void,
  ) {
    this.unsubscribe = events.on('regionStateChanged', (snapshot) => {
      if (snapshot.id === this.regionId) {
        this.apply(snapshot);
      }
    });

    this.sync();
  }

  sync(): void {
    this.apply(this.world.getRegionSnapshot(this.regionId));
  }

  dispose(): void {
    this.unsubscribe();
  }
}
