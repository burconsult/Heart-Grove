import {
  Box3, InstancedMesh, Mesh, Raycaster, Scene, SkinnedMesh, Vector3,
} from 'three';
import type { Intersection, Object3D } from 'three';

const CELL_SIZE = 6;
const indexes = new WeakMap<Scene, CameraObstacles>();

interface Obstacle { mesh: Mesh; bounds: Box3 }

/** Register static props added after camera setup. */
export function registerLoadedCameraObstacle(root: Object3D): void {
  let parent: Object3D | null = root;
  while (parent && !(parent instanceof Scene)) parent = parent.parent;
  if (parent instanceof Scene) indexes.get(parent)?.add(root);
}

export class CameraObstacles {
  private readonly cells = new Map<string, Obstacle[]>();
  private readonly indexed = new WeakSet<Mesh>();
  private readonly nearby = new Set<Obstacle>();
  private readonly caster = new Raycaster();
  private readonly direction = new Vector3();
  private readonly origin = new Vector3();
  private readonly end = new Vector3();
  private readonly eye = new Vector3();
  private readonly hits: Intersection[] = [];

  constructor(scene: Scene) {
    indexes.set(scene, this);
    this.add(scene);
  }

  add(root: Object3D): void {
    root.updateWorldMatrix(true, true);
    root.traverse((mesh) => {
      if (!(mesh instanceof Mesh) || mesh instanceof SkinnedMesh || mesh instanceof InstancedMesh || this.indexed.has(mesh)) return;
      if (!mesh.visible || mesh.name === 'Painted valley horizon' || mesh.userData.isGroundingShadow) return;
      // Walking keepers have their own framing rules. Indexing their initial
      // pose as static scenery causes phantom collisions long after they move.
      for (let node: Object3D | null = mesh; node; node = node.parent) {
        if (node.userData.cameraPassThrough) return;
      }
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (!materials.some(m => m.visible && !m.userData.treeSightline && (!m.transparent || m.opacity > 0.8))) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const bounds = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
      if (bounds.max.y < 0.8 || bounds.max.y - bounds.min.y < 0.48) return;
      if (bounds.max.x - bounds.min.x > 50 || bounds.max.z - bounds.min.z > 50) return;
      // Portal arches can sway slightly. Pad broad-phase bounds; ray tests use the mesh's live transform.
      bounds.expandByScalar(0.22);
      const obstacle: Obstacle = {mesh, bounds};
      this.indexed.add(mesh);
      for (let x = Math.floor(bounds.min.x / CELL_SIZE); x <= Math.floor(bounds.max.x / CELL_SIZE); x++) {
        for (let z = Math.floor(bounds.min.z / CELL_SIZE); z <= Math.floor(bounds.max.z / CELL_SIZE); z++) {
          const key = x + ',' + z;
          const cell = this.cells.get(key);
          if (cell) cell.push(obstacle); else this.cells.set(key, [obstacle]);
        }
      }
    });
  }

  constrain(player: Vector3, camera: Vector3, subject?: Object3D): void {
    this.nearby.clear();
    for (let x = Math.floor((Math.min(player.x, camera.x) - 0.3) / CELL_SIZE); x <= Math.floor((Math.max(player.x, camera.x) + 0.3) / CELL_SIZE); x++) {
      for (let z = Math.floor((Math.min(player.z, camera.z) - 0.3) / CELL_SIZE); z <= Math.floor((Math.max(player.z, camera.z) + 0.3) / CELL_SIZE); z++) {
        const cell = this.cells.get(x + ',' + z);
        if (cell) for (const obstacle of cell) this.nearby.add(obstacle);
      }
    }
    if (!this.nearby.size) return;

    this.eye.copy(player).y += 0.52;
    const dx = camera.x - player.x, dz = camera.z - player.z;
    const horizontal = Math.hypot(dx, dz) || 1;
    let fraction = 1;
    // The centre of the torso and both shoulders must remain in front of the scenery.
    for (const side of [0, -0.22, 0.22]) {
      const x = dz / horizontal * side, z = -dx / horizontal * side;
      this.origin.set(player.x + x, player.y + (side === 0 ? -0.12 : 0.52), player.z + z);
      this.end.set(camera.x + x * 0.5, camera.y, camera.z + z * 0.5);
      this.direction.subVectors(this.end, this.origin);
      const length = this.direction.length();
      if (length < 0.1) continue;
      this.caster.set(this.origin, this.direction.multiplyScalar(1 / length));
      this.caster.near = 0.01;
      this.caster.far = length * fraction;
      for (const {mesh, bounds} of this.nearby) {
        if (!this.caster.ray.intersectsBox(bounds)) continue;
        let visible = true;
        for (let node: Object3D | null = mesh; node; node = node.parent) {
          if (!node.visible || node === subject) { visible = false; break; }
        }
        if (!visible) continue;
        this.hits.length = 0;
        mesh.raycast(this.caster, this.hits);
        for (const hit of this.hits) {
          const clearance = Math.max(0.15, hit.distance - 0.28);
          fraction = Math.min(fraction, clearance / length);
          this.caster.far = length * fraction;
        }
      }
    }
    if (fraction < 1) camera.lerp(this.eye, 1 - fraction);
  }
}
