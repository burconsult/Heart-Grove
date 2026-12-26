import { sculptDigit } from './GardenerHands';
import { flowerBasket, welcomeFlower, archKey } from './KeeperCraft';
import { sculptSurvey } from './RowanSurvey';
import { coversKnees } from './GuideCloth';
import { GroveFigureSculpt, type Point, type Ring } from './GroveFigureSculpt';
import { GUIDE_PALETTES, type GroveGuideId } from './GroveGuidePortraits';
import { compassCase } from './GuideWardrobeDetails';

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
    body.stroke([[-.103,1.162,.125],[-.055,1.162,.151],[0,1.162,.161],
      [.055,1.162,.151],[.103,1.162,.125]],.0036,palette.trim);
    for(const side of [-1,1]) {
      body.stroke([[side*.083,.938,.118],[side*.081,1.037,.116],[side*.093,1.162,.127]],.0033,'#d89269');
      body.oval([side*.093,1.154,.131],[.012,.012,.007],'#83402e');
      body.oval([side*.093,1.154,.136],[.009,.009,.005],'#e2a565');
    }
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
      compassCase(body);
    } else {
      body.shell([[1.253, 0.128, 0.107], [1.302, 0.112, 0.095], [1.331, 0.083, 0.078]], '#3b4a4c');
      body.stroke([[-0.108, 1.24, 0.127], [-0.059, 1.222, 0.146], [0, 1.211, 0.155], [0.059, 1.222, 0.146], [0.108, 1.24, 0.127]], 0.007, palette.trim);
      for (const side of [-1, 1]) {
        body.oval([side * 0.109, 1.242, 0.129], [0.015, 0.017, 0.007], palette.trim);
      }
      body.panel([[.925,.077,.132,.106],[1.058,.073,.137,.118],[1.184,.077,.157,.129],[1.23,.094,.145,.123]],'#405b61');
      for (let button = 0; button < 3; button++) {
        const y=1.175-button*.06,z=.161-button*.0095;
        body.stroke([[-.054,y+.007,z-.009],[0,y,z],[.054,y+.007,z-.009]],.0028,'#c79757');
        body.oval([0,y,z], [.012, .012, .007], palette.trim);
        body.oval([0,y,z+.006],[.007,.007,.004],'#88baae');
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

    for (const side of [-1,1]) for(let i=0;i<3;i++) {
      const y=.968+i*.044,d=.142+i*.004;
      body.stroke([[side*.036,y,d-.005],[0,y+.019,d+.002],[-side*.036,y+.039,d]],.0036,'#d9a4ad');
    }
  }
  if (id !== 'ferrin') {
    const belted = id === 'rowan' || id === 'tavi';
    const width = belted ? .185 : .158;
    const depth = belted ? .153 : .148;
    body.shell([
      [.905,width,depth], [.925,width+.002,depth+.002], [.945,width,depth],
    ], id === 'mira' ? '#9f8198' : '#7b5845');
    if (belted || id === 'juniper' || id==='sable' || id==='lumen') {
      const z = depth+.002;
      body.shell([[.933,width+.0018,depth+.0018],[.937,width+.0018,depth+.0018]],'#b47b4d');
      body.oval([0,.925,z], [.026,.022,.005], palette.trim);
      body.oval([0,.925,z+.004], [.016,.013,.004], id==='sable' ? '#8abeb2' : id==='lumen' ? '#d2aece' : '#624737');
      for (const side of [-1,1]) {
        const at:Point=[side*.051,.925,z-.007];
        body.oval(at,[.0047,.0047,.003],palette.trim);
      }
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
  sleeve([[-.207,.056,.056],[-.201,.064,.062],[-.188,.07,.069],[-.168,.078,.074],[-.16,.072,.068]],
    puffed ? palette.pale : cuff,.039);
  sleeve([[-.19,.071,.069],[-.185,.074,.072]],palette.trim,.041);
  // The wrist closes along a single oblique cut instead of several capped
  // cylinders poking through each other when the hand bends back.
  const carrying=side<0 && (id==='sable'||id==='ferrin');
  const roll=carrying ? .918 : .966;
  const ring=(t:number,r:number,pleat=0):Point[]=>Array.from({length:21},(_,i)=>{
    const a=Math.PI*i/10;
    const w=r*(1+pleat*Math.cos(6*a+t*4));
    const x=w*Math.sin(a),z=w*Math.cos(a);
    return [
      side*(.056+.016*t)-.057*z*side+.995*x,
      -.198-.155*t+.55*z+.102*x*side,
      -.006+.104*t+.835*z,
    ];
  });
  forearm.oval(elbow,[.058,.057,.054],cuff);
  forearm.fabric([ring(0,.057),ring(.25,.056,.016),ring(.51,.048,.027),
    ring(roll-.24,.045,.046),ring(roll-.19,.048,.047),ring(roll-.14,.039,.015)],cuff);
  forearm.fabric([ring(roll-.18,.044),ring(roll-.163,.048),ring(roll-.13,.048),
    ring(roll-.04,.041),ring(roll-.01,.04),ring(roll,.037),ring(roll-.016,.022)],palette.pale);
  forearm.fabric([ring(roll-.12,.0486),ring(roll-.094,.0465)],palette.trim);
  forearm.fabric([ring(roll-.038,.042),ring(roll-.024,.0414)],palette.trim);
  forearm.limb([side*.069,-.326,.08], [wrist[0],wrist[1]-.019,wrist[2]+.011],.027,.024,palette.skin);
}

/** The stave passes between the fingertips and thumb. A hanging basket
 * instead pulls down through all four fingers, with the thumb on top. */
export function sculptGrip(id: GroveGuideId, side: number, forearm: GroveFigureSculpt, release=0) {
  const { skin } = GUIDE_PALETTES[id];
  // The silk spool is upright, just like its partner, the ribbon wand.
  const staff = id === 'mira' || (side < 0 && (id === 'sable' || id === 'ferrin'));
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
  const open=id==='juniper' ? release : 0;
  forearm.oval([side*.073,-.376,.105],[.037,.036,.022],skin,[-.38,0,side*.04]);
  // For the dance the fingers open around the partner's hand. Preserve
  // the heel of the palm and the order of every ring in the grip.
  for (let i=0; i<4; i++) {
    const x = side*(.048+i*.016);
    const y = -.409 - Math.sin(i*Math.PI/3)*.005;
    const d = .0097 - .00042*i;
    const length=[.053,.058,.055,.046][i];
    const pad=(t:number,h:number,z:number):Point=>[
      x+open*side*(i-1.35)*t*.005,
      h+open*(-.378-length*t-h),
      z+open*(.099+.048*t-.021*t*t-z+.002*i*t),
    ];
    sculptDigit(forearm,[
      [pad(0,-.378,.099),d,d],[pad(.19,-.396,.106),d,d],
      [pad(.33,y+.004,.113),d,d],[pad(.43,y,.122),d,d],
      [pad(.57,y+.003,.134),d*.94,d],[pad(.71,y+.008,.141),d*.89,d*.96],
      [pad(.82,y+.013,.144),d*.88,d*.82],[pad(.93,y+.021,.143),d*.7,d*.69],
      [pad(1,y+.026,.138),.0023,.0023],
    ], skin);
  }
  sculptDigit(forearm,[
    [[side*.057,-.36,.107],.013,.013],[[side*.046,-.369,.124],.014,.013],
    [[side*(.044-open*.008),-.379,.138-.006*open],.012,.011],
    [[side*(.05-open*.019),-.386,.147-.011*open],.01,.01],
    [[side*(.055-open*.025),-.389,.149-.012*open],.007,.007],
    [[side*(.058-open*.029),-.391,.15-.013*open],.002,.002],
  ],skin,[0,0,side]);
}

export function sculptEquipment(id: GroveGuideId, side: number, arm: GroveFigureSculpt): number | undefined {
  const palette = GUIDE_PALETTES[id];
  if (isPocketGuide(id)) {
    if (side === -1) sculptPocketEquipment(id, arm);
  } else if (id === 'juniper' && side === -1) {
    flowerBasket(arm);
  } else if (id === 'juniper' && side === 1) {
    welcomeFlower(arm);
  } else if (id === 'rowan' && side === -1) {
    sculptSurvey(arm);
  } else if (id === 'mira' && side === -1) {
    arm.stroke([
      [-0.066, -0.466, 0.119],
      [-0.077, -0.394, 0.125],
      [-0.088, -0.347, 0.128],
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
    // The silk lies under the fingers, between a pair of turned end caps.
    // Its width through the grasp matches the wand in the other hand.
    const spool: Point = [.078,0,.125];
    arm.shell([
      [-.475,.024,.024],[-.472,.031,.031],[-.467,.032,.032],[-.462,.028,.028],
      [-.46,.012,.012],[-.352,.012,.012],[-.35,.027,.027],[-.347,.031,.031],
      [-.342,.031,.031],[-.339,.024,.024],
    ],'#a67049',spool);
    arm.shell([[-.463,.024,.024],[-.454,.024,.024],[-.441,.017,.017],[-.354,.017,.017],
      [-.349,.022,.022]], '#b9617a', spool);
    for (const [y,r] of [[-.47,.0325],[-.344,.0318],[-.46,.0246],[-.454,.0243],[-.449,.0225]]) {
      arm.shell([[y-.0013,r,r],[y+.0013,r,r]], y<-.465 || y>-.35 ? '#f4c46d' : '#e68e9d',spool,0,16);
    }
    arm.oval([.078,-.475,.125],[.009,.0015,.009],'#633c30');
    arm.fabric([
      [[.071,-.461,.099],[.072,-.453,.101]],
      [[.051,-.466,.107],[.048,-.452,.109]],
      [[.021,-.501,.121],[.034,-.497,.114]],
      [[.034,-.529,.129],[.045,-.536,.138]],
    ], '#e49095');
  } else if (id === 'sable' && side === -1) {
    archKey(arm);
  }
}
