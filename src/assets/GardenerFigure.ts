import { Float32BufferAttribute, Group, MathUtils, MeshStandardMaterial, Quaternion, Vector3, type Mesh } from 'three';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import { createGardenerHand, gardenerHandSkin } from './GardenerHands';
import { addFacialExpressions, expressionMaterial } from './FacialExpressions';
import { sculptFace } from './GroveGuidePortraits';
import { characterPaint } from './CharacterPaint';
import { createGardenerHair } from './GardenerHair';
import { sculptDetail } from '../render/SculptDetail';

const fieldCoat = '#275953';
const linen = '#e4ce9d';
const leather = '#835536';
const darkLeather = '#533e33';
const brass = '#dbb674';
const skin = '#dd9969';
const hair = '#493426';

function makeHead(pigment: MeshStandardMaterial) {
  const skull = new GroveFigureSculpt();
  const features = new GroveFigureSculpt();
  const faceParts = sculptFace(
    skull,
    features,
    { skin, blush: '#c47a52', hair, strand: '#775033', iris: '#488876' },
    false,
    true,
    { jaw: .985, cheeks: 1.064, nose: .98, eye: 1.24, brow: .011, slant: .0045, eyeWidth: .039,
      noseProjection: .005, chinProjection: .009, browWeight: 1.28, smile: 1.13, sculptedEars: true,
      lash: 1.13, lipWidth: .043, fullness: 1.05, browArc: 1.04, noseHeight: .0015 },
  );
  const coiffure = createGardenerHair(characterPaint('hair'));
  const face = skull.finish('Gardener portrait', characterPaint('face'));
  face.scale.set(0.962, 0.94, 0.973);
  face.position.set(0, 0.037, 0.009);
  face.rotation.x = -0.114;
  face.add(coiffure.hair);
  const eyes = features.finish('Gardener eyes and mouth', expressionMaterial(faceParts.iris));
  eyes.position.y = 0.204;
  eyes.castShadow = false;
  face.add(eyes);
  const head = new Group();
  head.name = 'Head';
  const neck = new GroveFigureSculpt();
  neck.shell([[-.089,.079,.072],[-.048,.072,.066],[.012,.061,.061],[.044,.063,.062],
    [.071,.068,.067]],'#efab7d');
  const throat = neck.finish('Gardener neck',pigment);
  const pos = throat.geometry.getAttribute('position'), tone = throat.geometry.getAttribute('color');
  for (let i=0; i<pos.count; i++) {
    const shade = .06+.19*MathUtils.smoothstep(pos.getY(i),.006,.056);
    tone.setXYZ(i,tone.getX(i)*(1-shade),tone.getY(i)*(1-1.19*shade),tone.getZ(i)*(1-1.26*shade));
  }
  head.add(throat);
  head.add(face);

  return { head, expression: addFacialExpressions(eyes, faceParts, face.material), updateHair: coiffure.updateHair };
}

/** Two independently hinged skirts on a single draw. A sine and a cosine
 * displacement rotate the hem, welt and pocket together around the belt.
 * Follow the actual thigh, including the reel's footwork and the low bow. */
function rigApron(chest: Mesh, start: number, end: number) {
  const geometry = chest.geometry;
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
  const points = Array.from({length:4}, () => new Float32Array(position.count * 3));
  const normals = points.map(() => new Float32Array(position.count * 3));
  for (let i = start; i < end; i++) {
    const side = position.getX(i) < 0 ? 0 : 2;
    const y = position.getY(i)-.096, z = position.getZ(i)-.121;
    const weight = MathUtils.smoothstep(-y,0,.052);
    const ny = normal.getY(i), nz = normal.getZ(i);
    points[side].set([0,z*weight,-y*weight],i*3);
    points[side+1].set([0,-y*weight,-z*weight],i*3);
    normals[side].set([0,nz*weight,-ny*weight],i*3);
    normals[side+1].set([0,-ny*weight,-nz*weight],i*3);
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = points.map(a => new Float32BufferAttribute(a,3));
  geometry.morphAttributes.normal = normals.map(a => new Float32BufferAttribute(a,3));
  chest.updateMorphTargets();
  geometry.computeBoundingSphere();
  const inverse = new Quaternion(), direction = new Vector3();
  return (limbs: ReadonlyArray<{ side: number; thigh: Mesh }>) => {
    inverse.copy(chest.quaternion).invert();
    for (const { side, thigh } of limbs) {
      direction.set(0,-1,0).applyQuaternion(thigh.quaternion).applyQuaternion(inverse);
      const pitch = Math.atan2(direction.z,-direction.y);
      // The resting pose now carries a small bend in both knees.
      const open = MathUtils.clamp((pitch-.17)*1.02,0,1.19);
      const i = side < 0 ? 0 : 2;
      chest.morphTargetInfluences![i] = Math.sin(open);
      chest.morphTargetInfluences![i+1] = 1-Math.cos(open);
    }
  };
}

function makeChest(pigment: MeshStandardMaterial) {
  const jacket = new GroveFigureSculpt();
  // A dark trouser yoke bridges the two legs under the belt. No rigid
  // jacket hem cuts across the hips when one knee is fully raised.
  jacket.shell([[-.054,.176,.103],[-.015,.19,.12],[.06,.173,.119],[.117,.165,.124]],'#524b54');
  jacket.shell(
    [
      [0.11, 0.164, 0.118],
      [0.22, 0.183, 0.13],
      [0.365, 0.211, 0.145],
      [0.448, 0.197, 0.127],
      [0.496, 0.104, 0.09],
    ],
    fieldCoat,
    [0, 0, 0],
    0.02,
  );
  // The divided canvas apron opens at the knees when walking.
  const start = jacket.vertexCount;
  for (const side of [-1, 1]) {
    const tail: Point[][] = [];
    for (const [height, inner, outer, innerZ, outerZ, lift] of [
      [0.15, 0.018, 0.138, 0.138, 0.089, 0.0],
      [0.082, 0.017, 0.149, 0.138, 0.092, 0.0],
      [0.015, 0.014, 0.165, 0.15, 0.108, 0.003],
      [-0.081, 0.013, 0.174, 0.158, 0.117, 0.01],
      [-0.174, 0.017, 0.181, 0.164, 0.112, 0.021],
    ]) {
      const row: Point[] = [];
      const slack = (0.16 - height) * 0.052;
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        const ripple = slack * Math.sin(Math.PI * u) * Math.sin(9 * u + 9 * height + 0.4 * side);
        row.push([side * (inner + (outer - inner) * u), height + lift * u * u + 0.3 * ripple,
        innerZ + (outerZ - innerZ) * u * u + ripple]);
      }
      tail.push(row);
    }
    jacket.fabric(tail, '#40796b');
    const hem = tail[tail.length - 1];
    jacket.fabric(hem.map(([x,y,z])=>[[x,y+.004,z+.002],[x,y+.01,z+.002]]),'#ceab70');
    // A pair of wheat sprigs is woven into the tails before rigging, so
    // every stitch bends with its own panel.
    for (let i = 1; i < 5; i++) {
      const [x,y,z] = hem[11-2*i];
      const dir = side*(i%2 ? -.011:.011);
      jacket.fabric([
        [[x,y+.019,z+.005],[x+side*.004,y+.019,z+.005]],
        [[x+dir-.006,y+.029,z+.008],[x+dir+.006,y+.032,z+.008]],
        [[x+dir*1.35,y+.045,z+.009],[x+dir*1.35+side*.002,y+.045,z+.009]],
      ],i%2 ? '#d2ae69' : '#8aaf79');
    }
    // A welted seed pocket follows each curved vest tail.
    jacket.fabric([
      [[side * 0.051, 0.065, 0.137], [side * 0.096, 0.070, 0.13], [side * 0.139, 0.083, 0.111]],
      [[side * 0.054, 0.046, 0.143], [side * 0.10, 0.052, 0.138], [side * 0.144, 0.064, 0.114]],
    ], '#64573c');
    jacket.stroke([[side * 0.054, 0.048, 0.145], [side * 0.10, 0.054, 0.139], [side * 0.144, 0.066, 0.115]], 0.0025, '#c5a574');
  }
  const end = jacket.vertexCount;
  jacket.shell(
    [
      [0.099, 0.168, 0.128], [0.105, 0.178, 0.142],
      [0.151, 0.18, 0.147], [0.157, 0.17, 0.137],
    ],
    darkLeather,
  );
  jacket.stroke([[-0.026, 0.111, 0.145], [-0.027, 0.147, 0.149], [0.026, 0.148, 0.149], [0.026, 0.111, 0.145], [-0.026, 0.111, 0.145]], 0.0042, brass);
  jacket.stroke([[-.028,.131,.151],[.001,.132,.155],[.008,.131,.152]],.0027,brass);
  for (const side of [-1,1]) jacket.oval([.046*side,.129,.144],[.004,.004,.003],brass);
  // The shirt collar wraps the base of the neck. Its two front ends part below the chin.
  const shirtCollar: Point[][] = [[], [], [], []];
  for (let i = 0; i <= 48; i++) {
    const a = 0.12 + (Math.PI * 2 - 0.24) * i / 48;
    const x = Math.sin(a), z = Math.cos(a);
    const front = (z + 1) * 0.5, notch = Math.exp(-(((1 - z) / 0.036) ** 2));
    const rim = 0.561 - 0.013 * front - 0.024 * notch + 0.004 * x;
    shirtCollar[0].push([0.102 * x, 0.474 + 0.005 * z, 0.100 * z + 0.003]);
    shirtCollar[1].push([0.091 * x, rim - 0.01, 0.089 * z + 0.005]);
    shirtCollar[2].push([0.090 * x, rim, 0.088 * z + 0.006]);
    shirtCollar[3].push([0.085 * x, rim - 0.003, 0.082 * z + 0.006]);
  }
  jacket.fabric(shirtCollar.slice(0, 3), '#dac396');
  jacket.fabric(shirtCollar.slice(2), '#a98c5f');
  jacket.fabric([shirtCollar[3], shirtCollar[0]], '#ab8757');

  // The waistcoat parts over a cream linen shirt. Broad curved lapels cast a clean neckline shadow.
  const shirt: Point[][] = [];
  for (const [y, width, crown, edge] of [
    [0.145, 0.087, 0.145, 0.124], [0.169, 0.098, 0.15, 0.127],
    [0.227, 0.12, 0.155, 0.12], [0.34, 0.129, 0.158, 0.123],
    [0.413, 0.123, 0.146, 0.112], [0.477, 0.078, 0.108, 0.09],
  ]) {
    const row: Point[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 8 - 1;
      const pleat = 0.007 * (1 - u * u) * Math.cos(13 * u + 4 * y);
      row.push([u * width, y, crown + (edge - crown) * u * u + pleat]);
    }
    shirt.push(row);
  }
  jacket.fabric(shirt, linen);
  for (const side of [-1, 1]) {
    const edge = shirt.map(row => row[side < 0 ? 0 : 16]);
    jacket.fabric(edge.map(([x, y, z]) => [[x, y, z + 0.002], [x + side * 0.016, y - 0.008, z - 0.008]]), '#756648');
    jacket.stroke(edge, 0.0025, '#b49a68');
  }
  jacket.fabric([
    [[-.011,.353,.161],[.011,.353,.163]],
    [[-0.011, 0.308, 0.166], [0.011, 0.308, 0.165]], [[-0.012, 0.233, 0.164], [0.008, 0.232, 0.164]],
    [[-0.014, 0.16, 0.153], [0.009, 0.16, 0.153]],
  ], '#cdb78d');
  for(const [y,z] of [[.321,.166],[.273,.166],[.201,.162]]) {
    jacket.oval([-.001,y,z],[.007,.007,.003],'#a17d52');
    jacket.oval([-.001,y+.001,z+.002],[.0049,.0049,.002],'#e3b465');
  }
  jacket.stroke([[0.003, 0.323, 0.154], [-0.003, 0.388, 0.15], [0.007, 0.457, 0.109]], 0.0028, '#b9a17c');
  jacket.stroke([[-0.087, 0.459, 0.099], [-0.053, 0.43, 0.126], [0.002, 0.407, 0.142], [0.058, 0.435, 0.121], [0.083, 0.454, 0.101]], 0.005, '#c8b58a');
  // The stripe above the waist belt threads through a brass keeper. The
  // front return now passes behind the arm instead of through a raised cuff.
  for (const depth of [-1, 1]) {
    const points: Point[] = [
      [-0.151, 0.473, depth * 0.041], [-0.119, 0.418, depth * 0.127],
      [-0.061, 0.306, depth * 0.164], [0.0, 0.239, depth * 0.168], [0.055, 0.174, depth * 0.152],
      depth > 0 ? [.101,.144,.136] : [.089,.147,-.133],
      depth > 0 ? [.143,.131,.101] : [.105,.131,-.148],
      depth > 0 ? [.169,.12,.067] : [.113,.116,-.154],
      depth > 0 ? [.181,.125,.014] : [.114,.115,-.173],
    ];
    const cut=(t: number)=>points.map(([x,y,z],i):Point=>{
      const roll=depth>0 ? Math.max(0,(i-4)*.25) : 0;
      return [x+.014*t*(1-roll),y+(.01+roll*.007)*t,z+depth*(.002*(1-t*t)-Math.max(i-5,0)*.001*t)];
    });
    const edges=[cut(-1),cut(0),cut(1)];
    jacket.fabric(points.map((_,i)=>edges.map(edge=>edge[i])),leather);
    // Stitch on the actual strap surface. A spline between the ends
    // of these facets bowed up through the crossed wool at the neck.
    for(const side of [-1,1]) {
      const sewn=[cut(side*.72),cut(side*.88)];
      jacket.fabric(points.map((_,i)=>sewn.map(edge=>[
        edge[i][0],edge[i][1],edge[i][2]+depth*.0011,
      ])),'#cc955e');
    }
  }
  jacket.stroke([[-.057,.276,.173],[-.024,.306,.173],[.001,.277,.176],
    [-.032,.248,.175],[-.057,.276,.173]],.0032,'#ecc37a');
  jacket.stroke([[-.043,.262,.176],[-.022,.273,.179],[-.011,.29,.176]],.0023,'#c49b5e');
  jacket.oval([-.03,.275,.18],[.0065,.0065,.0038],'#e3ba78');
  jacket.oval([.181,.124,.012],[.006,.015,.012],brass);
  const chest = jacket.finish('Gardener field coat and sling', pigment);
  return {chest, updateApron:rigApron(chest,start,end)};
}

function makeArm(side: number, pigment: MeshStandardMaterial) {
  const shoulder = new GroveFigureSculpt(),
    forearm = new GroveFigureSculpt();
  const cuff = side * 0.044;
  // The cloth bunches toward the back of the bending elbow. Rolled edges tilt across the sleeve.
  function sleeveSurface(profile: number[][], slope: number) {
    return profile.map(([y, rx, rz, slack]) => Array.from({ length: 29 }, (_, i): Point => {
      const a = Math.PI * 2 * i / 28;
      const pleat = slack * (Math.sin(5 * a + 11 * y) + 0.6 * Math.cos(3 * a - 9 * y));
      const hem = Math.sin(a + side * 0.5) + 0.4 * Math.cos(2 * a);
      return [Math.sin(a) * (rx + pleat), y + slope * hem, Math.cos(a) * (rz + pleat)];
    }));
  }
  // Take in the linen where the sleeve is gathered under the mantle. The
  // armhole turns almost horizontal during the festival's hand hold.
  shoulder.fabric(sleeveSurface([
    [-.244,.016,.015,.001],[-.241,.034,.033,.001],[-.235,.05,.045,.002],
    [-0.229, 0.057, 0.055, 0.002], [-0.206, 0.072, 0.067, 0.005], [-0.177, 0.077, 0.072, 0.006],
    [-0.155, 0.074, 0.071, 0.005], [-0.097, 0.067, 0.064, 0.004], [-0.044, 0.052, 0.05, 0.002],
    [0.001, 0.05, 0.048, 0.002], [0.026, 0.028, 0.032, 0.001], [0.03, 0.008, 0.008, 0],
  ], 0.005), linen);
  const turnback = sleeveSurface([
    [-0.097, 0.045, 0.047, 0], [-0.100, 0.056, 0.052, 0.0007], [-0.093, 0.064, 0.059, 0.001],
    [-0.077, 0.067, 0.061, 0.0013], [-0.066, 0.066, 0.061, 0.002], [-0.061, 0.061, 0.055, 0.002],
    [-0.054, 0.061, 0.055, 0.002], [-0.046, 0.069, 0.063, 0.003], [-0.020, 0.069, 0.064, 0.003],
    [0.024, 0.055, 0.054, 0.003], [.038,.047,.045,.002],
    [.046,.036,.032,.001], [.052,.019,.017,.001],
  ], 0.006);
  // The padded linen fully encloses the elbow hinge in a deep wave.
  // Nest both ends of the roll inside it when the wrist turns inwards.
  forearm.oval([0,.0008,0],[.059,.055,.058],'#dcc7a3');
  forearm.fabric(turnback.slice(0, 2), '#947654');
  forearm.fabric(turnback.slice(1, 6), '#dcc499');
  forearm.fabric(turnback.slice(5, 7), '#b99d76');
  forearm.fabric(turnback.slice(6), linen);
  forearm.limb([side * 0.008, -0.087, 0], [side * 0.008, -0.185, 0.009], 0.042, 0.025, gardenerHandSkin);
  forearm.shell([[-0.182, 0.039, 0.038, 0.007], [-0.155, 0.041, 0.041, 0.005], [-0.12, 0.046, 0.044], [-0.113, 0.047, 0.045]], leather, [side * 0.008, 0, 0]);
  const wrap: Point=[side*.008,0,0];
  forearm.shell([[-.185,.032,.032,.007],[-.181,.041,.041,.007],
    [-.177,.042,.041,.006],[-.173,.04,.04,.006]],'#593b2e',wrap);
  forearm.shell([[-.124,.046,.045,.002],[-.119,.048,.046,.001],[-.114,.049,.047]],'#ba8451',wrap);
  for(const [y,r,z] of [[-.131,.046,.002],[-.17,.041,.006]]) {
    forearm.shell([[y-.0014,r,r,z],[y+.0014,r,r,z]],'#deb069',wrap,0,20);
  }
  const band=Array.from({length:23},(_,i)=>{
    const a=side*(i/22*4.2-1.39);
    const t=i/22;
    const x=side*.008+Math.sin(a)*(.048-.005*t), y=-.131-.033*t, z=.004+Math.cos(a)*(.046-.004*t);
    return [[x,y,z],[x,y-.012,z]] as Point[];
  });
  forearm.fabric(band,'#a87548');
  forearm.oval([side*.053,-.148,.016],[.004,.009,.009],'#f3c878',[0,-side*.27,0]);
  forearm.oval([side*.057,-.147,.018],[.0028,.005,.005],'#a87940',[0,-side*.27,0]);
  const arm = shoulder.finish('Gardener upper arm', pigment);
  arm.geometry.rotateZ(side * 0.18);
  const elbow = forearm.finish('Gardener rolled sleeve', pigment);
  arm.position.set(side * 0.175, 0.425, 0.001);
  elbow.position.set(cuff, -0.221, -0.009);
  const hand = createGardenerHand(side, pigment);
  elbow.add(hand);
  arm.add(elbow);
  return { arm, elbow, hand };
}

/** Sew the sole at its actual contact plane. The recessed leather between
 * the chevrons is visible from the follow camera at the top of a stride.
 * Its heel, toe and floor stay on the three anchors of the ankle rig. */
function cobble(shoe: GroveFigureSculpt) {
  const rim=(r:number,y:number):Point[]=>Array.from({length:29},(_,i)=>{
    const a=Math.PI*i/14;
    return [.064*r*Math.sin(a),y,.034+.112*r*Math.cos(a)];
  });
  shoe.shell([[-.073,.064,.112,.034],[-.063,.065,.115,.034],[-.047,.065,.113,.034]],darkLeather);
  shoe.fabric([rim(1,-.071),rim(1,-.078),rim(.88,-.078),rim(.86,-.073)],'#784933');
  shoe.fabric([rim(1.035,-.056),rim(1.04,-.052)],'#ad794f');
  for(let i=0;i<7;i++) {
    const t=(i-3)/3, z=.034+.077*t;
    const w=.046*Math.sqrt(1-.77*t*t);
    const line=(v:number,y:number):Point[]=>[[-w,y,z-.006+v],[0,y,z+.008+v],[w,y,z-.006+v]];
    shoe.fabric([line(-.006,-.072),line(-.005,-.078),line(.005,-.078),line(.006,-.072)],
      i<2 ? '#926446' : '#80583c');
  }
  // A heel counter and stitched pull tab break up the back silhouette.
  shoe.fabric([[[-.026,-.045,-.068],[0,-.046,-.077],[.026,-.045,-.068]],
    [[-.032,-.021,-.071],[0,-.021,-.081],[.032,-.021,-.071]],
    [[-.023,.011,-.063],[0,.012,-.073],[.023,.011,-.063]]],'#724630');
  shoe.stroke([[-.025,.004,-.066],[0,.006,-.076],[.025,.004,-.066]],.0026,'#b5794a');
}

function makeLeg(side: number, pigment: MeshStandardMaterial) {
  const trousers = new GroveFigureSculpt(),
    lower = new GroveFigureSculpt(),
    shoe = new GroveFigureSculpt();
  trousers.shell(
    [
      [-0.372, 0.062, 0.059], [-0.358, 0.078, 0.069], [-0.341, 0.081, 0.07], [-0.332, 0.069, 0.062],
      [-0.316, 0.084, 0.081], [-0.288, 0.103, 0.093, -0.004], [-0.242, 0.107, 0.104, -0.001],
      [-0.16, 0.097, 0.101], [-0.088, 0.100, 0.103], [0.016, 0.090, 0.105],
    ],
    '#524b54',
    [side * 0.008, 0, 0],
    0.058,
  );
  // A pair of box pleats pulls the broad knee breeches into their narrow cuff.
  for (const sign of [-1, 1]) {
    trousers.fabric([
      [[sign * 0.009, -0.317, 0.081], [sign * 0.027, -0.306, 0.082]],
      [[sign * 0.038, -0.289, 0.094], [sign * 0.062, -0.276, 0.08]],
      [[sign * 0.053, -0.251, 0.095], [sign * 0.074, -0.211, 0.075]],
    ], sign === side ? '#716564' : '#473d43');
  }
  lower.shell(
    [
      [-0.202, 0.049, 0.051], [-0.146, 0.056, 0.058],
      [-0.104, 0.06, 0.062], [-0.061, 0.068, 0.071], [-0.017, 0.069, 0.066], [0.018, 0.06, 0.059],
    ],
    '#b59f75',
  );
  lower.shell(
    [
      [-0.338, 0.05, 0.059],
      [-0.232, 0.065, 0.067, -0.006],
      [-0.167, 0.068, 0.072],
    ],
    leather,
  );
  lower.shell(
    [
      [-0.183, 0.071, 0.073],
      [-0.159, 0.072, 0.075],
      [-0.147, 0.067, 0.069],
    ],
    '#b58760',
  );
  cobble(shoe);
  shoe.shell(
    [
      [-0.049, 0.063, 0.109, 0.035],
      [-0.027, 0.066, 0.108, 0.03],
      [0.002, 0.061, 0.093, 0.019],
      [0.04, 0.049, 0.061],
    ],
    leather,
  );
  // One winding linen tape overlaps itself around the whole calf. Its folded edge stays visible from behind.
  const wraps: Point[][] = [];
  for (let i = 0; i <= 75; i++) {
    const t = i / 75, a = side * (0.7 + 5.4 * Math.PI * t);
    const y = -0.149 + 0.119 * t;
    const radius = 0.064 + 0.009 * Math.sin(t * Math.PI * 0.78);
    wraps.push([
      [radius * Math.sin(a), y - 0.019, radius * Math.cos(a)],
      [(radius + 0.002) * Math.sin(a), y, (radius + 0.002) * Math.cos(a)],
      [(radius + 0.003) * Math.sin(a), y + 0.017, (radius + 0.003) * Math.cos(a)],
    ]);
  }
  lower.fabric(wraps, '#b7a27b');
  lower.stroke(wraps.filter((_, i) => i % 3 === 0).map(row => row[2]), 0.0025, '#877451');
  lower.shell([[-.047,.067,.065],[-.04,.077,.078],[-.022,.076,.077],[-.014,.065,.062]],'#ac9164');
  // Bias straps wrap right around the calf, one against the other.
  for (const [h, width, depth, tilt] of [[-.205,.071,.074,1],[-.272,.064,.071,-1]]) {
    const strap=(a:number,v:number,lift=0):Point=>[
      side*(width+lift+.003*Math.sin(a)*tilt)*Math.sin(a),
      h+v+.017*tilt*Math.sin(a),
      (depth+lift)*Math.cos(a)-.005,
    ];
    lower.fabric([-.009,.009].map(v=>Array.from({length:25},(_,i)=>strap(i*Math.PI/12,v))),'#996240');
    const bolt=strap(1.9,0,.001);
    lower.oval(bolt,[.005,.009,.009],'#dda95e');
    const tab=strap(3.29,0,.001);
    lower.oval(tab,[.005,.005,.003],'#e1b16d');
  }
  lower.fabric([[[-.008,-.292,-.065],[.008,-.292,-.065]],[[-.011,-.283,-.072],[.011,-.283,-.072]],
    [[-.011,-.236,-.076],[.011,-.236,-.076]],[[-.011,-.165,-.074],[.011,-.165,-.074]],
    [[-.011,-.139,-.075],[.011,-.139,-.075]],[[-.01,-.137,-.064],[.01,-.137,-.064]],
    [[-.01,-.159,-.058],[.01,-.159,-.058]]],'#714631');
  lower.oval([0,-.166,-.075],[.006,.006,.004],brass);
  shoe.stroke([[-0.056, -0.031, 0.069], [-0.033, -0.022, 0.082], [0, -0.018, 0.091], [0.037, -0.024, 0.079], [0.056, -0.033, 0.065]], 0.003, '#a8805e');
  // The boot tongue and crossed rawhide laces follow the raised instep.
  shoe.fabric([
    [[-0.023, 0.043, 0.053], [0, 0.046, 0.064], [0.023, 0.043, 0.053]],
    [[-0.029, 0.018, 0.079], [0, 0.021, 0.088], [0.029, 0.018, 0.079]],
    [[-0.033, -0.007, 0.104], [0, -0.007, 0.115], [0.033, -0.007, 0.104]],
  ], '#65412f');
  for (let i = 0; i < 2; i++) {
    const y = 0.031 - 0.018 * i, z = 0.071 + 0.019 * i;
    for (const sign of [-1, 1]) {
      shoe.oval([sign * 0.026, y, z], [0.006, 0.005, 0.004], '#bd995b');
      shoe.stroke([[sign * 0.026, y, z + 0.002], [0, y - 0.006, z + 0.012], [-sign * 0.027, y - 0.013, z + 0.013]], 0.003, '#9d7650');
    }
  }
  const thigh = trousers.finish('Gardener thigh', pigment);
  const knee = lower.finish('Gardener boot shaft', pigment);
  const ankle = shoe.finish('Gardener boot sole', pigment);
  thigh.position.set(side * 0.092, 0.77, 0);
  knee.position.set(0, -0.353, 0);
  ankle.position.set(0, -0.337, 0);
  thigh.add(knee);
  knee.add(ankle);
  return { thigh, knee, ankle };
}

export function createGardenerFigure() {
  const root = new Group();
  root.name = 'Travelling gardener';
  const pigment = characterPaint('figure');
  const {chest, updateApron} = makeChest(characterPaint('cloth'));
  chest.position.y = 0.79;
  const { head, expression, updateHair } = makeHead(pigment);
  head.position.set(0, 0.524, 0.004);
  chest.add(head);
  const limbs = [-1, 1].map((side) => {
    const { arm, elbow, hand } = makeArm(side, pigment);
    const { thigh, knee, ankle } = makeLeg(side, pigment);
    chest.add(arm);
    root.add(thigh);
    return { side, arm, elbow, hand, thigh, knee, ankle };
  });
  root.add(chest);
  // Keep the full silhouette in the follow camera and simplify the shadow pass.
  sculptDetail(root, 0.018);
  function updateAccessories(time: number, pace: number, stride: number) {
    updateHair(time,pace,stride);
    updateApron(limbs);
  }
  return { root, chest, head, expression, limbs, updateAccessories };
}
