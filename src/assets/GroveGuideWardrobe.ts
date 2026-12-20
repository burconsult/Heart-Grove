import { sculptDigit } from './GardenerHands';
import { coversKnees } from './GuideCloth';
import { GroveFigureSculpt, type Point, type Ring } from './GroveFigureSculpt';
import { bloom, GUIDE_PALETTES, type GroveGuideId } from './GroveGuidePortraits';

import { sewApronStraps, tailorGuideHem } from './GuideTailoring';
import { isPocketGuide } from './PocketGuideHeadwear';
import { sculptPocketClothes, sculptPocketEquipment } from './PocketGuideWardrobe';

export function sculptWardrobe(id: GroveGuideId, feet: GroveFigureSculpt, body: GroveFigureSculpt): void {
  const palette = GUIDE_PALETTES[id];
  const wearsSkirt = id === 'juniper' || id === 'mira' || id === 'ember' || id === 'lumen';
  for (const side of [-1, 1]) {
    const legX = side * 0.086;
    const bootOrigin: Point = [legX, 0, side * 0.014];
    const wader = id === 'ferrin';
    const tallBoot = wader ? 0.343 : id === 'rowan' || id === 'tavi' ? 0.30 : 0.242;
    const trouserColor = wader ? palette.cloth : wearsSkirt ? '#6a5649' : '#67614e';
    // End the leg inside its garment. A tapered knee under a full-length
    // skirt cannot pull the hip through the waist during an inspection walk.
    const upper: Ring[] = coversKnees(id) ? [
      [.396,.054,.054], [.464,.043,.041], [.548,.025,.024],
    ] : [
      [.406, wader ? .085 : .074, .077, .004], [.485, .071, .066, .016],
      [.561, wader ? .091 : .078, .082, .01],
      [.658, wader ? .082 : .059, wader ? .074 : .061],
      [.738, wader ? .063 : .042, .05],
      [.808, .035, .039],
    ];
    feet.shell(id === 'juniper' ? [
      [.128,.044,.047], [.231,.052,.054], [.265,.054,.052],
      [.342,.046,.045], [.412,.037,.036], [.47,.022,.024],
    ] : [
      [0.128, 0.044, 0.047], [tallBoot - 0.011, 0.052, 0.054], [tallBoot + 0.024, 0.071, 0.066],
      ...upper,
    ], trouserColor, bootOrigin, 0.048, 20);
    if (!wearsSkirt) {
      feet.shell([[tallBoot, 0.067, 0.067], [tallBoot + 0.014, 0.077, 0.072], [tallBoot + 0.054, 0.073, 0.069]],
        wader ? '#a19a7b' : '#938166', bootOrigin, 0.045, 20);
    }
    feet.shell([
      [0.032, 0.059, 0.111, 0.031],
      [0.048, 0.065, 0.117, 0.03],
      [0.08, 0.064, 0.115, 0.031],
      [0.11, 0.057, 0.099, 0.022],
      [0.15, 0.052, 0.068],
      [0.23, 0.057, 0.061],
      [0.255, 0.057, 0.062],
    ], '#694e3f', bootOrigin);
    feet.shell([
      [0.038, 0.064, 0.115, 0.032],
      [0.05, 0.067, 0.12, 0.03],
      [0.059, 0.066, 0.118, 0.03],
    ], '#473d36', bootOrigin);
    if (tallBoot > 0.25) {
      feet.shell([[0.225, 0.057, 0.063], [0.269, 0.060, 0.064], [tallBoot, 0.061, 0.065]], '#705340', bootOrigin);
      feet.shell([[tallBoot - 0.032, 0.062, 0.066], [tallBoot - 0.018, 0.063, 0.067]], '#a07d54', bootOrigin);
    }
    feet.shell([[0.226, 0.059, 0.064], [0.246, 0.06, 0.065]], palette.trim, bootOrigin);
  }

  tailorGuideHem(id, body);
  const underCoat = id === 'rowan' || id === 'sable' || id === 'ember' || id === 'lumen' || id === 'tavi';
  const shirt: Ring[] = [
    [0.885, 0.15, 0.112],
    [0.93, 0.15, 0.114],
    [1.054, 0.148, 0.115],
    [1.173, 0.185, 0.135, 0.003],
    [1.237, 0.199, 0.127],
    [1.286, 0.146, 0.096],
    [1.303, 0.099, 0.084],
  ];
  body.shell(underCoat ? shirt.map(([y, w, d, z]): Ring => [y, w * 0.91, d * 0.90, z]) : shirt,
    id === 'mira' ? palette.pale : palette.secondary);
  body.limb([0, 1.253, 0], [0, 1.432, 0.004], 0.069, 0.071, palette.skin);

  if (isPocketGuide(id)) {
    sculptPocketClothes[id](body);
  } else if (id === 'juniper') {
    body.panel([
      [0.908, 0.105, 0.139, 0.097], [1.036, 0.095, 0.139, 0.101], [1.166, 0.109, 0.158, 0.111],
    ], palette.cloth);

    sewApronStraps(body, palette.cloth);
    body.panel([[0.682, 0.036, 0.166, 0.16, 0.012], [0.699, 0.05, 0.16, 0.151],
    [0.774, 0.046, 0.148, 0.145]], '#975b43', [0.082, 0, 0]);
    bloom(body, [0.085, 0.771, 0.155], 0.021, '#f3cf8e');
  } else if (id === 'rowan' || id === 'sable') {
    if (id === 'rowan') {
      body.shell([[1.25, 0.124, 0.106], [1.292, 0.114, 0.097], [1.326, 0.089, 0.083]], '#617450');
      for (const y of [1.075, 1.174]) {
        const depth = y > 1.1 ? 0.161 : 0.148;
        body.stroke([[-0.047, y, depth], [0, y - 0.002, depth + 0.004], [0.047, y, depth]], 0.0047, palette.trim);
        body.oval([0.047, y, depth], [0.009, 0.01, 0.006], palette.trim);
      }
      // The shoulder strap crosses the scarf and finishes at the compass satchel.
      body.stroke([
        [-.136,1.25,.123], [-.116,1.211,.143], [-.074,1.149,.164],
        [.026,1.039,.163], [.124,.928,.122], [.148,.892,.095],
      ], 0.015, '#785741');
      body.oval([-.133,1.246,.127],[.024,.024,.011],palette.trim,[0,-.68,0]);
      body.oval([-.138,1.246,.133],[.014,.014,.007],palette.cloth,[0,-.68,0]);
      body.oval([0.157, 0.848, 0.087], [0.084, 0.088, 0.044], '#81583d', [0, 0.36, -0.1]);
      body.oval([0.159, 0.868, 0.121], [0.077, 0.046, 0.017], '#ad8050', [0, 0.36, -0.1]);
      body.oval([0.151, 0.857, 0.143], [0.025, 0.026, 0.009], palette.pale, [0, 0.36, 0]);
      body.stroke([[0.139, 0.848, 0.152], [0.16, 0.871, 0.149]], 0.004, palette.cloth);
    } else {
      body.shell([[1.253, 0.128, 0.107], [1.302, 0.112, 0.095], [1.331, 0.083, 0.078]], '#3b4a4c');
      body.stroke([[-0.108, 1.24, 0.127], [-0.059, 1.222, 0.146], [0, 1.211, 0.155], [0.059, 1.222, 0.146], [0.108, 1.24, 0.127]], 0.007, palette.trim);
      for (const side of [-1, 1]) {
        body.oval([side * 0.109, 1.242, 0.129], [0.015, 0.017, 0.007], palette.trim);
      }
      for (let button = 0; button < 3; button++) {
        const center: Point = [0, 1.175 - button * 0.06, 0.153 - button * 0.012];
        body.oval(center, [0.013, 0.012, 0.008], palette.trim);
      }
    }
  } else {
    sewApronStraps(body, '#887195');
    body.panel([
      [0.923, 0.086, 0.137, 0.109],
      [1.013, 0.11, 0.135, 0.084],
      [1.116, 0.137, 0.15, 0.071],
      [1.217, 0.133, 0.15, 0.093, 0.012],
    ], '#807094');
    for (const side of [-1, 1]) {
      body.stroke([
        [side * 0.08, 0.94, 0.118],
        [side * 0.106, 1.036, 0.11],
        [side * 0.12, 1.12, 0.107],
        [side * 0.121, 1.205, 0.113],
      ], 0.006, palette.trim);
    }
    body.stroke([
      [-0.081, 1.217, 0.139],
      [-0.034, 1.131, 0.159],
      [0.08, 1.035, 0.12],
      [0.111, 0.916, 0.095],
    ], 0.012, '#c1939e');

    body.stroke([
      [0.113, 0.896, 0.09],
      [0.114, 0.748, 0.147],
      [0.085, 0.578, 0.173],
      [0.108, 0.459, 0.175],
    ], 0.014, '#c1939e');
  }
  if (id !== 'ferrin') {
    const belted = id === 'rowan' || id === 'tavi';
    const width = belted ? .185 : .158;
    const depth = belted ? .153 : .148;
    body.shell([
      [.905,width,depth], [.925,width+.002,depth+.002], [.945,width,depth],
    ], id === 'mira' ? '#9f8198' : '#7b5845');
    if (belted || id === 'juniper') {
      const z = depth+.002;
      body.oval([0,.925,z], [.026,.022,.005], palette.trim);
      body.oval([0,.925,z+.004], [.016,.013,.004], '#624737');
    }
  }
}

export function sculptArm(
  id: GroveGuideId, side: number, upper: GroveFigureSculpt, forearm: GroveFigureSculpt,
): void {
  const palette = GUIDE_PALETTES[id];
  const elbow: Point = [side * 0.056, -0.198, -0.006];
  const wrist: Point = [side * 0.072, -0.353, 0.098];
  const cuff = id === 'juniper' ? palette.pale : palette.secondary;
  // Sleeves have a gathered shoulder, a hanging belly, and a turned cuff at the elbow.
  const puffed = id === 'juniper' || id === 'mira' || id === 'ferrin';
  const sleeve = (rings: Ring[], dye: string, pleat: number) => {
    const tilt = side * 0.265;
    upper.fabric(rings.map(([height, width, depth]) => Array.from({ length: 25 }, (_, i): Point => {
      const a = i * Math.PI / 12, gather = 1 + pleat * Math.cos(a * 6 + height * 4);
      const x = Math.sin(a) * width * gather;
      return [x * Math.cos(tilt) - height * Math.sin(tilt), x * Math.sin(tilt) + height * Math.cos(tilt), Math.cos(a) * depth * gather];
    })), dye);
  };
  sleeve([[-0.214, 0.055, 0.054], [-0.194, 0.062, 0.059], [-0.153, puffed ? 0.082 : 0.069, 0.071],
  [-0.093, puffed ? 0.087 : 0.074, 0.083], [-0.032, 0.084, 0.077], [0.011, 0.06, 0.059],
  [0.027, 0.034, 0.034], [0.032, 0.001, 0.001]],
    palette.secondary, puffed ? 0.075 : 0.038);
  sleeve([[-0.201, 0.063, 0.062], [-0.188, 0.070, 0.069], [-0.162, 0.072, 0.068]],
    puffed ? palette.pale : cuff, 0.034);
  forearm.oval(elbow, [0.058, 0.056, 0.053], cuff);
  forearm.limb(elbow, wrist, 0.059, 0.041, cuff);
  forearm.limb([side * 0.068, -0.319, 0.074], wrist, 0.048, 0.043, palette.pale);
  forearm.limb([side * 0.069, -0.33, 0.083], [side * 0.07, -0.336, 0.087], 0.048, 0.046, palette.trim);
}

/** The stave passes between the fingertips and thumb. A hanging basket
 * instead pulls down through all four fingers, with the thumb on top. */
export function sculptGrip(id: GroveGuideId, side: number, forearm: GroveFigureSculpt) {
  const { skin } = GUIDE_PALETTES[id];
  const staff = side < 0 && (id === 'sable' || id === 'ferrin');
  if (staff) {
    forearm.oval([side*.091,-.388,.103],[.029,.044,.018],skin,[-.24,0,side*.17]);
    for (let i=0; i<4; i++) {
      const y = -.368-i*.017;
      const r = .0097 - .0005*i;
      sculptDigit(forearm, [
        [[side*.099,y,.101],r,r], [[side*.106,y,.124],r,r],
        [[side*.097,y-.002,.143],r,r], [[side*.081,y-.004,.151],r,r],
        [[side*.067,y-.008,.147],r*.9,r*.9], [[side*.058,y-.011,.138],r*.65,r*.65],
        [[side*.056,y-.012,.133],.001,.001],
      ],skin,[0,1,0]);
    }
    sculptDigit(forearm, [
      [[side*.072,-.362,.101],.014,.015],[[side*.058,-.378,.106],.015,.014],
      [[side*.051,-.395,.117],.013,.012],[[side*.052,-.404,.131],.011,.01],
      [[side*.055,-.407,.138],.003,.002],
    ],skin);
    return;
  }
  forearm.oval([side*.073,-.376,.105],[.037,.035,.022],skin,[-.38,0,side*.04]);
  for (let i=0; i<4; i++) {
    const x = side*(.048+i*.016);
    const y = -.409 - Math.sin(i*Math.PI/3)*.005;
    const d = .0097 - .00042*i;
    sculptDigit(forearm,[
      [[x,-.378,.099],d,d],[[x,-.396,.106],d,d],
      [[x,y,.122],d,d],[[x,y+.003,.134],d*.94,d],
      [[x,y+.013,.144],d*.88,d*.82],[[x,y+.021,.143],d*.65,d*.62],
      [[x,y+.026,.138],.001,.001],
    ], skin);
  }
  sculptDigit(forearm,[
    [[side*.057,-.36,.107],.013,.013],[[side*.046,-.369,.124],.014,.013],
    [[side*.044,-.379,.138],.012,.011],[[side*.05,-.386,.147],.01,.01],
    [[side*.056,-.39,.149],.002,.002],
  ],skin);
}

export function sculptEquipment(id: GroveGuideId, side: number, arm: GroveFigureSculpt): number | undefined {
  const palette = GUIDE_PALETTES[id];
  if (isPocketGuide(id)) {
    if (side === -1) sculptPocketEquipment(id, arm);
  } else if (id === 'juniper' && side === -1) {
    const basketX = -0.115;
    const basketZ = 0.121;
    arm.shell([
      [-0.652, 0.063, 0.051],
      [-0.638, 0.092, 0.064],
      [-0.558, 0.119, 0.079],
      [-0.542, 0.121, 0.082],
    ], '#ba8752', [basketX, 0, basketZ]);
    for (let band = 0; band < 3; band++) {
      const bandHeight = -0.627 + band * 0.025;
      const bandHalfWidth = 0.096 + band * 0.008;
      arm.shell([
        [bandHeight, bandHalfWidth, 0.067 + band * 0.004],
        [bandHeight + 0.008, bandHalfWidth + 0.002, 0.069 + band * 0.004],
      ], '#d9a76b', [basketX, 0, basketZ]);
    }
    arm.stroke([
      [basketX - 0.102, -0.55, basketZ],
      [basketX - 0.09, -0.463, basketZ],
      [basketX - 0.04, -0.407, basketZ],
      [basketX + 0.02, -0.397, basketZ],
      [basketX + 0.083, -0.461, basketZ],
      [basketX + 0.107, -0.549, basketZ],
    ], 0.009, '#8c643f');
    for (let flower = 0; flower < 4; flower++) {
      const stemX = basketX - 0.068 + flower * 0.043;
      const stemY = -0.527 + 0.016 * Math.sin(flower * 2);
      const flowerDepth = basketZ + 0.035 - (flower % 2) * 0.035;
      const petalColor = flower % 2 ? '#ebbd86' : '#e59b94';
      arm.oval([stemX, stemY, basketZ + 0.005], [0.016, 0.035, 0.012], '#69835e', [0, 0, 0.6 - flower * 0.34]);
      bloom(arm, [stemX, stemY + 0.012, flowerDepth], 0.032, petalColor);
    }
  } else if (id === 'juniper' && side === 1) {
    arm.stroke([[0.096,-0.368,0.093],[0.073,-0.39,0.122],[0.048,-0.414,0.141],
      [0.017,-0.439,0.172],[-0.002,-0.462,0.194]],0.0048,'#698357');
    arm.oval([0.039,-0.422,0.16],[0.011,0.024,0.007],'#8ba46b',[0.4,0,-0.68]);
    // The flower hangs face-down at rest and opens toward the gardener as she lifts her wrist.
    for (let i=0; i<6; i++) {
      const a = i * Math.PI / 3;
      arm.oval([-0.002 + Math.sin(a)*0.018,-0.464,0.194 + Math.cos(a)*0.018],[0.014,0.009,0.024],
        i % 2 ? '#e58c82' : '#f1a896',[0,a,0]);
    }
    arm.oval([-0.002,-0.473,0.194],[0.014,0.008,0.014],'#e9bc61');
  } else if (id === 'rowan' && side === -1) {
    // A pocket survey of the valley, creased twice to fit the compass satchel.
    const corners: Point[][] = [
      [[-0.22, -0.395, 0.192], [-0.12, -0.399, 0.204], [-0.012, -0.397, 0.19]],
      [[-0.224, -0.33, 0.158], [-0.121, -0.336, 0.169], [-0.011, -0.33, 0.153]],
      [[-0.225, -0.264, 0.116], [-0.122, -0.267, 0.127], [-0.011, -0.261, 0.11]],
    ];
    arm.fabric(corners, '#dfc394');
    arm.stroke([[-0.211,-0.382,0.187],[-0.17,-0.351,0.178],[-0.133,-0.343,0.181],[-0.1,-0.314,0.161],[-0.063,-0.3,0.146]],0.0038,'#517e7d');
    arm.stroke([[-0.169,-0.3,0.149],[-0.141,-0.312,0.157],[-0.121,-0.34,0.172],[-0.092,-0.351,0.177],[-0.068,-0.357,0.172]],0.0025,'#93644e');
  } else if (id === 'mira' && side === -1) {
    arm.stroke([
      [-0.044, -0.466, 0.091],
      [-0.09, -0.351, 0.12],
      [-0.145, -0.196, 0.141],
    ], 0.012, palette.trim);
    arm.oval([-0.148, -0.184, 0.141], [0.022, 0.021, 0.021], palette.pale);
    const ribbonsStart = arm.vertexCount;
    for (let ribbon = 0; ribbon < 2; ribbon++) {
      const rows: Point[][] = [];
      for (let i = 0; i < 10; i++) {
        const t = i / 9;
        const x = -0.149 - t * (0.13 + ribbon * 0.04) - Math.sin(t * 6) * 0.03;
        const y = -0.187 - t * (0.32 - ribbon * 0.073);
        const z = 0.141 + Math.sin(t * 7 + ribbon) * 0.019;
        const width = 0.012 + Math.sin(t * Math.PI) * 0.006;
        const twist = t * 3 + ribbon;
        rows.push([[x - Math.cos(twist)*width,y,z - Math.sin(twist)*width], [x,y,z + 0.0025],
          [x + Math.cos(twist)*width,y + (i===9 ? 0.01 : 0),z + Math.sin(twist)*width]]);
      }
      arm.fabric(rows, ribbon ? '#ecca9b' : '#d594a7');
    }
    return ribbonsStart;
  } else if (id === 'mira') {
    arm.shell([
      [-0.44, 0.048, 0.043],
      [-0.432, 0.05, 0.044],
      [-0.426, 0.034, 0.033],
      [-0.376, 0.034, 0.034],
      [-0.371, 0.048, 0.044],
      [-0.36, 0.047, 0.043],
    ], palette.trim, [0.077, 0, 0.132]);
    arm.shell([[-0.425, 0.036, 0.035], [-0.378, 0.036, 0.035]], '#bc8f9d', [0.077, 0, 0.132]);
  } else if (id === 'sable' && side === -1) {
    const staveX = -0.079;
    const staveZ = 0.122;
    arm.limb([staveX, -1.22, staveZ], [staveX, 0.14, staveZ], 0.017, 0.021, '#886440');
    arm.limb([staveX, 0.073, staveZ], [staveX, 0.155, staveZ], 0.023, 0.023, palette.trim);
    arm.stroke([
      [staveX, 0.14, staveZ],
      [staveX - 0.046, 0.183, staveZ],
      [staveX - 0.039, 0.236, staveZ],
      [staveX, 0.266, staveZ],
      [staveX + 0.039, 0.236, staveZ],
      [staveX + 0.046, 0.183, staveZ],
      [staveX, 0.14, staveZ],
    ], 0.012, '#cba665');
    arm.oval([staveX, 0.195, staveZ], [0.016, 0.029, 0.012], '#9ec5aa');
    arm.stroke([
      [staveX, 0.112, staveZ],
      [staveX - 0.047, 0.112, staveZ],
      [staveX - 0.05, 0.086, staveZ],
    ], 0.01, palette.trim);
  }
}
