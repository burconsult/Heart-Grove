import { Vector2, Vector3 } from 'three';

export interface GardenSite {
  id: string;
  x: number;
  z: number;
}

// Age in seconds since water/light first reached the site. A loaded save begins fully settled.
export const settledAge = 32;
export class GardenRestoration {
  readonly centers = [new Vector2(), new Vector2(), new Vector2()];
  readonly fronts = [new Vector3(0, 0, -1), new Vector3(0, 0, -1), new Vector3(0, 0, -1)];
  private sites: GardenSite[] = [];

  configure(sites: GardenSite[]) {
    this.sites = sites;
    sites.forEach((site, i) => this.centers[i].set(site.x, site.z));
  }

  sync(completed: readonly string[], immediate: boolean, origin?: Vector2) {
    this.sites.forEach((site, i) => {
      const wave = this.fronts[i];
      if (!completed.includes(site.id)) {
        wave.set(site.x, site.z, -1);
      } else if (immediate || wave.z < 0) {
        wave.set(origin?.x ?? site.x, origin?.y ?? site.z, immediate ? settledAge : 0);
      }
    });
  }

  age(taskId: string): number {
    const i = this.sites.findIndex(site => site.id === taskId);
    return this.fronts[i]?.z ?? -1;
  }

  tick(delta: number, reducedMotion: boolean) {
    for (const wave of this.fronts) {
      if (wave.z >= 0 && wave.z < settledAge) {
        wave.z = reducedMotion ? settledAge : Math.min(settledAge, wave.z + delta);
      }
    }
  }
}
