import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, Shape, ShapeGeometry, SRGBColorSpace, TextureLoader, Vector2, type Texture } from 'three';
import { moonSilk } from './MoonSilk';
import sheet from './art/luna-wings.svg?raw';

const plateWidth = 540;
const plateHeight = 1080;
let wingTexture: Texture | undefined;

/** Only the two named outline paths supply geometry. The remaining SVG layers paint its surface. */
function wingOutline(id: string): Shape {
  const tag = sheet.match(/<path\b[^>]*>/g)?.find(path => path.includes(`id="${id}"`));
  const data = tag?.match(/\bd="([^"]+)"/)?.[1];
  if (!data) throw new Error(`Missing luna moth outline: ${id}`);
  const tokens = data.match(/[A-Za-z]|-?(?:\d*\.)?\d+/g) ?? [];
  const shape = new Shape();
  let i = 0;
  const point = () => Number(tokens[i++]);
  // The authored outlines use absolute SVG moves, quadratic and cubic Béziers.
  while (i < tokens.length) {
    const command = tokens[i++];
    switch (command) {
      case 'M': shape.moveTo(point(), point()); break;
      case 'Q': shape.quadraticCurveTo(point(), point(), point(), point()); break;
      case 'C': shape.bezierCurveTo(point(), point(), point(), point(), point(), point()); break;
      case 'Z': shape.closePath(); break;
      default: throw new Error(`Unsupported command ${command} in luna moth outline ${id}`);
    }
  }
  return shape;
}

const lobes = [
  { outline: wingOutline('forewing'), hingeY: 380, depth: 0, name: 'forewing' },
  { outline: wingOutline('hindwing'), hingeY: 560, depth: -0.012, name: 'hindwing' },
];

// Triangulating just the boundary leaves a single rigid facet across much of a bowed wing.
// Split only long spanwise edges, sharing their midpoints between neighboring triangles.
function curvedLobe(outline: Shape, hingeY: number, depth: number, side: number): BufferGeometry {
  const flat = new ShapeGeometry(outline, 6);
  const positions = flat.getAttribute('position');
  const points = Array.from({ length: positions.count }, (_, i) => new Vector2(positions.getX(i), positions.getY(i)));
  const mids = new Map<string, number>();
  const triangles: number[] = [];
  function split(a: number, b: number, c: number): void {
    const ab = Math.abs(points[a].x - points[b].x);
    const bc = Math.abs(points[b].x - points[c].x);
    const ca = Math.abs(points[c].x - points[a].x);
    if (Math.max(ab, bc, ca) <= 80) {
      if (side > 0) triangles.push(a, c, b);
      else triangles.push(a, b, c);
      return;
    }
    if (bc >= ab && bc >= ca) [a, b, c] = [b, c, a];
    else if (ca >= ab) [a, b, c] = [c, a, b];
    const key = Math.min(a, b) + '/' + Math.max(a, b);
    let mid = mids.get(key);
    if (mid === undefined) {
      mid = points.length;
      points.push(points[a].clone().lerp(points[b], 0.5));
      mids.set(key, mid);
    }
    split(a, mid, c);
    split(mid, b, c);
  }
  const indices = flat.getIndex()!;
  for (let triangle = 0; triangle < indices.count; triangle += 3) {
    split(indices.getX(triangle), indices.getX(triangle + 1), indices.getX(triangle + 2));
  }
  flat.dispose();
  const xyz: number[] = [], uv: number[] = [], normals: number[] = [];
  for (const point of points) {
    const span = point.x * 0.001;
    xyz.push(side * span, (hingeY - point.y) * 0.001, span * span * 0.44 + depth);
    uv.push(point.x / plateWidth, 1 - point.y / plateHeight);
    const slope = side * span * 0.88;
    const length = Math.hypot(slope, 1);
    normals.push(-slope / length, 0, 1 / length);
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(triangles);
  geometry.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  return geometry;
}

export function createLunaWings() {
  if (!wingTexture && typeof document !== 'undefined') {
    // One immutable print serves every moth in every garden.
    wingTexture = new TextureLoader().load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sheet));
    wingTexture.colorSpace = SRGBColorSpace;
    wingTexture.anisotropy = 4;
  }
  const silk = new MeshStandardMaterial({
    color: wingTexture ? '#ffffff' : '#b8d99e',
    map: wingTexture ?? null,
    side: DoubleSide,
    roughness: 0.68,
    emissive: '#a4d2a7',
    emissiveIntensity: 0.1,
  });
  silk.onBeforeCompile = moonSilk;
  return [-1, 1].map(side => lobes.map(({ outline, hingeY, depth, name }) => {
    const wing = new Mesh(curvedLobe(outline, hingeY, depth, side), silk);
    wing.receiveShadow = true;
    wing.name = `${side < 0 ? 'Left' : 'Right'} luna ${name}`;
    return wing;
  }));
}
