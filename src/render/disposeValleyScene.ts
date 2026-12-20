import { BufferGeometry, DirectionalLight, InstancedMesh, Material, Mesh, Points, Scene, SkinnedMesh } from 'three';

/** Geometry and maps from cached GLBs can be shared across visits. Their styled materials
 * and skeleton palettes belong to each instantiated actor. */
export function disposeValleyScene(scene: Scene): void {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  scene.traverse((object) => {
    if (object instanceof DirectionalLight) object.shadow.dispose();
    if (object instanceof SkinnedMesh) object.skeleton.dispose();
    if (object instanceof InstancedMesh) object.dispose();
    if (!(object instanceof Mesh || object instanceof Points)) return;
    const bucket = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of bucket) materials.add(material);
    if (!object.userData.isGroundingShadow && !bucket.some(m => m.userData._styledClone)) {
      geometries.add(object.geometry);
    }
  });
  for (const geom of geometries) geom.dispose();
  for (const material of materials) material.dispose();
  scene.clear();
}
