import { BufferAttribute, InstancedMesh, Mesh, PerspectiveCamera, Vector3, type BufferGeometry, type Object3D } from 'three';

interface Cut { full: number; coarse: number }
const cuts = new WeakMap<BufferGeometry, Cut | null>();

/** Some layered surfaces have coincident vertices with distinct animation
 * channels. Register a topology-aware second range before sculptDetail()
 * so that these surfaces use the same distance, shadow and portrait rules. */
export function setSculptDetail(geometry: BufferGeometry, distant: number[]) {
  const index = geometry.index;
  if (!index || !distant.length || distant.length >= index.count || cuts.has(geometry)) return;
  const count = index.count + distant.length;
  const data = geometry.getAttribute('position').count < 65535 ? new Uint16Array(count) : new Uint32Array(count);
  data.set(index.array);
  data.set(distant,index.count);
  geometry.setIndex(new BufferAttribute(data,1));
  geometry.setDrawRange(0,index.count);
  cuts.set(geometry,{ full:index.count, coarse:distant.length });
}

/** Keep the original rig, UVs, and morph targets. Append a second index range which
 * only references existing vertices, choosing the nearest sample to each cell centre. */
function cluster(geometry: BufferGeometry, pitch: number, portrait: boolean): Cut | null {
  const index = geometry.index;
  if (!index || index.count < 900 || geometry.groups.length || geometry.drawRange.count !== Infinity) return null;
  const points = geometry.getAttribute('position');
  const dye = portrait && geometry.getAttribute('color');
  const normal = portrait && geometry.getAttribute('normal');
  const cells = new Map<number, number>();
  const cost = new Float32Array(points.count);
  const keys = new Float64Array(points.count);
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i) / pitch, y = points.getY(i) / pitch, z = points.getZ(i) / pitch;
    const a = Math.round(x), b = Math.round(y), c = Math.round(z);
    let key = (a * 65536 + b) * 65536 + c;
    if (dye && normal) {
      // A brim and its underside can share a cell. Preserve the first
      // distinction between warm, cool and leaf dyes, plus light trim.
      const r=dye.getX(i), g=dye.getY(i), blue=dye.getZ(i);
      const tone = r>blue && r>g ? 0 : g>blue ? 1 : 2;
      key = key*16 + tone + (r+g+blue>.92 ? 4 : 0) + (normal.getY(i)>0 ? 8 : 0);
    }
    keys[i]=key;
    cost[i] = (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2;
    const last = cells.get(key);
    if (last === undefined || cost[i] < cost[last]) cells.set(key, i);
  }
  const remap = new Uint32Array(points.count);
  for (let i = 0; i < points.count; i++) remap[i] = cells.get(keys[i])!;
  const full = index.count;
  const data = points.count < 65535 ? new Uint16Array(full * 2) : new Uint32Array(full * 2);
  data.set(index.array);
  let end = full;
  for (let i = 0; i < full; i += 3) {
    const a = remap[data[i]], b = remap[data[i + 1]], c = remap[data[i + 2]];
    if (a === b || b === c || a === c) continue;
    data[end++] = a;
    data[end++] = b;
    data[end++] = c;
  }
  if (end === full || end > full * 1.8) return null;
  geometry.setIndex(new BufferAttribute(data.slice(0, end), 1));
  geometry.setDrawRange(0, full);
  return { full, coarse: end - full };
}

const offset = new Vector3(), eye = new Vector3();

/** Shadow texels span 33 mm. Tiny sculpted seams and irises needn't be drawn into them.
 * A hysteresis band avoids flickering as a walking figure passes the detail boundary. */
export function sculptDetail(root: Object3D, pitch: number, distance = Infinity) {
  root.traverse(mesh => {
    if (!(mesh instanceof Mesh) || mesh instanceof InstancedMesh || mesh.userData.isGroundingShadow) return;
    const geo = mesh.geometry;
    if (!cuts.has(geo)) {
      const portrait=!Array.isArray(mesh.material) && mesh.material.userData.finish === 'face';
      cuts.set(geo, cluster(geo, pitch, portrait));
    }
    const cut = cuts.get(geo);
    if (!cut) return;
    let far = false;
    const select = (low: boolean) => geo.setDrawRange(low ? cut.full : 0, low ? cut.coarse : cut.full);
    mesh.onBeforeShadow = () => select(true);
    mesh.onAfterShadow = () => select(far);
    if (Number.isFinite(distance)) {
      mesh.onBeforeRender = (_renderer, _scene, camera) => {
        eye.setFromMatrixPosition(camera.matrixWorld);
        const range = offset.setFromMatrixPosition(mesh.matrixWorld).sub(eye).lengthSq();
        far = camera instanceof PerspectiveCamera && range > (distance + (far ? -1 : 1)) ** 2;
        select(far);
      };
    }
  });
}

/** A keeper seen in the distance may currently have a coarse draw range.
 * Render the close-up with the same buffers, then put the world range back. */
export function usePortraitDetail(root: Object3D) {
  root.traverse(mesh => {
    if (!(mesh instanceof Mesh)) return;
    mesh.castShadow = mesh.receiveShadow = false;
    const geometry = mesh.geometry, cut = cuts.get(geometry);
    if (!cut) return;
    let start = 0, count = 0;
    mesh.onBeforeRender = () => {
      ({ start, count } = geometry.drawRange);
      geometry.setDrawRange(0, cut.full);
    };
    mesh.onAfterRender = () => geometry.setDrawRange(start, count);
  });
}
