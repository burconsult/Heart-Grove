import { Vector3, type Object3D } from 'three';
import { waltzStep, type WaltzStep } from '../content/waltzSteps';

/** Mark out a small dance floor on the path. Apply the steps only for
 * drawing, so moving away or opening the guide never changes a saved
 * position, moves the quest marker or leaves a collider behind. */
export class FestivalWaltz {
  readonly centre: Vector3;
  readonly visitor: Vector3;
  private readonly basket?: Object3D;
  private readonly resting = new Vector3();
  private readonly standing = new Vector3();
  private readonly singer?: { actor: Object3D; standing: Vector3; yaw: number };
  private visitorYaw = 0;
  private partnerYaw = 0;

  constructor(private readonly gardener: Object3D, private readonly juniper: Object3D, readonly reduced = false,
    ferrin?: Object3D) {
    const start = waltzStep(0, 'juniper');
    this.centre = juniper.position.clone().sub(new Vector3(start.x, 0, start.z));
    this.visitor = this.centre.clone().lerp(juniper.position, -1);
    this.visitor.y = gardener.position.y;
    if (ferrin) this.singer = { actor: ferrin, standing: new Vector3(), yaw: 0 };
    // Set the basket down just outside the garland. Its geometry and
    // materials belong to Juniper and are shared with the original.
    this.basket = juniper.getObjectByName('juniper-left-tool')?.clone(false);
    if (this.basket) {
      this.basket.position.copy(juniper.position).add(new Vector3(-.78, .277, -.18));
      this.basket.rotation.set(0, .34, 0);
      juniper.parent?.add(this.basket);
    }
  }

  private place(actor: Object3D, step: WaltzStep) {
    actor.position.x = this.centre.x + step.x;
    actor.position.z = this.centre.z + step.z;
    actor.rotation.y = step.angle;
  }

  pose(age: number) {
    this.resting.copy(this.gardener.position);
    this.standing.copy(this.juniper.position);
    this.visitorYaw = this.gardener.rotation.y;
    this.partnerYaw = this.juniper.rotation.y;
    // Ferrin gives the pair some room after the duet. Keep him clear of
    // Juniper's silhouette when the camera comes round to their profiles.
    if (this.singer) {
      const { actor, standing } = this.singer;
      standing.copy(actor.position);
      this.singer.yaw = actor.rotation.y;
      actor.position.set(this.standing.x - .92, standing.y, this.standing.z - 1.91);
      actor.rotation.y = Math.atan2(this.centre.x - actor.position.x, this.centre.z - actor.position.z);
    }
    this.place(this.gardener, waltzStep(age, 'gardener', this.reduced));
    this.place(this.juniper, waltzStep(age, 'juniper', this.reduced));
  }

  restore() {
    this.gardener.position.copy(this.resting);
    this.juniper.position.copy(this.standing);
    this.gardener.rotation.y = this.visitorYaw;
    this.juniper.rotation.y = this.partnerYaw;
    if (this.singer) {
      const { actor, standing, yaw } = this.singer;
      actor.position.copy(standing);
      actor.rotation.y = yaw;
    }
  }

  dispose() {
    this.basket?.removeFromParent();
  }
}
