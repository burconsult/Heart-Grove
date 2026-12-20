import { BufferGeometry, Color, Float32BufferAttribute, type ColorRepresentation } from 'three';

export function gardenGeometry() {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const color = new Color();
  let folded: number[] | undefined;
  return {
    get vertexCount() { return positions.length / 3; },
    // Close just this corolla around its own receptacle. Stems and neighboring heads stay attached.
    foldFlower(firstVertex: number, x: number, y: number, z: number) {
      folded ??= [];
      for (let i = folded.length; i < positions.length; i++) folded[i] = positions[i];
      for (let i = firstVertex * 3; i < positions.length; i += 3) {
        const dx = positions[i] - x, dy = positions[i + 1] - y, dz = positions[i + 2] - z;
        folded[i] = x + dx * 0.24;
        folded[i + 1] = y + dy * 0.56 + Math.hypot(dx, dz) * 0.79;
        folded[i + 2] = z + dz * 0.24;
      }
    },
    vertex(x: number, y: number, z: number, tint: ColorRepresentation) {
      positions.push(x, y, z);
      color.set(tint);
      colors.push(color.r, color.g, color.b);
      return positions.length / 3 - 1;
    },
    tri(a: number, b: number, c: number) { indices.push(a, b, c); },
    finish() {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
      if (folded) {
        for (let i = folded.length; i < positions.length; i++) folded[i] = positions[i];
        geometry.setAttribute('budPosition', new Float32BufferAttribute(folded, 3));
      }
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}
