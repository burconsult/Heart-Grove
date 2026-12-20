import type { GroveFigureSculpt, Point } from './GroveFigureSculpt';
import { GUIDE_PALETTES, type GroveGuideId } from './GroveGuidePortraits';
import { sewMotif } from './WardrobeMotifs';

type ClothSurface = (u: number, fall: number, seam?: number) => Point;
type Section = [height: number, width: number, depth: number];

/** Cut a garment around successive body measurements. The opening sits at the front. */
function cutCloth(sections: Section[], pleats: number, fold: number, opening = 0,
  hem: (angle: number) => number = () => 0): ClothSurface {
  return (u, fall, seam = 0) => {
    const step = Math.min(sections.length - 2, Math.floor(fall * (sections.length - 1)));
    const t = fall * (sections.length - 1) - step;
    const a = sections[step], b = sections[step + 1];
    const gap = opening * (0.22 + fall * 0.78);
    const angle = gap + u * (Math.PI * 2 - gap * 2);
    const drape = Math.cos(angle * pleats + Math.sin(angle * 2.0) * 0.55 + fall * 0.76);
    const radius = 1 + drape * fold * (0.08 + fall * fall * 0.92) + seam;
    const x = Math.sin(angle), z = Math.cos(angle);
    return [
      x * (a[1] + (b[1] - a[1]) * t) * radius,
      a[0] + (b[0] - a[0]) * t + hem(angle) * fall * fall,
      z * (a[2] + (b[2] - a[2]) * t) * radius,
    ];
  };
}

function strip(body: GroveFigureSculpt, cut: ClothSurface, u0: number, u1: number,
  levels: number[], color: string, seam = 0) {
  const spans = Math.max(2, Math.ceil(Math.abs(u1 - u0) * 48));
  body.fabric(levels.map(fall => Array.from({ length: spans + 1 }, (_, i) =>
    cut(u0 + (u1 - u0) * i / spans, fall, seam))), color);
}

function sewWrap(body: GroveFigureSculpt, cut: ClothSurface, color: string, edging: string, split = false) {
  const levels = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 0.955, 1];
  strip(body, cut, 0, 1, levels, color);
  strip(body, cut, 0, 1, [0.959, 0.982], edging, 0.006);
  if (split) {
    strip(body, cut, 0, 0.009, levels, edging, 0.006);
    strip(body, cut, 0.991, 1, levels, edging, 0.006);
  }
}

/** Apron tape lies flat over the shoulder and crosses its mate at the back waist. */
export function sewApronStraps(body: GroveFigureSculpt, color: string) {
  for (const side of [-1, 1]) {
    const path: Point[] = [
      [.09,1.145,.133], [.092,1.166,.137], [.101,1.195,.141], [.111,1.238,.13], [.111,1.279,.093], [.11,1.305,0],
      [0.108, 1.279, -0.086], [0.087, 1.232, -0.131], [0.043, 1.17, -0.145], [-0.019, 1.078, -0.125], [-0.105, 0.93, -0.102],
    ];
    body.fabric(path.map(([x, y, z]) => [[side * (x - 0.015), y, z + 0.002], [side * (x + 0.015), y, z - 0.002]]), color);
  }
}

export function tailorGuideHem(id: GroveGuideId, body: GroveFigureSculpt) {
  const { cloth, trim, pale } = GUIDE_PALETTES[id];
  if (id === 'ferrin') return; // The channel keeper's bib meets two separate wader legs.
  if (id === 'juniper' || id === 'mira' || id === 'ember') {
    const dancer = id === 'mira';
    const walk = (angle: number) => Math.sin(angle * 3 - 0.6) * (dancer ? 0.043 : 0.018);
    const end: Section = dancer ? [0.305, 0.294, 0.184] : id === 'juniper' ? [.328, .257, .197] : [0.35, 0.221, 0.151];
    const petticoat = cutCloth([[0.932, 0.141, 0.109], [0.68, 0.181, 0.134], end], 15, 0.09, 0, walk);
    sewWrap(body, petticoat, dancer ? '#e2c397' : '#e7cfa3', '#c79f70');
    const apron = id === 'juniper';
    const hem = (angle: number) => walk(angle)
      + (apron ? Math.pow(Math.abs(Math.sin(angle * 3 - 0.6)), 1.7) * 0.094 : 0.035 * Math.cos(angle * 2))
      + (dancer ? Math.sin(angle - 0.4) * 0.074 : 0);
    const skirt = cutCloth([[0.948, 0.151, 0.121], [0.746, 0.201, 0.156],
    dancer ? [0.541, 0.272, 0.196] : [0.59, 0.228, 0.166],
    dancer ? [0.416, 0.374, 0.241] : [0.436, 0.267, 0.185]], dancer ? 9 : 7, dancer ? 0.105 : 0.046, id === 'ember' ? 0.48 : 0.045, hem);
    sewWrap(body, skirt, cloth, dancer ? '#c398b1' : trim, true);
    if (apron || dancer) {
      for (const [left, right] of [[0.026, 0.152], [0.974, 0.848]]) {
        sewMotif(body, 'sprig', (u, v) => skirt(left + (right - left) * u, 0.918 - v * 0.34, 0.022),
          { stem: trim, leaf: apron ? '#e9aa7a' : '#d4a4bd', bloom: pale }, right < left);
      }
    }
    return;
  }
  const elder = id === 'sable', glowkeeper = id === 'lumen';
  const base = cutCloth([[0.955, 0.15, 0.122], [0.831, 0.176, 0.141],
  elder || glowkeeper ? [0.391, 0.226, 0.17] : [0.625, 0.19, 0.151]], 8, 0.037);
  sewWrap(body, base, elder ? '#343b3d' : glowkeeper ? '#383342' : cloth, trim);
  const coat = cutCloth([
    [1.321, 0.079, 0.081], [1.252, 0.203, 0.139], [1.105, 0.224, 0.159],
    [elder || glowkeeper ? 0.813 : 0.93, elder || glowkeeper ? 0.256 : 0.153, elder || glowkeeper ? 0.176 : 0.136],
    [elder ? 0.279 : glowkeeper ? 0.445 : 0.637, elder ? 0.32 : glowkeeper ? 0.29 : 0.223, elder ? 0.203 : 0.168],
  ], elder || glowkeeper ? 7 : 5, 0.065, elder ? 0.69 : glowkeeper ? 0.72 : 0.32,
    angle => 0.023 * Math.cos(angle * 3) - 0.035 * Math.max(0, -Math.cos(angle)));
  sewWrap(body, coat, glowkeeper ? '#66526e' : cloth, glowkeeper ? '#c6a27e' : trim, true);
  if (id === 'tavi') {
    sewMotif(body, 'plume', (u, v) => coat(0.079 + 0.119 * u, 0.894 - 0.235 * v, 0.02),
      { stem: trim, leaf: '#e3bf81', bloom: '#acbb98' });
  }
  if (id === 'sable' || id === 'rowan' || glowkeeper) {
    for (const [left, right] of [[0.012, 0.145], [0.988, 0.855]]) {
      sewMotif(body, glowkeeper ? 'spore' : 'sprig', (u, v) =>
        coat(left + (right - left) * u, 0.927 - v * 0.22, 0.017),
        { stem: trim, leaf: glowkeeper ? '#d7b791' : '#c9a16d', bloom: pale }, right < left);
    }
  }
}
