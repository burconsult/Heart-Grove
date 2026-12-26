import { rambler } from './ClimbingRose';
import {
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from 'three';
import { GardenPieces as Pieces } from './GardenPieces';
import { cedarGrain, Inlay } from './SunkenCraft';
import { gardenGeometry } from './BotanicalGeometry';
import { beddedStone, limestoneSurface } from './Limestone';
import { gardenRandom } from './ValleySky';
import { lotusCorolla, openingCorolla } from './SunkenBotany';
import { cascadeSpray } from './CascadeSpray';

const tau = Math.PI * 2;

function archBlock(
  pieces: Pieces,
  cx: number,
  cy: number,
  a: number,
  b: number,
  r: number,
  width: number,
  color: string,
) {
  const profile = new Shape();
  profile.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  profile.absarc(cx, cy, r, a, b, false);
  profile.lineTo(cx + Math.cos(b) * (r + width), cy + Math.sin(b) * (r + width));
  profile.absarc(cx, cy, r + width, b, a, true);
  profile.closePath();
  pieces.add(
    new ExtrudeGeometry(profile, {
      depth: 0.72,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 1,
      curveSegments: 3,
    }),
    color,
    [0, 0, -0.36],
  );
}

/** Follow a single sheet of water from the feeder, over the lip on a
 * parabolic arc and out into the pool. Its last few rows spread into foam. */
function waterfall(
  x: number,
  top: number,
  start: number,
  lip: number,
  end: number,
  width: number,
  clock: { value: number },
  restored: { value: number },
) {
  const foot = top > 1 ? .041 : .048;
  // Bake the curve so bounds and culling include the lip, the fall and the pool.
  const ribbon = new PlaneGeometry(width, top - foot, 18, 25);
  const points = ribbon.getAttribute('position'), uv = ribbon.getAttribute('uv');
  for (let i = 0; i < points.count; i++) {
    const t = 1 - uv.getY(i);
    const fall = MathUtils.clamp((t - .16) / .68, 0, 1);
    const foam = Math.max(0, (t - .84) / .16);
    const reach = (lip - start) * Math.min(1, t / .16) + (end - lip) * fall + .21 * foam;
    const taper = top > 1 ? 1 - .21 * fall + .44 * fall * fall : 1 - .17 * fall;
    points.setXYZ(i, points.getX(i) * (taper + .42 * foam), (top - foot) * (1 - fall * fall), reach);
  }
  const mesh = new Mesh(
    ribbon,
    new ShaderMaterial({
      uniforms: { clock, restored, drop: { value: top - foot } },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: `
        uniform float clock, restored, drop;
        varying vec2 sheet;
        void main(){
          float t=1.-uv.y;
          float u=uv.x*2.-1.;
          float fall=clamp((t-.16)/.68,0.,1.);
          float billow=sin(fall*11.-clock*6.+u*6.)*sin(fall*3.14159);
          vec3 p=vec3(position.x*mix(.65,1.,restored),position.y,position.z+.014*billow);
          if(drop>1.) {
            float gust=sin(fall*5.2-clock*2.8+.9*u);
            p.x+=.035*fall*gust+.028*billow;
            p.z+=.063*sin(3.14*fall)*cos(4.*u+gust);
          }
          sheet=vec2(u,t);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform float clock, restored, drop;
        varying vec2 sheet;
        void main(){
          float u=sheet.x, t=sheet.y;
          float height=smoothstep(.2,3.,drop);
          // t is uniform along the trajectory, so highlights accelerate down
          // the parabolic sheet. A shaded seam separates each narrow ribbon.
          float a=t*mix(8.,15.,height)-clock*(7.2+1.8*restored);
          float s=u+.048*sin(a*.54+u*4.1)+.025*cos(a*1.15-u*8.);
          float flow=.5+.34*sin(11.*s+.52*cos(a))+.16*sin(23.*s-a*.38);
          float strand=sin(37.*s+1.9*flow)+.57*sin(17.*s+.35*a);
          float fine=1.-smoothstep(.022,.13,fwidth(s));
          float glint=smoothstep(.72,1.5,strand)*fine;
          float froth=smoothstep(.53,.97,.5+.25*sin(2.3*a+16.*s)+.25*sin(1.3*a-24.*s));
          float edge=.93-.052*sin(a*.73)-.035*cos(a*1.8+u*4.)+.036*strand;
          float wet=(1.-smoothstep(edge-.12,edge,abs(u)))*(1.-smoothstep(.84,.996,t+.035*sin(42.*s+a)));
          float foam=smoothstep(.67,.87,t+.067*sin(28.*s+clock*3.4));
          float crest=1.-smoothstep(.0,.09,abs(t-.186-.028*flow));
          vec3 water=mix(vec3(.022,.16,.236),vec3(.26,.69,.68),flow);
          float white=clamp(.39*crest+.53*glint+foam*(.41+.34*froth)+.26*froth+.22*u*u,0.,1.);
          water=mix(water,vec3(.96,1.,.876),white);
          gl_FragColor=vec4(water,wet*(.46+.23*flow+.28*white)*mix(.73,1.,restored));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  mesh.position.set(x, foot, start);
  mesh.name = 'Overflow and foam';
  mesh.renderOrder = 3;
  mesh.userData.soundSite = 'water';
  mesh.userData.cameraPassThrough = true;
  return mesh;
}

const aqueductX = -16.1,
  aqueductZ = 3.28,
  aqueductYaw = 1.02,
  archSpan = 2.55;
const spill = { across: .65, reach: .732 };
// The waterfall, its splash, the ripples and the gap in the lilies share a point.
export const cascadeFoot = {
  x: aqueductX + spill.across * Math.cos(aqueductYaw) + spill.reach * Math.sin(aqueductYaw),
  z: aqueductZ - spill.across * Math.sin(aqueductYaw) + spill.reach * Math.cos(aqueductYaw),
  yaw: aqueductYaw,
};
export const aqueductPiers = Array.from({ length: 4 }, (_, pier) => {
  const along = (pier - 1.5) * archSpan;
  return { x: aqueductX + along * Math.cos(aqueductYaw), z: aqueductZ - along * Math.sin(aqueductYaw) };
});

// Footprints in garden coordinates; the rock ledges sit beyond the upstream pier.
export const springFootprints = [[5.9, -0.1, 1.79], [6.94, -1.1, 1.48], [6.45, 1.05, 1.23], [7.96, -0.08, 1.6]].map((
  [x, z, radius],
) => ({
  x: aqueductX + x * Math.cos(aqueductYaw) + z * Math.sin(aqueductYaw),
  z: aqueductZ - x * Math.sin(aqueductYaw) + z * Math.cos(aqueductYaw),
  radius,
}));

export function createGardenAqueduct(clock: { value: number }, restored: { value: number }) {
  const group = new Group();
  group.name = 'Limestone aqueduct';
  group.position.set(aqueductX, 0, aqueductZ);
  group.rotation.y = aqueductYaw;
  const masonry = new Pieces(),
    random = gardenRandom(9153);
  const stone = ['#b7ad8b', '#cabd9e', '#b3b09a', '#c9bc9b', '#a6a58c', '#beafa0'];
  const bright = ['#e1d1ad', '#cabb9d', '#d7caaa'];
  const pick = (colors: string[]) => colors[Math.floor(random() * colors.length)];
  const span = archSpan,
    spring = 1.9;
  for (let pier = 0; pier < 4; pier++) {
    const x = (pier - 1.5) * span;
    masonry.block(x, .942, 0, .574, 1.936, .776, '#8d856d');
    for (let course = 0; course < 5; course++) {
      const width = course === 0 ? 0.82 : course === 4 ? 0.86 : 0.63;
      masonry.stone(
        x,
        ((course + 0.5) * spring) / 5,
        0,
        width,
        spring / 5 - 0.018,
        course === 0 ? 0.97 : 0.86,
        pick(stone),
      );
    }
    if (pier === 3) continue;
    const cx = x + span / 2,
      radius = 0.953;
    for (let j = 0; j < 11; j++) {
      archBlock(
        masonry,
        cx,
        spring,
        (j / 11) * Math.PI + 0.008,
        ((j + 1) / 11) * Math.PI - 0.008,
        radius,
        j === 5 ? 0.32 : 0.28,
        pick(bright),
      );
    }
    const fill = new Shape();
    fill.moveTo(cx - span * 0.5, spring);
    fill.lineTo(cx - radius, spring);
    fill.absarc(cx, spring, radius, Math.PI, 0, true);
    fill.lineTo(cx + span * 0.5, spring);
    fill.lineTo(cx + span * 0.5, 3.12);
    fill.lineTo(cx - span * 0.5, 3.12);
    fill.closePath();
    masonry.add(
      new ExtrudeGeometry(fill, { depth: 0.57, bevelEnabled: false, curveSegments: 18 }),
      pick(stone),
      [0, 0, -0.285],
    );
  }
  for (let j = 0; j < 13; j++) {
    const x = (j - 6) * 0.65;
    masonry.stone(x, 3.22, 0, 0.641, 0.21, 0.98, pick(bright));
    if (j !== 7) masonry.stone(x, 3.4, 0.34, 0.642, 0.16, 0.2, pick(stone));
    masonry.stone(x, 3.4, -0.34, 0.642, 0.16, 0.2, pick(stone));
  }
  const blossom = rambler(472, '#d9ccfa');
  for (const sx of [-3.52, -1.0, 2.8]) {
    const fall = .82 + Math.cos(sx) * .28;
    blossom.trail(
      [[sx - .46, 3.44, .47], [sx, 3.4, .47], [sx + .18, 3.15, .51], [sx - .08, 2.93, .43], [sx, 3.22 - fall, .45]],
      1,
      1.1,
    );
    blossom.trail([[sx + .07, 3.3, .48], [sx + .49, 3.18, .5], [sx + .45, 3.04 - fall * .53, .39]], 1, .75);
  }
  group.add(blossom.finish());
  // A hillside spring feeds the headrace at the upstream pier. The side notch is the overflow.
  const cliff = gardenGeometry();
  for (
    const [x, z, rx, rz, h] of [
      [5.85, -0.25, 2.0, 1.8, 3.53],
      [6.9, -1.08, 1.94, 1.46, 3.78],
      [5.58, -1.57, 1.47, 1.28, 2.58],
      [6.33, 1.27, 1.46, 1.14, 2.04],
      [7.78, 0.53, 1.71, 1.48, 2.68],
      [8.59, -1.05, 1.83, 1.17, 1.62],
      [4.98, 1.04, 1.14, 0.93, 0.95],
    ]
  ) {
    beddedStone(cliff, x, z, rx, rz, h, 0.12, pick(stone), random);
  }
  const springHead = limestoneSurface(cliff, 'Travertine spring head');
  springHead.userData.reflectInPond = true;
  group.add(springHead);
  masonry.stone(-4.0, 3.41, 0, 0.22, 0.21, 0.88, '#c9ba99');
  const arcade = masonry.model('Weathered arcades', true);
  arcade.material.userData.finish = 'stone';
  arcade.userData.reflectInPond = true;
  group.add(arcade);
  const headrace = new Mesh(
    new PlaneGeometry(8.67, 0.49),
    new MeshStandardMaterial({
      color: '#6faaa1',
      roughness: 0.29,
      metalness: 0.11,
    }),
  );
  headrace.material.userData.finish = 'spring';
  headrace.rotation.x = -Math.PI / 2;
  headrace.position.set(0.39, 3.347, 0);
  group.add(headrace);
  group.add(waterfall(spill.across, 3.351, .237, .495, spill.reach, .655, clock, restored));
  const spray = cascadeSpray(clock, restored);
  spray.position.set(spill.across, .041, spill.reach);
  group.add(spray);
  return group;
}

export function createSluice() {
  const group = new Group(), masonry = new Pieces(), metal = new Inlay();
  const shutter = new Inlay(), wheel = new Inlay();
  const dark = '#284942', teal = '#3f8275', gilt = '#ecb765', bronze = '#9b5b32';
  group.name = 'Iris Gate';
  for (const side of [-1, 1]) {
    const x = side * 1.069;
    // A solid core behind the mortar joints carries the lintel and capstones.
    masonry.block(x, 1.06, 0, .478, 2.18, .643, '#8a8068');
    for (let i = 0; i < 5; i++) {
      masonry.stone(
        x,
        .186 + i * .414,
        0,
        i === 0 ? .64 : .506,
        .406,
        i === 0 ? .902 : .705,
        i % 2 ? '#b6ac8b' : '#c4b594',
      );
    }
    masonry.stone(x, .423, 0, .602, .098, .811, '#d5c097');
    masonry.stone(x, 2.058, 0, .642, .151, .828, '#dbccaa');
    masonry.stone(x, 2.142, 0, .557, .065, .747, '#9a9075');
    masonry.stone(x, 2.547, 0, .472, .092, .581, '#c8b997');
    metal.block(x, 2.126, .393, .575, .057, .068, teal);
    metal.block(x, .452, .416, .526, .041, .053, teal);
    // The timber leaves slide between two lips in each jamb.
    metal.stone(side * .789, 1.104, .141, .084, 2.119, .271, dark);
    for (const z of [-.002, .273]) {
      metal.block(side * .771, 1.112, z, .118, 2.12, .046, teal);
      metal.block(side * .753, 1.112, z + (z > 0 ? .022 : -.022), .018, 2.082, .022, gilt);
    }
    // Three falls and three standards in dark enamel, repeated on the upriver face.
    for (const face of [1, -1]) {
      const z = face * .354;
      metal.spar([x, .602, z], [x, 1.528, z], .021, teal);
      for (const s of [-1, 1]) {
        metal.stud([x + s * .074, 1.004, z], [.046, .374, .034], s === 1 ? teal : dark, [0, 0, -s * .278]);
        metal.bead([x + s * .096, 1.438, z], [.061, .143, .039], '#776296', [0, 0, -s * .851]);
        metal.stud([x + s * .061, 1.619, z], [.064, .145, .038], '#a895cf', [0, 0, -s * .417]);
      }
      metal.stud([x, 1.675, z], [.069, .168, .047], '#c8b3dc');
      metal.stud([x, 1.432, z + face * .026], [.071, .135, .04], '#594d8a');
      metal.stud([x, 1.497, z + face * .061], [.043, .073, .028], gilt);
      for (const y of [.591, 1.906]) metal.disc([x, y, z], .057, .031, gilt, 6);
    }
    // A stone spring box supplies the outlet from behind the boards.
    masonry.stone(side * .599, .187, -.25, .34, .414, .48, '#a69f83');
    masonry.stone(side * .646, .16, .39, .237, .336, .213, '#9e957a');
  }
  masonry.stone(0, 2.269, 0, 2.638, .205, .655, '#a59c7d');
  masonry.stone(0, 2.435, 0, 2.797, .145, .806, '#dac9a1');
  masonry.stone(0, .151, -.25, 1.025, .324, .576, '#827d68');
  masonry.stone(0, .328, -.50, 1.012, .184, .115, '#ad9c81');
  for (const side of [-1, 1]) masonry.stone(side * .394, .113, -.5, .24, .252, .12, '#897b68');
  metal.block(0, .117, -.544, .62, .239, .041, '#273e39');
  for (let k = -2; k <= 2; k++) metal.block(k * .098, .132, -.583, .024, .276, .047, teal);
  masonry.stone(0, .021, .131, 1.51, .089, .192, '#767965');
  const stone = masonry.model('Carved sluice head', true);
  stone.material.userData.finish = 'stone';

  // The axle bears on a fixed bracket in front of the moving boards.
  metal.stone(0, 2.295, .348, 1.762, .136, .099, dark);
  metal.stone(0, 2.098, .364, .241, .572, .115, teal);
  metal.disc([0, 1.824, .425], .161, .108, dark);
  metal.disc([0, 1.824, .482], .102, .101, bronze);
  for (const side of [-1, 1]) {
    metal.spar([0, 1.842, .374], [side * .436, 2.303, .373], .039, dark, .05);
    for (let k = 0; k < 4; k++) {
      const x = side * (.253 + .166 * k);
      metal.stud([x, 2.293, .409], [.037, .072, .021], gilt, [0, 0, -side * .94]);
    }
  }

  shutter.block(0, .586, 0, 1.473, 1.122, .108, '#623922');
  for (let j = 0; j < 6; j++) {
    shutter.stone(0, .108 + j * .19, 0, 1.489, .187, .147, j % 2 ? '#9d593a' : '#b57442');
  }
  for (const face of [-1, 1]) {
    for (const side of [-1, 1]) {
      const z = face * .091;
      shutter.block(side * .558, .582, z, .088, 1.124, .049, dark);
      for (let i = 0; i < 5; i++) {
        shutter.stud([side * .558, .11 + i * .236, face * .121], [.029, .029, .016], gilt);
      }
      shutter.spar([0, .167, z], [side * .466, .57, z], .028, teal);
      shutter.spar([0, .973, z], [side * .466, .57, z], .028, teal);
      shutter.disc([side * .463, .573, z], .048, .066, gilt, 6);
      shutter.stud([side * .113, .542, z], [.068, .164, .035], '#789f73', [0, 0, -side * .715]);
      if (side > 0) shutter.bead([0, .631, z], [.074, .172, .046], gilt);
    }
  }
  const door = shutter.model('Lifting sluice boards');
  cedarGrain(door.material);
  door.position.set(0, .04, .138);

  wheel.add(new TorusGeometry(.4, .052, 8, 40), bronze);
  wheel.add(new TorusGeometry(.402, .023, 7, 40), gilt, [0, 0, .041]);
  for (let j = 0; j < 6; j++) {
    const a = tau * j / 6, c = Math.cos(a), s = Math.sin(a);
    wheel.spar([.061 * c, .061 * s, 0], [.401 * c, .401 * s, 0], .043, teal, .028);
    wheel.stud([.274 * c, .274 * s, .026], [.103, .033, .036], gilt, [0, 0, a]);
    wheel.stud([.4 * c, .4 * s, .067], [.034, .034, .02], bronze);
  }
  wheel.disc([0, 0, .018], .139, .116, bronze);
  wheel.disc([0, 0, .083], .108, .064, gilt, 8);
  wheel.stud([0, 0, .121], [.074, .074, .044], teal);
  wheel.spar([.4, 0, .053], [.4, 0, .232], .035, bronze);
  wheel.bead([.4, 0, .194], [.064, .064, .108], gilt);
  const valve = wheel.model('Iris valve');
  valve.material.emissive.setRGB(.051, .023, .006);
  valve.position.set(0, 1.824, .528);

  const source = new Mesh(
    new PlaneGeometry(.886, .459),
    new MeshStandardMaterial({
      color: '#4e9f9b',
      roughness: .31,
      metalness: .11,
    }),
  );
  source.name = 'Spring box';
  source.material.userData.finish = 'spring';
  source.rotation.x = -Math.PI / 2;
  source.position.set(0, .356, -.213);
  const stream = waterfall(0, .358, .008, .258, .467, .878, { value: 0 }, { value: 1 });
  stream.visible = false;
  const fittings = metal.model('Iris bronze and enamel');
  fittings.material.emissive.setRGB(.019, .021, .013);
  group.add(stone, fittings, door, valve, source, stream);
  return {
    group,
    restore(waterLevel: number, clock = 0) {
      const raised = MathUtils.smoothstep(waterLevel, .018, .247);
      door.position.y = .04 + .927 * raised;
      valve.rotation.z = MathUtils.smoothstep(waterLevel, 0, .215) * 3.42;
      // Only as much water can pass as the opening allows.
      stream.visible = waterLevel > .043;
      stream.scale.y = MathUtils.clamp((door.position.y + .011 - .048) / .31, .001, 1);
      stream.material.uniforms.clock.value = clock;
    },
  };
}

/** A carved, glazed lip with alternating lotus petals around the bowl. */
function nurseryBowl() {
  const stone = new Pieces(), trim = new Inlay();
  const profile = [
    [0, -.014],
    [.804, -.014],
    [.92, .052],
    [.937, .119],
    [.899, .165],
    [.746, .202],
    [.728, .256],
    [.772, .305],
    [.981, .473],
    [1.051, .502],
    [1.065, .559],
    [1.047, .61],
    [1.012, .642],
    [.94, .649],
    [.914, .625],
    [.889, .499],
    [0, .485],
  ];
  stone.add(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 52), '#dbc6a1');
  const basin = stone.model('Lotus propagation font', true);
  basin.material.userData.finish = 'stone';
  for (
    const [r, y, t, tint] of [
      [.924, .12, .023, '#917447'],
      [.748, .24, .036, '#286764'],
      [.752, .273, .017, '#e8b76a'],
      [1.049, .535, .027, '#347a72'],
      [1.059, .555, .012, '#f4c978'],
      [.974, .642, .016, '#d3a557'],
    ] as const
  ) trim.add(new TorusGeometry(r, t, 5, 48), tint, [0, y, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 20; i++) {
    const a = tau * i / 20, dx = Math.sin(a), dz = Math.cos(a);
    const p = (r: number, h: number): [number, number, number] => [dx * r, h, dz * r];
    trim.add(
      new SphereGeometry(1, 7, 4).scale(.093, .175, .041).rotateX(.892),
      i % 2 ? '#368077' : '#699e84',
      p(.891, .392),
      [0, a, 0],
    );
    trim.add(
      new SphereGeometry(1, 6, 4).scale(.032, .123, .024).rotateX(.892),
      i % 2 ? '#bbd193' : '#ecbf75',
      p(.921, .393),
      [0, a, 0],
    );
    trim.stud(p(1.058, .537), [.04, .042, .024], '#f5c77a', [0, a, 0]);
    if (i % 2 === 0) trim.stud(p(.978, .648), [.049, .018, .039], '#28796d', [0, a, 0]);
  }
  return [basin, trim.model('Lotus enamel and gilt lip')];
}

/** Shallow, notched pads, with veins following the changing surface of the leaf. */
function nurseryPads() {
  const pads = gardenGeometry(), buds = new Inlay();
  for (let i = 0; i < 7; i++) {
    const a = i * tau / 7 + .29;
    const radius = i % 2 ? .661 : .58, size = i % 2 ? .203 : .227;
    const x = radius * Math.sin(a), z = radius * Math.cos(a);
    const heart = pads.vertex(x, .599, z, '#377566');
    let edge = 0, vein = 0;
    for (let k = 0; k <= 30; k++) {
      const b = .154 + k * (tau - .308) / 30, dir = a + .631 + b;
      const dx = Math.sin(dir), dz = Math.cos(dir);
      const r = size * (1 + .044 * Math.sin(5 * b));
      const next = pads.vertex(x + dx * r * .62, .612, z + dz * r * .62, k % 3 ? '#538968' : '#aec676');
      const rim = pads.vertex(x + dx * r, .617 + .012 * Math.sin(3 * b + i), z + dz * r, k % 3 ? '#8fb473' : '#c9d989');
      if (k) {
        pads.tri(heart, vein, next);
        pads.tri(vein, edge, next);
        pads.tri(next, edge, rim);
      }
      edge = rim;
      vein = next;
    }
    if (i % 2 === 0) continue;
    const bx = x * 1.033, bz = z * 1.033;
    buds.spar([x, .56, z], [bx, .661, bz], .018, '#46785b');
    for (let j = 0; j < 5; j++) {
      const b = a + j * tau / 5;
      buds.stud(
        [bx + .033 * Math.sin(b), .707, bz + .033 * Math.cos(b)],
        [.036, .095, .033],
        j % 2 ? '#ed97ad' : '#ffd0c0',
        [.071, 0, -.076],
      );
      buds.stud([bx + .041 * Math.sin(b), .657, bz + .041 * Math.cos(b)], [.032, .051, .022], '#61975f');
    }
    buds.stud([bx, .741, bz], [.038, .083, .035], '#ce6a88');
  }
  buds.spar([0, .5, 0], [0, .689, 0], .051, '#72a151');
  buds.bead([0, .646, 0], [.146, .041, .143], '#5a915f');
  const leaves = new Mesh(
    pads.finish(),
    new MeshStandardMaterial({
      vertexColors: true,
      side: DoubleSide,
      roughness: .75,
    }),
  );
  leaves.name = 'Floating nursery pads';
  leaves.receiveShadow = true;
  return [leaves, buds.model('Nursery buds')];
}

export function createLotusFont() {
  const group = new Group(), center = new Inlay();
  group.name = 'Lotus Font';
  const water = new Mesh(
    new CylinderGeometry(.915, .89, .036, 56),
    new MeshStandardMaterial({
      color: '#4fafa9',
      roughness: .24,
      metalness: .18,
    }),
  );
  water.name = 'Water in the lotus font';
  water.material.userData.finish = 'spring';
  water.position.y = .582;
  const bloom = new Mesh(
    openingCorolla(lotusCorolla),
    new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: .74 }),
  );
  bloom.name = 'Opening lotus';
  bloom.castShadow = bloom.receiveShadow = true;
  bloom.position.y = .653;
  // Root the corona at the centre of the same flower that opens outwards.
  center.add(new CylinderGeometry(.078, .033, .117, 12), '#e49a3e', [0, .114, 0]);
  for (let i = 0; i < 18; i++) {
    const a = tau * i / 18;
    const x = .126 * Math.sin(a), z = .126 * Math.cos(a), y = .188 + .017 * Math.cos(a * 5);
    center.spar([x * .32, .063, z * .32], [x, y, z], .006, '#f3ad4f');
    center.stud([x, y, z], [.012, .021, .012], '#ffce54');
  }
  const stamens = center.model('Saffron stamens');
  stamens.position.copy(bloom.position);
  group.add(...nurseryBowl(), water, ...nurseryPads(), bloom, stamens);
  function plant(waterLevel: number) {
    const open = MathUtils.smoothstep(waterLevel, .026, .34);
    bloom.morphTargetInfluences![0] = open;
    bloom.scale.setScalar(1.22 + .887 * open);
    stamens.scale.setScalar(.13 + .87 * open);
  }
  plant(0);
  return { group, plant };
}

export { createPollinatorHall } from './SunkenHive';
