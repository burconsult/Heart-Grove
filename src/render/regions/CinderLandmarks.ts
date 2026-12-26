import {
  Color, DoubleSide, Group, InstancedMesh, LatheGeometry, MathUtils, Mesh, MeshStandardMaterial,
  Object3D, Vector2,
} from 'three';
import { rambler } from '../ClimbingRose';
import { gardenGeometry } from '../BotanicalGeometry';
import { createCinderPoppy } from '../CinderPlanting';
import { gardenRandom } from '../ValleySky';
import { branch, meadowMesh, type Point } from './CinderScenery';

const tau = Math.PI * 2;
const wood = ['#534233', '#91684d', '#7c5746', '#a97d51', '#685646', '#855f43'];
const cane = ['#a38a5a', '#cfaa6c', '#8c714d', '#dec18a'];
const copper = ['#9f633c', '#d59759', '#e1b46b', '#936643', '#b38350'];

// A continuous winding follows the timber and tucks both ends under the rope.
function lashing(frame: ReturnType<typeof gardenGeometry>, x: number, y: number, z: number,
  radius: number, turns: number, pitch: number) {
  const cord: Point[] = [[x, y, z]];
  for (let j = 0; j <= turns * 14; j++) {
    const a = j * tau / 14;
    cord.push([x + Math.sin(a) * radius, y + j * pitch / 14, z + Math.cos(a) * radius]);
  }
  cord.push([x, y + turns * pitch, z]);
  branch(frame, cord, cord.map(() => pitch * .5), cane, 6);
}

// The chasing lives in the turning's local coordinates, so the inlay
// swings with the metal while the sky reflection glides over the relief.
function chaseBell(material: MeshStandardMaterial, drop:number, enamel:string) {
  material.onBeforeCompile = shader => {
    shader.uniforms.bellDrop = {value:drop};
    shader.uniforms.enamel = {value:new Color(enamel)};
    const vary = 'varying vec3 bellPosition; varying float bellTurn;\n';
    shader.vertexShader = vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      bellPosition=position;
      bellTurn=uv.x;
    `);
    shader.fragmentShader = vary+'uniform float bellDrop; uniform vec3 enamel;\n'+shader.fragmentShader
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float v = (bellDrop+bellPosition.y-.179)/(bellDrop-.71);
        vec2 axis = vec2(fract(bellTurn*8.)-.5, v-.5);
        float aa = max(.014, length(fwidth(vec2(bellTurn*8.,v)))*.55);
        float petals = .223+.078*cos(5.*atan(axis.y,axis.x+.0001)+1.57);
        float rosette = (1.-smoothstep(petals-aa,petals+aa,length(axis))) * (1.-smoothstep(.17,.54,aa));
        float pin = 1.-smoothstep(.063,.089+aa,length(axis));
        float border = 1.-smoothstep(.014,.024+aa,abs(length(axis)-petals));
        float gold = max(pin,border)*(1.-smoothstep(.34,.478,abs(axis.x)));
        float ring = (1.-smoothstep(.008,.028+aa,abs(abs(v-.5)-.386)));
        float face = smoothstep(.0,.09,v)*(1.-smoothstep(.88,.994,v));
        float gilt = max(gold,ring)*(1.-smoothstep(.15,.44,aa))*face;
        diffuseColor.rgb = mix(diffuseColor.rgb,enamel,rosette*face);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1.,.614,.187),gilt*.95);
      `).replace('#include <opaque_fragment>',`
        vec3 eye = normalize(vViewPosition);
        vec3 mirror = reflect(-eye,normal);
        float rim = 1.-saturate(dot(eye,normal));
        float window = pow(max(.0,dot(mirror,normalize(vec3(-.64,.56,.51)))),13.);
        float sun = pow(max(.0,dot(mirror,normalize(vec3(.53,.18,.89)))),36.);
        outgoingLight += diffuseColor.rgb*(.24+.36*rim+window*.86);
        outgoingLight += vec3(1.,.66,.28)*(sun*.87+.29*gilt);
        #include <opaque_fragment>
      `);
  };
}

export function createWindChimes() {
  const group = new Group(), frame = gardenGeometry();
  group.name = 'The wind chimes';
  group.userData.soundSite = 'chimes';
  // The two uprights carry a wind-felled bough. Its shorter forks hold the cords.
  branch(frame, [[-1.51, -0.025, 0.13], [-1.54, 0.57, 0.11], [-1.38, 1.66, 0.02],
  [-1.54, 2.61, 0.08], [-1.27, 3.22, -0.05], [-1.05, 3.45, 0]], [0.24, 0.185, 0.145, 0.13, 0.08, 0.022], wood, 11);
  branch(frame, [[1.48, -0.025, -0.08], [1.43, 0.61, 0], [1.52, 1.50, 0.03],
  [1.31, 2.53, 0.02], [1.41, 3.17, -0.02]], [0.21, 0.17, 0.145, 0.085, 0.025], wood, 11);
  branch(frame, [[-1.85, 2.65, 0.09], [-1.4, 2.78, 0.04], [-0.8, 2.93, -0.05], [-0.2, 3.12, 0.02],
  [0.68, 3.04, 0], [1.35, 2.84, 0], [1.83, 3.03, -0.12], [2.02, 3.17, -0.17]], [0.052, 0.118, 0.142, 0.139, 0.11, 0.096, 0.045, 0.011], wood, 10);
  for (const [x, z, radius] of [[-1.47, .045, .134], [1.35, 0, .105]]) {
    lashing(frame, x, 2.686, z, radius, 5, .047);
    // The guy wraps cross the join and keep the bough from rolling.
    for (const side of [-1, 1]) {
      branch(frame, [[x - .14, 2.72, z], [x - .086, 2.737, z + side * .14],
        [x + .083, 2.89, z + side * .14], [x + .13, 2.93, z]], [.023, .026, .023, .015], cane, 6);
    }
  }
  for (const [x, z] of [[-1.51, .13], [1.48, -.08]]) {
    for (let i = 0; i < 4; i++) {
      const dx = Math.sin(i * 1.7), dz = Math.cos(i * 1.7);
      branch(frame, [[x, .37, z], [x + dx * .2, .105, z + dz * .18], [x + dx * .43, -.018, z + dz * .34]],
        [.104, .09, .024], wood, 7);
    }
  }
  const timber = meadowMesh(frame, 'Tied cedar bough');
  timber.material.userData.finish='bark';
  const rose = rambler(947,'#ff865f');
  // Keep the flowers on the timber, clear of the smallest bell's throw.
  for (const face of [-1,1]) {
    const z = .154*face;
    rose.trail([[-1.37,.14,.13+z],[-1.56,.51,.104+z],[-1.49,1.12,.07+z],
      [-1.31,1.51,.025+z],[-1.43,1.77,.037+z]],face,.89);
    rose.trail([[-1.76,2.69,.094+z*.6],[-1.45,2.82,z*1.44],[-1.25,3.16,z*.65],[-1.04,3.41,z*.38]],face,.91);
    rose.trail([[1.76,3.028,-.095+.54*z],[1.34,2.82,1.12*z],[.94,2.983,z*.74],
      [.64,3.093,z*.97],[.33,3.023,z*.92]],face,1.17);
    rose.trail([[1.379,2.855,z],[1.292,2.38,z+.04],[1.452,1.997,z],[1.433,1.621,z+.015]],face,.89);
  }
  const roseMesh=rose.finish();
  roseMesh.material.userData.finish='petals';
  group.add(timber,roseMesh);

  const bronze = new MeshStandardMaterial({ vertexColors: true, roughness: 0.33, metalness: 0.36, emissive: '#a65a32', emissiveIntensity: 0.07, side: DoubleSide });
  const bells: Group[] = [], clappers: Group[] = [];
  const metals = [bronze, bronze.clone(), bronze.clone()];
  const lengths = [1.22, 1.035, 0.87];
  const heights = [2.92, 3.075, 3.01];
  const ribbonColors = ['#c74239', '#f2a238', '#318879'];
  for (let i = 0; i < 3; i++) {
    const pivot = new Group();
    pivot.position.set((i - 1) * 0.76, heights[i], 0);
    const drop = lengths[i], radius = 0.253 - i * 0.017;
    // The dark inner wall turns back at the rolled lip. Narrow bands of
    // enamel and hammered gold pick out the same three colours as the sails.
    const gilt = '#f4c071', patina = '#78402d', enamel = ribbonColors[i];
    const profile: [number, number, string][] = [
      [0, -.42, patina], [.31, -.46, patina], [.51, -drop + .18, '#68382d'],
      [.78, -drop + .036, '#663627'], [.89, -drop, patina], [.99, -drop, gilt],
      [1, -drop + .031, gilt], [.94, -drop + .049, patina],
      [.81, -drop + .093, '#ce8649'], [.81, -drop + .107, gilt],
      [.73, -drop + .126, enamel], [.68, -drop + .162, enamel],
      [.693, -drop + .182, gilt], [.64, -drop + .193, '#a76540'],
      [.57, -.558, '#bc7644'], [.58, -.533, gilt], [.56, -.508, '#a05d36'],
      [.43, -.434, '#da9a54'], [.205, -.397, '#ad643b'],
      [.235, -.378, gilt], [.225, -.347, gilt], [.135, -.32, patina], [0, -.32, gilt],
    ];
    const geometry = new LatheGeometry(profile.map(([r, y]) => new Vector2(r * radius, y)), 32);
    const vertex = geometry.getAttribute('position');
    const tint = vertex.clone(), pigment = new Color();
    for (let k = 0; k < vertex.count; k++) {
      const row = k % profile.length, slice = Math.floor(k / profile.length);
      const tooling = row === 11 && slice % 4 === 0;
      pigment.set(tooling ? gilt : profile[row][2]).multiplyScalar(.95 + .055 * Math.cos(slice * tau * 10 / 32));
      tint.setXYZ(k, pigment.r, pigment.g, pigment.b);
    }
    geometry.setAttribute('color', tint);
    chaseBell(metals[i],drop,enamel);
    const bell = new Mesh(geometry, metals[i]);
    bell.name = ['Low meadow bell', 'Middle meadow bell', 'High meadow bell'][i];
    bell.castShadow = true;
    pivot.add(bell);
    const rig = gardenGeometry();
    branch(rig, [[0, 0, 0], [0, -.374, 0]], [.016, .018], cane, 7);
    lashing(rig, 0, -.312, 0, .022, 3, .018);
    pivot.add(meadowMesh(rig, 'Knotted hanging cord'));

    // The striker hangs from the crown, free to lag the casting on each beat.
    const clapper = new Group(), sail = gardenGeometry(), stem = .435 - drop;
    clapper.position.y = -.408;
    branch(sail, [[0, 0, 0], [0, stem, 0], [0, stem - .205, 0]], [.017, .022, .012], copper, 7);
    branch(sail, [[0, stem + .062, 0], [0, stem, 0], [0, stem - .05, 0]], [.021, .066, .02], copper, 9);
    branch(sail, [[0, stem - .18, 0], [0, stem - .225, 0], [0, stem - .275, 0]], [.024, .051, .012], copper);
    const tip = stem - .26;
    const a = sail.vertex(0, tip, 0, gilt), b = sail.vertex(-.089, tip - .123, .013, enamel);
    const c = sail.vertex(.092, tip - .12, -.019, enamel), d = sail.vertex(.016, tip - .376, .043, enamel);
    const crease = sail.vertex(.003, tip - .15, .059, i === 2 ? '#a5dfac' : '#ffba69');
    sail.tri(a, b, crease); sail.tri(a, crease, c); sail.tri(b, d, crease); sail.tri(crease, d, c);
    clapper.add(meadowMesh(sail, 'Bell clapper and wind sail'));
    clappers.push(clapper);
    pivot.add(clapper);
    bells.push(pivot);
    group.add(pivot);
  }
  return { group, bells, metals, clappers };
}

/** An open hurdle pen with split hazel rods and an eastern, pivoting gate. */
export function createHurdlePen() {
  const group = new Group(), frame = gardenGeometry();
  const halfX = 1.18, halfZ = 0.86;
  const sticks = ['#9b7d51', '#ba9a63', '#ba9163', '#85694e'];
  for (let i = 0; i < 5; i++) {
    const x = -halfX + halfX * 0.5 * i;
    for (const z of [-halfZ, halfZ]) {
      if (!(i % 2)) lashing(frame, x, .662, z, .056, 3, .033);
      branch(frame, [[x, -0.025, z], [x, 0.96, z], [x + 0.012, 1.09 + (i % 2) * 0.035, z]], [0.045, 0.039, 0.022], wood);
    }
  }
  for (let i = 0; i < 3; i++) {
    const y = 0.20 + i * 0.255;
    for (const z of [-halfZ, halfZ]) {
      const weave: Point[] = [];
      for (let j = 0; j <= 8; j++) weave.push([-halfX + j * halfX / 4, y + 0.015 * Math.sin(j), z + (j % 4 < 2 ? 0.035 : -0.035)]);
      branch(frame, weave, weave.map(() => 0.033), sticks, 6);
    }
    branch(frame, [[-halfX, y, -halfZ], [-halfX + 0.013, y + 0.018, 0], [-halfX, y, halfZ]], [0.034, 0.03, 0.032], sticks, 6);
  }
  // Each brass hinge wraps around the end post so the gate can turn on it.
  for (const y of [.205, .795]) {
    branch(frame, [[halfX, y - .069, -halfZ], [halfX, y + .069, -halfZ]],
      [.061, .061], copper, 12);
  }
  group.add(meadowMesh(frame, 'Split-hazel fox pen'));
  const door = new Group(), hurdle = gardenGeometry();
  door.position.set(halfX, 0.035, -halfZ);
  for (const z of [0.05, 0.84, 1.65]) branch(hurdle, [[0, 0.06, z], [0, 0.87, z]], [0.037, 0.035], wood, 8);
  for (const y of [0.17, 0.47, 0.76]) branch(hurdle, [[0, y, 0], [0.023, y + 0.015, 0.84], [0, y, 1.68]], [0.034, 0.032, 0.027], sticks, 6);
  branch(hurdle, [[0.031, 0.18, 0.03], [0.041, 0.76, 1.62]], [0.031, 0.026], sticks, 7);
  for (const y of [.17, .76]) {
    branch(hurdle, [[0, y, 0], [0, y, .21]], [.068, .034], copper, 9);
  }
  lashing(hurdle, 0, .688, 1.65, .056, 4, .032);
  branch(hurdle, [[.043, .71, 1.54], [.043, .86, 1.54]], [.059, .052], copper, 10);
  door.add(meadowMesh(hurdle, 'Hazel release gate'));
  group.add(door);
  const latch = new Group(), bolt = gardenGeometry();
  latch.position.set(.04, .814, 1.54);
  branch(bolt, [[0, 0, -.14], [0, 0, 0], [0, 0, .266]], [.046, .056, .031], copper, 9);
  branch(bolt, [[0, 0, 0], [.063, 0, 0]], [.047, .039], cane, 9);
  latch.add(meadowMesh(bolt, 'Swing latch'));
  door.add(latch);
  return { group, door, latch };
}

/** Baked clay rings recede into a shaded den. The entrance faces the scent trail. */
export function createFoxDen() {
  const geo = gardenGeometry();
  const arch: number[][] = [];
  const rings = [
    { z: -1.12, w: 0.095, h: 0.014, rim: '#746944' },
    { z: -0.86, w: 0.58, h: 0.41, rim: '#867644' },
    { z: -0.50, w: 0.78, h: 0.63, rim: '#77654d' },
    { z: -0.19, w: 0.95, h: 0.78, rim: '#917446' },
    { z: 0.24, w: 0.95, h: 0.80, rim: '#a28252' },
    { z: 0.51, w: 0.77, h: 0.66, rim: '#ac8b59' },
    { z: 0.55, w: 0.53, h: 0.47, rim: '#75563f' },
    { z: 0.26, w: 0.48, h: 0.43, rim: '#493b34' },
    { z: -0.19, w: 0.37, h: 0.35, rim: '#332d2d' },
  ];
  const cuts = 17;
  rings.forEach(({ z, w, h, rim }, j) => {
    const row: number[] = [];
    for (let i = 0; i <= cuts; i++) {
      const a = i / cuts * Math.PI;
      const ripple = 1 + 0.035 * Math.cos(a * 7 + j * 0.8);
      row.push(geo.vertex(Math.cos(a) * w * ripple, Math.sin(a) * h * ripple - 0.015, z, rim));
    }
    if (j) for (let i = 0; i < cuts; i++) {
      const prev = arch[j - 1];
      geo.tri(prev[i], row[i], prev[i + 1]); geo.tri(prev[i + 1], row[i], row[i + 1]);
    }
    arch.push(row);
  });
  // A shallow earth floor keeps bright meadow grass out of the shaded entrance.
  const floor: number[] = [];
  for (const [w, z, c] of [[.38, -.2, '#2e2926'], [.5, .27, '#483728'], [.53, .55, '#634123'], [.41, .77, '#95713a']] as const) {
    const n = floor.length;
    floor.push(geo.vertex(-w, .012, z, c), geo.vertex(w, .012, z, c));
    if (n) {
      geo.tri(floor[n - 2], floor[n], floor[n + 1]);
      geo.tri(floor[n - 2], floor[n + 1], floor[n - 1]);
    }
  }
  const rear = geo.vertex(0, 0, -0.18, '#2f2926');
  const last = arch[arch.length - 1];
  for (let i = 0; i < cuts; i++) geo.tri(last[i], last[i + 1], rear);
  // Narrow roots and grass grow across the lip and soften the bank into the meadow.
  const soil = ['#705335', '#a78050', '#87643c'];
  const random = gardenRandom(61519);
  for (let i = 0; i < 7; i++) {
    const a = (i + 0.5) / 7 * Math.PI;
    const x = Math.cos(a), y = Math.sin(a);
    branch(geo, [[x * 0.91, y * 0.78, 0.20], [x * 0.88, y * 0.77, 0.34], [x * 0.75, y * 0.65, 0.52],
    [x * 0.62 + 0.03, y * 0.50 - 0.02, 0.57]], [0.019, 0.023, 0.015, 0.006], soil, 5);
  }
  for (let i = 0; i < 105; i++) {
    const z = random() * 1.41 - 1.02, a = random() * Math.PI;
    const section = rings.findIndex(ring => ring.z >= z) - 1;
    const before = rings[section], after = rings[section + 1];
    const f = Math.max(0, Math.min(1, (z - before.z) / (after.z - before.z)));
    const ripple = 1 + .035 * Math.cos(a * 7 + (section + f) * .8);
    const x = Math.cos(a) * (before.w + (after.w - before.w) * f) * ripple * .975;
    const y = Math.sin(a) * (before.h + (after.h - before.h) * f) * ripple - .055;
    for (let j = 0; j < 4; j++) {
      const angle = random() * tau, dx = Math.cos(angle), dz = Math.sin(angle);
      const width = .013 + random() * .022, height = .14 + random() * .115;
      const left = geo.vertex(x - dz * width, y, z + dx * width, '#736c46');
      const right = geo.vertex(x + dz * width, y, z - dx * width, '#787542');
      const mid = geo.vertex(x + dx * 0.032, y + height * 0.64, z + dz * 0.032, '#92995d');
      const tip = geo.vertex(x + dx * 0.095 + 0.022, y + height, z + dz * 0.095, '#bfab68');
      geo.tri(left, mid, right); geo.tri(right, mid, tip);
    }
  }
  // Close the low back of the mound. Only the trail-facing arch opens into the den.
  const back = geo.vertex(0, -.04, rings[0].z, '#706648');
  for (let i = 0; i < cuts; i++) geo.tri(arch[0][i], back, arch[0][i + 1]);
  return meadowMesh(geo, 'Ochre fox den');
}

export function createAshGarden() {
  const group = new Group(), soil = gardenGeometry(), charcoal = gardenGeometry();
  const random = gardenRandom(198);
  for (let strip = 0; strip < 3; strip++) {
    const x = -0.77 + strip * 0.77;
    let last: number[] | null = null;
    for (let j = 0; j <= 20; j++) {
      const z = (j / 20 - .5) * 2.48, round = Math.sin(j / 20 * Math.PI) ** .33;
      const center = x + Math.sin(j / 20 * Math.PI) * .05 + (random() - .5) * .041;
      const span = (.305 + .056 * random()) * round;
      const crest = .085 + .016 * random();
      const row = [
        soil.vertex(center - span, -.012, z, '#5a4339'),
        soil.vertex(center - span * .74, .045 * round, z, '#856649'),
        soil.vertex(center, crest * round, z, random() < .65 ? '#9f7956' : '#876547'),
        soil.vertex(center + span * .72, .038 * round, z, '#765338'),
        soil.vertex(center + span, -.012, z, '#553e32'),
      ];
      if (last) for (let k = 0; k + 1 < row.length; k++) {
        soil.tri(last[k], row[k], last[k + 1]); soil.tri(last[k + 1], row[k], row[k + 1]);
      }
      last = row;
      if (!j || j === 20) continue;
      // Soil clods taper into the ground along both ragged edges of the bed.
      for (const side of [-1, 1]) {
        const px = center + side * span * (.56 + random() * .55);
        const r = .021 + random() ** 1.55 * .047;
        branch(soil, [[px, -.015, z], [px, r * .54, z], [px + .012, r * .97, z]],
          [r, r * .91, r * .45], ['#977350', '#624934', '#836044', '#a87e54'], 6);
      }
      // Charcoal, powdery ash and forked roots settle together as the wave passes.
      const sx = center + (random() - .5) * .12, sz = z + (random() - .5) * .082;
      const coal = ['#594846', '#70605b', '#ad9a83', '#4b4245'];
      const turn = random() * .32 - .16;
      const radius = .027 + .027 * random();
      const reach = span * (.47 + .4 * Math.cos(j * 1.4 + strip));
      branch(charcoal, [[sx - reach, .036, sz - turn], [sx, crest * round + .009, sz],
        [sx + span * .67, .04, sz + turn]], [.021, radius, .012], coal, 7);
      if (j % 4 === 2) {
        const side = j % 8 === 2 ? 1 : -1;
        branch(charcoal, [[sx, crest, sz], [sx + .095 * side, .161, sz + .073],
          [sx + .17 * side, .212, sz + .11]], [.033, .03, .019], coal, 7);
      }
    }
  }
  group.add(meadowMesh(soil, 'Three ash furrows'));
  const ash = meadowMesh(charcoal, 'Charred root channels');
  group.add(ash);
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.87, side: DoubleSide });
  const flowers = createCinderPoppy();
  flowers.morphAttributes.position = [flowers.getAttribute('budPosition')];
  const bloom = new InstancedMesh(flowers, material, 33);
  const morph = new Mesh(flowers, material);
  const dummy = new Object3D(), tint = new Color('#fff5c8');
  const shoots: Array<{x: number; z: number; yaw: number; height: number; delay: number}> = [];
  bloom.name = 'Recovered ash-bed poppies';
  // The wave crosses each run of the furrow before reaching the next one.
  const rowDelay = (x: number, z: number) => (1.13 - z) * 0.48 + (x + 0.95) * 0.71;
  for (let i = 0; i < bloom.count; i++) {
    const x = -.74 + (i % 3) * .77 + (random() - .5) * .24;
    const z = (Math.floor(i / 3) / 10 - 0.5) * 2.05;
    const shoot = {x, z, yaw: random() * tau, height: .68 + random() * .42, delay: rowDelay(x,z)};
    shoots.push(shoot);
    dummy.position.set(x, .04, z);
    dummy.rotation.y = shoot.yaw;
    dummy.scale.setScalar(shoot.height);
    dummy.updateMatrix();
    bloom.setMatrixAt(i, dummy.matrix);
    bloom.setColorAt(i, tint.set(i % 5 ? '#fff5c8' : '#ffccba'));
  }
  // Keep the full patch within the frustum bounds even when the stems are low.
  bloom.computeBoundingSphere();
  const clods = ash.geometry.getAttribute('position');
  const originalHeight = Float32Array.from({length: clods.count}, (_, i) => clods.getY(i));
  const sinkDelay = Float32Array.from({length: clods.count}, (_, i) => rowDelay(clods.getX(i), clods.getZ(i)));
  group.add(bloom);
  let lastAge = Number.NaN;
  function update(age: number) {
    const t = Math.min(age, 6);
    if (lastAge === t) return;
    lastAge = t;
    ash.visible = t < 4.1;
    bloom.visible = t >= 0;
    for (let i = 0; i < clods.count; i++) {
      const settled = MathUtils.smoothstep(t - sinkDelay[i], 0, 1.45);
      clods.setY(i, originalHeight[i] * (1 - settled) - settled * 0.035);
    }
    clods.needsUpdate = true;
    if (!bloom.visible) return;
    shoots.forEach((shoot, i) => {
      const local = t - shoot.delay;
      const growth = MathUtils.smoothstep(local, 0.2, 2.26);
      const opening = MathUtils.smoothstep(local, 1.04, 3.22);
      dummy.position.set(shoot.x, -.046 + .086 * growth, shoot.z);
      dummy.rotation.y = shoot.yaw;
      dummy.scale.set(
        shoot.height * (0.38 + 0.62 * growth), shoot.height * (0.06 + 0.94 * growth),
        shoot.height * (0.38 + 0.62 * growth),
      );
      dummy.updateMatrix();
      bloom.setMatrixAt(i, dummy.matrix);
      morph.morphTargetInfluences![0] = 1 - opening;
      bloom.setMorphAt(i, morph);
    });
    bloom.instanceMatrix.needsUpdate = true;
    bloom.morphTexture!.needsUpdate = true;
  }
  update(-1);
  return {group, update};
}
