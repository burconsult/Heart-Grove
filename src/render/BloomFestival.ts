import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PointLight,
  Points,
  PointsMaterial,
  Vector3,
} from 'three';
import { skyLanterns } from './SkyLanterns';
import { gardenGeometry } from './BotanicalGeometry';
import { GardenPieces } from './GardenPieces';
import { CylinderGeometry, LatheGeometry, TorusGeometry, Vector2 } from 'three';
import type { TraversalCollider } from '../player/TraversalCollisionSystem';
import { festivalColors } from '../content/festivalReel';

const poles = [
  [-4.65, 3.95, 7.7],
  [4.6, 3.86, 7.89],
  [6.47, 4.0, -3.94],
  [-5.85, 3.92, -4.78],
].map(([x, y, z]) => new Vector3(x, y, z));
const tableAt = { x: -2.78, z: 7.55 };
export const festivalFootings: TraversalCollider[] = [
  ...poles.map(({ x, z }) => ({ kind: 'circle' as const, x, z, radius: 0.13 })),
  { kind: 'box', x: tableAt.x, z: tableAt.z, halfX: 1.07, halfZ: 0.35 },
];

function makeTeaTable() {
  const tea = new GardenPieces();
  for (const x of [-0.81, 0.81]) {
    for (const z of [-0.23, 0.23]) tea.block(x, 0.382, z, 0.082, 0.76, 0.09, '#866442');
    tea.block(x, 0.22, 0, 0.075, 0.074, 0.55, '#96754f');
  }
  tea.block(0, 0.23, 0, 1.75, 0.079, 0.06, '#866748');
  for (let i = 0; i < 4; i++)
    tea.block(0, 0.775, (i - 1.5) * 0.181, 2.15, 0.085, 0.177, i % 2 ? '#ba8e5e' : '#a78053');
  // A woven berry-striped runner drops over both long edges.
  tea.block(-0.28, 0.823, 0, 0.65, 0.014, 0.747, '#e0cfaf');
  for (const z of [-0.371, 0.371]) {
    tea.block(-0.28, 0.689, z, 0.65, 0.273, 0.014, '#ddc4a5');
    for (const x of [-0.552, -0.503, -0.057, -0.008])
      tea.block(x, 0.69, z * 1.025, 0.018, 0.267, 0.004, '#ad6661');
  }
  for (const x of [-0.552, -0.503, -0.057, -0.008]) tea.block(x, 0.834, 0, 0.018, 0.006, 0.747, '#ad6661');
  const turned = (x: number, y: number, z: number, outline: number[][], tint: string) => {
    tea.add(
      new LatheGeometry(
        outline.map(([r, h]) => new Vector2(r, h)),
        18,
      ),
      tint,
      [x, y, z],
    );
  };
  // One jam sponge on a footed plate, with cream rosettes and sugared petals.
  turned(
    -0.27,
    0.837,
    -0.018,
    [
      [0.102, 0],
      [0.112, 0.014],
      [0.052, 0.03],
      [0.046, 0.071],
      [0.18, 0.084],
      [0.235, 0.1],
      [0.238, 0.12],
      [0.007, 0.12],
    ],
    '#c2d8d0',
  );
  for (const [y, h, r, color] of [
    [0.983, 0.061, 0.171, '#cf944c'],
    [1.025, 0.021, 0.172, '#914455'],
    [1.052, 0.042, 0.172, '#e5ab63'],
    [1.078, 0.017, 0.178, '#fff1cd'],
  ] as const)
    tea.add(new CylinderGeometry(r, r, h, 24), color, [-0.27, y, -0.018]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399,
      r = i < 6 ? 0.124 : 0.063,
      x = -0.27 + Math.cos(a) * r,
      z = -0.018 + Math.sin(a) * r;
    tea.bead([x, 1.1, z], [0.024, 0.019, 0.022], '#fff2cc');
    tea.bead([x + 0.008, 1.117, z + 0.003], [0.014, 0.014, 0.014], i % 3 ? '#ac4560' : '#cc7d57');
  }
  // Cider cups have a dark inner glaze and a separate loop handle.
  for (const [x, z] of [
    [0.47, 0.16],
    [0.68, 0.081],
    [0.48, -0.114],
  ]) {
    turned(
      x,
      0.817,
      z,
      [
        [0.044, 0],
        [0.054, 0.012],
        [0.067, 0.13],
        [0.058, 0.135],
        [0.049, 0.034],
        [0.001, 0.034],
      ],
      '#a6c8bd',
    );
    tea.add(new CylinderGeometry(0.055, 0.05, 0.003, 16), '#a55e36', [x, 0.929, z]);
    tea.add(new TorusGeometry(0.035, 0.009, 6, 14), '#a6c8bd', [x + 0.067, 0.89, z]);
  }
  turned(
    0.79,
    0.817,
    -0.153,
    [
      [0.062, 0],
      [0.08, 0.016],
      [0.087, 0.2],
      [0.056, 0.246],
      [0.034, 0.253],
      [0.032, 0.325],
      [0.039, 0.333],
      [0.038, 0.348],
      [0.028, 0.349],
    ],
    '#759e8f',
  );
  turned(
    -0.82,
    0.817,
    0.016,
    [
      [0.056, 0],
      [0.091, 0.029],
      [0.083, 0.083],
      [0.054, 0.14],
      [0.061, 0.16],
      [0.044, 0.164],
    ],
    '#cd8b62',
  );
  for (let i = 0; i < 5; i++) {
    const x = -0.82 + 0.082 * Math.sin(i * 2.4),
      y = 1.14 + 0.06 * Math.cos(i * 0.9),
      z = 0.016 + 0.065 * Math.cos(i * 2.4);
    tea.spar([-0.82, 0.95, 0.016], [x, y, z], 0.009, '#698454', 0.005);
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3;
      tea.bead(
        [x + Math.sin(a) * 0.026, y, z + Math.cos(a) * 0.026],
        [0.021, 0.008, 0.026],
        i % 2 ? '#fff2cc' : '#eeb0a3',
        [0, a, 0],
      );
    }
    tea.bead([x, y + 0.009, z], [0.013, 0.012, 0.013], '#d4a451');
  }
  const mesh = tea.model('Grove tea, jam cake and a jar of wildflowers');
  mesh.position.set(tableAt.x, 0, tableAt.z);
  return mesh;
}

/** Handmade paper lanterns alternate with split-tail pennants in the four gardens' colors. */
export function createBloomFestival(clock: { value: number }, dusk: {value:number}) {
  const stand = gardenGeometry(),
    fabric = gardenGeometry(),
    paper = gardenGeometry();
  const group = new Group();
  group.name = 'Four gardens lantern festival';
  const lanternCenters: number[] = [], lanternColours: number[] = [], ribs: number[] = [];
  const straight = (a: Vector3, b: Vector3, ra: number, rb: number, tint: string, sides = 6) => {
    const axis = b.clone().sub(a).normalize();
    const across = axis
      .clone()
      .cross(Math.abs(axis.y) > 0.9 ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0))
      .normalize();
    const normal = axis.clone().cross(across);
    const circle = (p: Vector3, r: number) =>
      Array.from({ length: sides }, (_, i) => {
        const angle = (i * 2 * Math.PI) / sides;
        const v = p
          .clone()
          .addScaledVector(across, r * Math.cos(angle))
          .addScaledVector(normal, r * Math.sin(angle));
        return stand.vertex(v.x, v.y, v.z, tint);
      });
    const lo = circle(a, ra),
      hi = circle(b, rb);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      stand.tri(lo[i], lo[j], hi[j]);
      stand.tri(lo[i], hi[j], hi[i]);
    }
  };
  const pen = (top: Vector3, direction: Vector3, tint: string, index: number) => {
    const sideways = new Vector3(direction.z, 0, -direction.x);
    const length = 0.3 + (index % 3) * 0.042;
    const p = (x: number, drop: number, fold: number, color: string | Color) => {
      const pos = top.clone().addScaledVector(direction, x).addScaledVector(sideways, fold);
      return fabric.vertex(pos.x, pos.y - drop, pos.z, color);
    };
    const ridge = new Color(tint).multiplyScalar(1.23),
      shade = new Color(tint).multiplyScalar(0.79);
    const a = p(-0.113, 0, 0, tint),
      b = p(0.113, 0, 0, tint),
      mid = p(0, 0.107, 0.028, ridge);
    const l = p(-0.115, length, 0.051, tint),
      r = p(0.103, length + 0.015, 0.063, shade),
      slit = p(0.003, length - 0.094, 0.083, ridge);
    fabric.tri(a, mid, b);
    fabric.tri(a, l, mid);
    fabric.tri(mid, l, slit);
    fabric.tri(mid, slit, r);
    fabric.tri(b, mid, r);
    // A small diamond is stitched into each pennant.
    const s1 = p(0, 0.086, 0.04, '#fae5ae'),
      s2 = p(0.037, 0.129, 0.048, '#ffe8b5'),
      s3 = p(0, 0.178, 0.059, '#f4da9a'),
      s4 = p(-0.037, 0.129, 0.048, '#ffe8b5');
    fabric.tri(s1, s2, s3);
    fabric.tri(s1, s3, s4);
  };
  const lantern = (anchor: Vector3, tone: string, ordinal: number) => {
    const y = anchor.y - 0.37,
      radius = 0.157 + (ordinal % 2) * 0.035;
    const center = (at: number) => new Vector3(anchor.x, y + at, anchor.z);
    straight(center(0.165), anchor, 0.008, 0.008, '#826443', 5);
    const colors = [
      new Color(tone).lerp(new Color('#ffce7e'), 0.26),
      new Color(tone).lerp(new Color('#fff0ae'), 0.73),
      new Color('#ffe5a0'),
    ];
    lanternCenters.push(anchor.x, y, anchor.z);
    const light = new Color(tone).lerp(new Color('#ffd496'), 0.75);
    lanternColours.push(light.r, light.g, light.b);
    const shape = [
      [0.18, 0.49],
      [0.145, 0.7],
      [0.06, 0.98],
      [-0.05, 1],
      [-0.14, 0.75],
      [-0.17, 0.52],
    ];
    const tilt = ordinal * 1.8;
    const at = (a: number, dy: number, r: number) =>
      new Vector3(anchor.x + Math.cos(a) * r, y + dy, anchor.z + Math.sin(a) * r);
    const rings = shape.map(([dy, r], k) =>
      Array.from({ length: 12 }, (_, i) => {
        const q = at(tilt + (i * Math.PI) / 6, dy, r * radius);
        ribs.push(Math.cos(i*Math.PI/6), Math.sin(i*Math.PI/6), dy/.18, ordinal);
        return paper.vertex(q.x, q.y, q.z, colors[k === 2 || k === 3 ? 2 : k === 1 || k === 4 ? 1 : 0]);
      }),
    );
    for (let k = 1; k < rings.length; k++)
      for (let i = 0; i < 12; i++) {
        const j = (i + 1) % 12;
        paper.tri(rings[k - 1][i], rings[k][j], rings[k - 1][j]);
        paper.tri(rings[k - 1][i], rings[k][i], rings[k][j]);
        if (i % 2 === 0)
          straight(
            at(tilt + (i * Math.PI) / 6, shape[k - 1][0], shape[k - 1][1] * radius + 0.003),
            at(tilt + (i * Math.PI) / 6, shape[k][0], shape[k][1] * radius + 0.003),
            0.005,
            0.005,
            '#ac774d',
            4,
          );
      }
    for (const dy of [-0.17, 0.177])
      straight(center(dy - 0.014), center(dy + 0.009), radius * 0.56, radius * 0.57, '#97723e', 12);
    straight(center(-0.18), center(-0.271), 0.012, 0.007, '#ac7548');
    straight(center(-0.273), center(-0.367), 0.011, 0.031, tone);
  };
  for (const p of poles) {
    straight(new Vector3(p.x, -0.02, p.z), p, 0.077, 0.046, '#8c6e48', 9);
    straight(new Vector3(p.x, 0.04, p.z), new Vector3(p.x, 0.21, p.z), 0.103, 0.091, '#6c6b56', 9);
    for (const dy of [0.025, 0.075])
      straight(
        p.clone().add(new Vector3(0, -dy - 0.03, 0)),
        p.clone().add(new Vector3(0, -dy, 0)),
        0.059,
        0.059,
        '#cfb383',
      );
    straight(p, p.clone().add(new Vector3(0, 0.12, 0)), 0.069, 0.006, '#d3af72', 8);
  }
  for (let line = 0; line < poles.length; line++) {
    const a = poles[line],
      b = poles[(line + 1) % poles.length];
    const direction = b.clone().sub(a);
    direction.y = 0;
    direction.normalize();
    const catenary = (t: number) => {
      const point = a.clone().lerp(b, t);
      point.y -= Math.sin(Math.PI * t) * 0.57 + 0.052;
      return point;
    };
    for (let segment = 0; segment < 16; segment++)
      straight(catenary(segment / 16), catenary((segment + 1) / 16), 0.012, 0.012, '#92764e', 5);
    for (let i = 1; i < 14; i++) {
      const anchor = catenary(i / 14),
        tone = festivalColors[(i + line) % festivalColors.length];
      if (i % 4 === 2) {
        lantern(anchor, tone, i + line);
        if (i === 6 && (line === 0 || line === 2)) {
          const pool = new PointLight('#ffd097', 17.5, 10.5, 2);
          pool.name = 'Light from the festival lanterns';
          pool.position.copy(anchor).y -= .22;
          group.add(pool);
        }
      }
      else pen(anchor, direction, tone, i + line);
    }
  }
  const timber = new Mesh(
    stand.finish(),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.87, side: DoubleSide }),
  );
  timber.castShadow = timber.receiveShadow = true;
  const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 1, side: DoubleSide });
  // Each lower edge catches a little wind. Vertices at the height of the string stay sewn in place.
  const clothGeo = fabric.finish();
  const position = clothGeo.getAttribute('position');
  const hems = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    let closest = Infinity,
      rest = 0;
    const x = position.getX(i),
      z = position.getZ(i);
    for (let j = 0; j < poles.length; j++) {
      const a = poles[j],
        b = poles[(j + 1) % poles.length];
      const dx = b.x - a.x,
        dz = b.z - a.z,
        t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      const d = Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
      if (d < closest) {
        closest = d;
        rest = a.y + (b.y - a.y) * t - Math.sin(Math.PI * t) * 0.57 - 0.052;
      }
    }
    hems[i] = Math.max(0, rest - position.getY(i));
  }
  clothGeo.setAttribute('hem', new Float32BufferAttribute(hems, 1));
  cloth.onBeforeCompile = (shader) => {
    shader.uniforms.uFestivalTime = clock;
    shader.vertexShader =
      'attribute float hem; uniform float uFestivalTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n transformed.xz+=vec2(.22,.125)*hem*sin(position.z*1.17+position.x*.84+uFestivalTime*1.72);',
      );
  };
  const flags = new Mesh(clothGeo, cloth);
  flags.name = 'Silk pennants of the four gardens';
  const shells = paper.finish();
  shells.setAttribute('ribs',new Float32BufferAttribute(ribs,4));
  const lanterns = new Mesh(shells, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
  // A translucent paper shade lit from within. Fold the angular coordinate
  // into the six wired panels so the cut-paper blossoms sit between ribs.
  lanterns.material.onBeforeCompile = shader => {
    shader.uniforms.wick = clock;
    shader.vertexShader = 'attribute vec4 ribs; varying vec4 paper;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n paper = ribs;');
    shader.fragmentShader = 'uniform float wick; varying vec4 paper;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
        float face = atan(paper.y,paper.x)*.95492966;
        vec2 p = vec2((fract(face)-.5)*2.,paper.z*1.93);
        float radius = length(p);
        float petal = cos(5.*atan(p.x,p.y));
        float ink = 1.-smoothstep(.035,.13,abs(radius-.37-.105*petal));
        float band = 1.-smoothstep(.013,.085,abs(abs(paper.z)-.716));
        float pleat = .5+.5*cos(paper.z*41.);
        float flame = 1. + .04*sin(wick*3.7+paper.w) + .032*sin(wick*2.1);
        float hot = exp(-3.2*paper.z*paper.z);
        vec3 shade = outgoingLight*vec3(1.3,.69,.35)*(.92+.08*pleat);
        shade += vec3(1.96,1.31,.43)*hot*(1.-.28*p.x*p.x);
        // The gold outline and paper grain dissolve at distance.
        float sharp = 1.-smoothstep(.1,.36,fwidth(paper.z));
        outgoingLight = shade*flame*(1.-.48*sharp*max(ink,band));
        outgoingLight += vec3(.73,.68,.31)*(1.-smoothstep(.04,.21,radius))*sharp;
        #include <opaque_fragment>
      `);
  };
  lanterns.name = 'Painted paper lanterns';
  const glowGeometry = new BufferGeometry();
  glowGeometry.setAttribute('position', new Float32BufferAttribute(lanternCenters, 3));
  glowGeometry.setAttribute('color', new Float32BufferAttribute(lanternColours, 3));
  const air = new PointsMaterial({
    size: 2.5, opacity: 0.77, vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false,
  });
  air.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_particle_fragment>', `
      #include <map_particle_fragment>
      float radial = length(gl_PointCoord - vec2(.5)) * 2.;
      float distanceFade = smoothstep(1.,3.7,1./gl_FragCoord.w);
      diffuseColor.a *= distanceFade * (.6*exp(-14.*radial*radial) + .17*pow(max(0.,1.-radial),1.7));
    `);
  };
  const halos = new Points(glowGeometry, air);
  halos.name = 'Paper lantern halos';
  group.add(timber, flags, lanterns, halos, makeTeaTable(), skyLanterns(clock,dusk));
  return group;
}
