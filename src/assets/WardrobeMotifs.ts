import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three';
import type { GroveFigureSculpt, Point } from './GroveFigureSculpt';
import lotus from './wardrobe/lotus.svg?raw';
import plume from './wardrobe/plume.svg?raw';
import spore from './wardrobe/spore.svg?raw';
import sprig from './wardrobe/sprig.svg?raw';

type Thread = 'stem' | 'leaf' | 'bloom';
type Surface = (u: number, v: number) => Point;

// Each pattern is a 100 × 100 SVG of filled polygons. Keep the stitches in cloth
// coordinates so the same drawing can wrap a skirt, a lapel, or a leather flap.
function cutPattern(svg: string) {
  return Array.from(svg.matchAll(/<polygon\b[^>]*>/g), ([tag]) => {
    const thread = tag.match(/\bclass="(stem|leaf|bloom)"/)?.[1] as Thread | undefined;
    const color = tag.match(/\bfill="(#[\da-f]{6})"/i)?.[1];
    const points = tag.match(/\bpoints="([^"]+)"/)?.[1];
    if (!thread || !color || !points) throw new Error('Invalid wardrobe SVG polygon.');
    const numbers = points.trim().split(/[\s,]+/).map(Number);
    const contour: Vector2[] = [];
    for (let i = 0; i < numbers.length; i += 2) {
      contour.push(new Vector2(numbers[i] / 100, 1 - numbers[i + 1] / 100));
    }
    const faces = ShapeUtils.triangulateShape(contour, []);
    // Split long facets so the print follows the surface through the middle of each leaf.
    const vertices: Vector2[] = [];
    for (const [i, j, k] of faces) {
      const a = contour[i], b = contour[j], c = contour[k];
      const ab = a.clone().lerp(b, .5), bc = b.clone().lerp(c, .5), ca = c.clone().lerp(a, .5);
      vertices.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    return { thread, color, vertices };
  });
}

const patterns = {
  sprig: cutPattern(sprig), lotus: cutPattern(lotus),
  spore: cutPattern(spore), plume: cutPattern(plume),
};

/** Map left to right and bottom to top as seen from outside the garment. */
export function sewMotif(
  sculpt: GroveFigureSculpt, motif: keyof typeof patterns, surface: Surface,
  threads: Partial<Record<Thread, string>> = {}, mirrored = false,
) {
  for (const { thread, color, vertices } of patterns[motif]) {
    const geometry = new BufferGeometry();
    const positions = vertices.flatMap(p => surface(p.x, p.y));
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    if (mirrored) {
      const indices: number[] = [];
      for (let i = 0; i < vertices.length; i += 3) indices.push(i, i + 2, i + 1);
      geometry.setIndex(indices);
    }
    geometry.computeVertexNormals();
    sculpt.append(geometry, threads[thread] ?? color);
  }
}
