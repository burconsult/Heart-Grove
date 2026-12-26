import {
  BufferGeometry, CatmullRomCurve3, Color, Euler, Float32BufferAttribute, MathUtils, Matrix4,
  Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, TubeGeometry, Vector3,
} from 'three';

export type Point = [number, number, number];
/** Height, half-width, half-depth, and an optional forward offset. */
export type Ring = [number, number, number, number?];

const UP = new Vector3(0, 1, 0);

/** Bake the colored surfaces of a rigid body part into one draw call. */
export class GroveFigureSculpt {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  get vertexCount(): number { return this.positions.length / 3; }
  get indexCount(): number { return this.indices.length; }

  append(geometry: BufferGeometry, color: string, matrix?: Matrix4): void {
    if (matrix) geometry.applyMatrix4(matrix);
    const p = geometry.getAttribute('position');
    const n = geometry.getAttribute('normal');
    const pigment = new Color(color);
    const vertexTint = geometry.getAttribute('color');
    const offset = this.positions.length / 3;
    for (let i = 0; i < p.count; i++) {
      this.positions.push(p.getX(i), p.getY(i), p.getZ(i));
      this.normals.push(n.getX(i), n.getY(i), n.getZ(i));
      const shade = 0.86 + (n.getY(i) + 1) * 0.07;
      this.colors.push(
        pigment.r * shade * (vertexTint ? vertexTint.getX(i) : 1),
        pigment.g * shade * (vertexTint ? vertexTint.getY(i) : 1),
        pigment.b * shade * (vertexTint ? vertexTint.getZ(i) : 1),
      );
    }
    const indices = geometry.getIndex();
    for (let i = 0; i < (indices?.count ?? p.count); i++) {
      this.indices.push(offset + (indices ? indices.getX(i) : i));
    }
    geometry.dispose();
  }

  oval(position: Point, radii: Point, color: string, tilt: Point = [0, 0, 0]): void {
    const matrix = new Matrix4().compose(
      new Vector3(...position), new Quaternion().setFromEuler(new Euler(...tilt)), new Vector3(...radii),
    );
    const small = Math.max(...radii) < 0.06;
    this.append(new SphereGeometry(1, small ? 8 : 14, small ? 5 : 9), color, matrix);
  }

  shell(rings: Ring[], color: string, position: Point = [0, 0, 0], folds = 0, segments = 24): void {
    this.append(loft(rings, segments, folds), color, new Matrix4().makeTranslation(...position));
  }

  /** Front cloth panel following a curved body. Rows ascend from its hem. */
  panel(rows: [number, number, number, number, number?][], color: string, offset: Point = [0, 0, 0]): void {
    const positions: number[] = [], indices: number[] = [];
    const columns = 9;
    for (const [row, [height, width, center, edge, rise = 0]] of rows.entries()) {
      for (let col = 0; col < columns; col++) {
        const side = col * 2 / (columns - 1) - 1;
        const curve = side * side;
        positions.push(offset[0] + side * width, offset[1] + height + curve * rise,
          offset[2] + center + curve * (edge - center));
        if (row > 0 && col > 0) {
          const here = row * columns + col;
          indices.push(here - columns - 1, here - columns, here, here - columns - 1, here, here - 1);
        }
      }
    }
    this.append(surface(positions, indices), color);
  }

  /** Sew a two-sided cloth sheet through equally spaced rows. */
  fabric(rows: Point[][], color: string): void {
    const columns = rows[0].length;
    const positions = rows.flatMap(row => row.flat());
    const indices: number[] = [];
    const back = positions.length / 3;
    for (let y = 1; y < rows.length; y++) {
      for (let x = 1; x < columns; x++) {
        const d = y * columns + x, a = d - columns - 1, b = a + 1, c = d - 1;
        indices.push(a, b, c, b, d, c, a + back, c + back, b + back, b + back, c + back, d + back);
      }
    }
    const cloth = surface([...positions, ...positions], indices);
    // A tapered strip can end in a point shared by the entire last row.
    // Its unused corner belongs only to a zero-area triangle. The distance
    // mesh may later choose that corner for the visible tip, so borrow the
    // normal from its twin on the same side before the indices are reduced.
    const normals = cloth.getAttribute('normal') as Float32BufferAttribute;
    const valid = (i: number) => normals.getX(i) || normals.getY(i) || normals.getZ(i);
    for (let i = 0; i < back; i++) {
      if (valid(i)) continue;
      const first = i - i % columns;
      let twin = first;
      while (twin < first + columns && !valid(twin)) twin++;
      if (twin >= first + columns) continue;
      normals.copyAt(i, normals, twin);
      normals.copyAt(i + back, normals, twin + back);
    }
    this.append(cloth, color);
  }

  stroke(points: Point[], radius: number, color: string): void {
    const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
    this.append(new TubeGeometry(path, Math.max(3, points.length * 2), radius, 5, false), color);
  }

  limb(start: Point, end: Point, widthA: number, widthB: number, color: string, depth = 0.91): void {
    const a = new Vector3(...start), b = new Vector3(...end);
    const length = a.distanceTo(b);
    const geometry = loft([
      [0, widthA * 0.78, widthA * depth * 0.78], [length * 0.07, widthA, widthA * depth],
      [length * 0.87, widthB, widthB * depth], [length, widthB * 0.85, widthB * depth * 0.85],
    ], 14, 0);
    const rotation = new Quaternion().setFromUnitVectors(UP, b.sub(a).normalize());
    this.append(geometry, color, new Matrix4().compose(a, rotation, new Vector3(1, 1, 1)));
  }

  /** A continuous hairline sweeping from the brow past the ears down to the nape. */
  hairCap(color: string, length: number, part: number, fit = 1): void {
    const positions: number[] = [], indices: number[] = [];
    const layers = 13, segments = 48;
    for (let layer = 0; layer <= layers; layer++) {
      for (let i = 0; i < segments; i++) {
        const angle = i * Math.PI * 2 / segments;
        const front = (Math.cos(angle) + 1) / 2;
        const sweep = 0.11 * Math.sin(angle + part) + 0.06 * Math.cos(angle * 4 + part);
        // Sweep the hairline over the ears and tuck the last row into
        // the head. The rim of sculptEar reaches y=.203 at either side.
        const line = 1.19 + (1 - front) * length + sweep;
        const temple = MathUtils.smoothstep(Math.abs(Math.cos(angle)-.012),.058,.342);
        const hem = MathUtils.lerp(Math.min(1.531,line),line,temple);
        const polar = 0.005 + Math.min(1, layer / (layers - 1)) * hem;
        const tuck = layer === layers ? 0.72 : layer === layers - 1 ? 0.958 : 1;
        const relief = (1 + 0.022 * Math.cos(angle * 13 + polar * 2.8)) * tuck * fit;
        positions.push(Math.sin(angle) * Math.sin(polar) * 0.180 * relief,
          0.214 + Math.cos(polar) * 0.216 * tuck * fit, -0.001 + Math.cos(angle) * Math.sin(polar) * 0.185 * relief);
        if (layer < layers) {
          const j = layer * segments + i, k = layer * segments + (i + 1) % segments;
          indices.push(j, j + segments, k, k, j + segments, k + segments);
        }
      }
    }
    this.append(surface(positions, indices), color);
  }

  finish(name: string, material: MeshStandardMaterial): Mesh {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

function surface(positions: number[], indices: number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function loft(rings: Ring[], segments: number, folds: number): BufferGeometry {
  const positions: number[] = [], indices: number[] = [];
  for (const [row, [y, width, depth, z = 0]] of rings.entries()) {
    for (let i = 0; i < segments; i++) {
      const angle = i * Math.PI * 2 / segments;
      const drape = 1 + folds * Math.cos(angle * 8);
      positions.push(Math.sin(angle) * width * drape, y, Math.cos(angle) * depth * drape + z);
      if (row < rings.length - 1) {
        const j = row * segments + i, k = row * segments + (i + 1) % segments;
        indices.push(j, k, j + segments, k, k + segments, j + segments);
      }
    }
  }
  // Close the garment hems and soles; these narrow faces are visible from below.
  for (let i = 1; i < segments - 1; i++) {
    const last = (rings.length - 1) * segments;
    indices.push(0, i + 1, i, last, last + i, last + i + 1);
  }
  return surface(positions, indices);
}
