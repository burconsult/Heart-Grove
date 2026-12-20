import { Vector3, type PerspectiveCamera } from 'three';
import type { Interactable } from '../entities/Interactable';
import type { WorldState } from '../world/WorldState';

const anchor = new Vector3();

/** A walk, a prompt and a press must all agree about what is in reach. */
export class InteractionSensor {
  private current: Interactable | null = null;

  constructor(private readonly range: number) {}

  clear(): void {
    this.current = null;
  }

  reach(site: Interactable, world: WorldState) {
    switch (site.kind) {
      case 'animal': return Math.min(this.range, 2.35);
      case 'pickup': return Math.min(this.range, 2.2);
      case 'task': return world.isTaskComplete(site.id) ? Math.min(this.range, 2.65) : this.range;
      default: return this.range;
    }
  }

  inReach(site: Interactable, position: Vector3, world: WorldState) {
    return this.distanceTo(site, position, world) !== undefined;
  }

  private distanceTo(site: Interactable, position: Vector3, world: WorldState) {
    site.object.getWorldPosition(anchor);
    const distance = Math.hypot(position.x - anchor.x, position.z - anchor.z);
    if (distance < this.reach(site, world) && site.isActive(world) && site.getPrompt(world)) return distance;
  }

  resolve(
    position: Vector3, interactables: Interactable[], world: WorldState,
    yaw?: number, destination?: Interactable, guided?: Interactable,
  ): Interactable | null {
    // A deliberate walk wins until the player steers away. Do not keep stale
    // references to a collected keepsake, hidden visitor or previous scene.
    if (guided && interactables.includes(guided) && this.inReach(guided, position, world)) {
      return this.current = guided;
    }
    const forwardX = yaw === undefined ? 0 : -Math.sin(yaw);
    const forwardZ = yaw === undefined ? 0 : -Math.cos(yaw);
    let best: Interactable | null = null;
    let lowest = Infinity;
    let wildlife: Interactable | null = null;
    let animalScore = Infinity;
    let protectedSite = false;
    for (const site of interactables) {
      const distance = this.distanceTo(site, position, world);
      if (distance === undefined) continue;
      const x = anchor.x - position.x, z = anchor.z - position.z;
      // The camera breaks ties, but looking away never makes a lone prompt
      // disappear. Ease out the bearing directly underneath a flying friend.
      const facing = (x * forwardX + z * forwardZ) / Math.max(.8, distance);
      const work = site.kind === 'task' && !world.isTaskComplete(site.id);
      const gateway = site.kind === 'gate';
      protectedSite ||= work || gateway || site === destination;
      const priority = work ? 1.45 : gateway ? .95 : site.kind === 'animal' ? -.45 :
        site.kind === 'task' ? -.65 : 0;
      const score = distance - .72 * facing - priority - (site === destination ? .65 : 0)
        - (site === this.current ? .28 : 0);
      if (site.kind === 'animal') {
        if (score < animalScore) { animalScore = score; wildlife = site; }
      } else if (score < lowest) {
        lowest = score;
        best = site;
      }
    }
    // Roaming animals may pass through a gate or a repair mid-press.
    // They never displace it, but an explicit tap can still select them.
    return this.current = !protectedSite && animalScore < lowest ? wildlife : best;
  }
}

/** Direct taps on a silhouette can ask for a different visit from Walk there.
 * Test the near side first, not the destination in the distance behind it. */
export function tappedSite(camera: PerspectiveCamera, x: number, y: number,
  sites: Interactable[], world: WorldState) {
  const ray = new Vector3(x, y, .5).unproject(camera).sub(camera.position).normalize();
  const offset = new Vector3();
  let nearest = 27;
  let hit: Interactable | undefined;
  for (const site of sites) {
    if (!site.isActive(world) || !site.getPrompt(world)) continue;
    site.object.getWorldPosition(offset);
    const large = site.kind === 'task' || site.kind === 'gate';
    const flying = site.kind === 'animal' && offset.y > .65;
    const radius = large ? 1.05 : .5;
    const height = large ? 3.2 : site.kind === 'animal' ? (flying ? .4 : 1.15) : 1.85;
    offset.sub(camera.position);
    const t = (offset.x * ray.x + offset.z * ray.z) / Math.max(.001, ray.x ** 2 + ray.z ** 2);
    if (t <= 0 || t >= nearest) continue;
    const h = t * ray.y - offset.y;
    if (h < -.32 || h > (site.kind === 'pickup' ? .5 : height)) continue;
    if (Math.hypot(offset.x - t * ray.x, offset.z - t * ray.z) < radius) {
      nearest = t;
      hit = site;
    }
  }
  return hit;
}
