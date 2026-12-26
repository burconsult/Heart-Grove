import { MathUtils, type Object3D, type Vector3 } from 'three';

/** The wildlife roots and visitor share the garden's coordinate space.
 * Keep the bearing continuous as a visitor crosses behind an animal. */
export class VisitorLook {
  private visitor?: Readonly<Vector3>;
  angle = 0;

  begin(visitor?: Readonly<Vector3>) {
    this.visitor = visitor;
  }

  update(root: Object3D, dt: number, age: number) {
    if (age > 2.2) this.visitor = undefined;
    if (this.visitor) {
      const dx = this.visitor.x - root.position.x, dz = this.visitor.z - root.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < .18 || distance > 5) this.visitor = undefined;
      else {
        const delta = Math.atan2(dx, dz) - root.rotation.y - this.angle;
        this.angle += Math.atan2(Math.sin(delta), Math.cos(delta));
        return true;
      }
    }
    this.angle = MathUtils.damp(this.angle, 0, 9, dt);
    return false;
  }
}
