import { meadowChime, waterIris } from './KeeperCraft';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import { sewApronStraps } from './GuideTailoring';
import { sewMotif } from './WardrobeMotifs';
import { POCKET_PALETTES, type PocketGuideId } from './PocketGuideHeadwear';

function ferrinApron(body: GroveFigureSculpt) {
  const { cloth, pale, trim } = POCKET_PALETTES.ferrin;
  body.shell([[0.689, 0.149, 0.088], [0.73, 0.176, 0.121], [0.778, 0.182, 0.134], [0.827, 0.177, 0.134],
    [0.925, 0.155, 0.121]], cloth, [0, 0, 0], 0.015);
  // One broad leather cinch meets the two suspenders all the way around.
  body.shell([[.894,.168,.15], [.905,.17,.151], [.941,.167,.15], [.947,.161,.146]], '#724d3a');
  body.shell([[.902,.17,.152],[.91,.171,.152]], '#ba8051');
  body.oval([0,.923,.153], [.03,.024,.007], trim);
  body.oval([0,.923,.159], [.019,.015,.004], '#68493a');
  // The brass gate key in Ferrin's journal hangs from a leather belt loop.
  body.fabric([[[.055,.946,.14],[.077,.946,.132]],[[.055,.9,.15],[.077,.9,.14]],
    [[.057,.88,.14],[.077,.88,.131]]],'#965232');
  body.oval([.065,.924,.149],[.006,.006,.004],'#d4995a');
  body.stroke(Array.from({length:17},(_,i):Point=>[.067+.02*Math.sin(i*Math.PI/8),
    .865+.02*Math.cos(i*Math.PI/8),.144]),.0049,'#f0bb60');
  body.stroke([[.067,.847,.145],[.078,.782,.144]],.0056,'#dda552');
  body.stroke([[.074,.802,.144],[.057,.8,.148],[.058,.791,.148]],.005,'#e3ab5b');
  body.stroke([[.078,.783,.144],[.06,.781,.148]],.005,'#f1be71');
  body.panel([[0.815, 0.135, 0.144, 0.087], [0.928, 0.116, 0.141, 0.094],
  [1.045, 0.109, 0.141, 0.100], [1.17, 0.105, 0.152, 0.107]], cloth);
  sewMotif(body, 'lotus', (u, v) => {
    const x = (u - 0.5) * 0.107;
    return [x, 1.044 + v * 0.092, 0.157 + v * 0.0008 - 0.007 * (x / 0.054) ** 2];
  }, { stem: '#d8b870', leaf: '#b5c4a0', bloom: '#e5bba5' });
  // A folded dip net hangs from the back strap, clear of the staff and listening hand.
  body.limb([-0.121, 0.78, -0.126], [-0.214, 1.307, -0.177], 0.012, 0.011, '#916c45');
  const net = (u: number, v: number, depth = 0): Point =>
    [-0.238 + u * 0.112 - v * 0.021, 1.374 + v * 0.153, -0.173 - depth * 0.055];
  const hoop = Array.from({ length: 25 }, (_, i) => net(Math.cos(i * Math.PI / 12), Math.sin(i * Math.PI / 12)));
  body.stroke(hoop, 0.008, '#ad8558');
  for (const axis of [0, 1]) {
    for (const offset of [-0.72, -0.36, 0, 0.36, 0.72]) {
      const half = Math.sqrt(1 - offset * offset);
      const points = [-1, -0.5, 0, 0.5, 1].map(t => axis === 0
        ? net(t * half, offset, 1 - t * t * half * half - offset * offset)
        : net(offset, t * half, 1 - t * t * half * half - offset * offset));
      body.stroke(points, 0.0027, '#d4bd8d');
    }
  }
  sewApronStraps(body, cloth);
  for (const side of [-1, 1]) body.oval([side * 0.098, 1.158, 0.142], [0.009, 0.011, 0.005], trim);
  body.panel([[1.035, 0.046, 0.149, 0.139, 0.018], [1.069, 0.059, 0.154, 0.143], [1.117, 0.058, 0.154, 0.145]], '#608783');
  body.stroke([[-.055,1.116,.15],[0,1.115,.157],[.055,1.116,.15]], .003, pale);
  for (const side of [-1,1]) {
    body.stroke([[side*.112,.916,.105],[side*.107,1.056,.107],
      [side*.1,1.166,.117]],.0038, '#85b1a9');
    body.stroke([[side*.055,1.11,.149],[side*.054,1.074,.147],[side*.045,1.045,.146],[0,1.034,.152]],.0022,'#7fb8a5');
  }
  body.shell([[1.25, 0.123, 0.102], [1.284, 0.109, 0.093], [1.31, 0.083, 0.078]], '#ddc192');
}

function emberShawl(body: GroveFigureSculpt) {
  const red = POCKET_PALETTES.ember.secondary;
  const rows: Point[][] = [];
  for (let j = 0; j < 5; j++) {
    const t = j / 4, row: Point[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = i / 40 * 2 * Math.PI, x = Math.sin(a), z = Math.cos(a);
      const drop = 0.29 + Math.pow(Math.max(0, Math.cos(a - 0.3)), 5) * 0.19 - x * 0.045;
      const w = t < 0.5 ? 0.083 + t * 0.309 : 0.237 - (t - 0.5) * 0.023;
      const d = t < 0.5 ? 0.082 + t * 0.18 : 0.172 - (t - 0.5) * 0.019;
      const fold = 1 + Math.cos(a * 11 + t * 2) * t * 0.027;
      row.push([x * w * fold, 1.337 - t * drop, z * d * fold]);
    }
    rows.push(row);
  }
  body.fabric(rows, red);
  // Bright threads radiate out from the pin like the meadow's sunset.
  // Sew into the same folds as the fabric so the pattern follows its drape.
  const stitch = (i: number, t: number): Point => {
    const from = rows[1][i], to = rows[2][i];
    return [(from[0] + t*(to[0] - from[0])) * 1.026, from[1] + t*(to[1] - from[1]),
      (from[2] + t*(to[2] - from[2])) * 1.046];
  };
  const sun = Array.from({length:13}, (_, j) => {
    const i = (j+34)%40;
    const drop = Math.cos((j-6)*.23);
    const t = .46 + .34*drop + (i%2 ? -.07 : .12);
    return [stitch(i,t-.13),stitch(i,t)];
  });
  body.fabric(sun, '#e99d53');
  for (const i of [36,38,0,2,4]) {
    body.fabric([[stitch((i+39)%40,.26),stitch(i,.15),stitch(i+1,.26)],
      [stitch(i,.43),stitch(i,.55),stitch(i,.43)]], i===0 ? '#ffe3a4' : '#cb6633');
  }
  body.shell([[1.318, 0.091, 0.082], [1.339, 0.086, 0.081], [1.35, 0.078, 0.076]], '#914733');
  for (let i = 2; i < rows[4].length; i += 6) {
    const [x, y, z] = rows[4][i];
    body.stroke([[x, y, z], [x * 1.025, y - 0.016, z * 1.03]], 0.0037, '#bc8952');
    bell(body, [x * 1.025, y - 0.017, z * 1.03], 0.015);
  }
  for (let i = 1; i < rows[3].length - 1; i += 2) {
    const braid = [rows[3][i - 1], rows[3][i], rows[3][i + 1]].map(([x, y, z], j): Point => [
      x * 1.013, y + (j === 1 ? -0.02 : 0.004), z * 1.027,
    ]);
    body.stroke(braid, 0.0036, '#d58254');
  }
  for (const lift of [0.017, 0.047]) {
    const trim = rows[4].map(([x, y, z]): Point => [x * 1.01, y + lift, z * 1.018]);
    body.stroke(trim, 0.004, '#e7a164');
  }
  for (let i = 0; i < rows[4].length - 1; i += 2) {
    const [x, y, z] = rows[4][i];
    body.stroke([[x, y + 0.01, z], [x * 1.014, y - 0.008, z * 1.014], [x * 1.04, y - 0.032 - (i % 3) * 0.003, z * 1.04]], 0.004, '#cc8758');
  }
  // The meadow chimes repeat on Ember’s ribbon sash.
  for (let i = 0; i < 3; i++) {
    const x = 0.072 + i * 0.03, tip = 0.62 + (i % 2) * 0.054;
    body.fabric([[[x - 0.009, 0.925, 0.144], [x + 0.009, 0.925, 0.144]],
    [[x + 0.006, 0.762, 0.162], [x + 0.027, 0.762, 0.16]], [[x - 0.014, tip, 0.173], [x + 0.009, tip + 0.013, 0.173]]],
      ['#d79354', '#869a8d', '#c66e4c'][i]);
    bell(body, [x - 0.001, tip, 0.175], 0.019);
  }
}

function lumenMantle(body: GroveFigureSculpt) {
  const { cloth, trim } = POCKET_PALETTES.lumen;
  body.shell([[1.238, 0.125, 0.11], [1.283, 0.113, 0.095], [1.321, 0.081, 0.078]], cloth);
  for (const side of [-1, 1]) {
    body.stroke([[side * 0.083, 1.214, 0.143], [side * 0.05, 1.182, 0.164], [0, 1.155, 0.177]], 0.005, trim);
  }
  // Lumen carries the mooncap vial on the same cord as the festival pin.
  const at:Point=[0,0,.174];
  body.stroke([[0,1.16,.176],[.01,1.148,.176],[0,1.136,.176],[-.01,1.148,.176],[0,1.16,.176]],.0037,trim);
  body.shell([[1.112,.011,.011],[1.138,.012,.012]],'#996042',at,0,12);
  body.shell([[1.054,.012,.012],[1.06,.023,.023],[1.092,.026,.026],[1.114,.014,.014],
    [1.124,.014,.014]],'#6faaab',at,0,14);
  for(const [h,r] of [[1.119,.017],[1.059,.024]]) body.shell([[h-.003,r,r],[h+.003,r,r]],trim,at,0,14);
  for(const [u,h] of [[.004,1.076],[-.013,1.082],[.009,1.09],[-.006,1.068]]) {
    body.oval([u,h,.197-u*u*11],[.0038,.0038,.0034],'#feebb9');
  }
  body.stroke([[-.005,1.11,.189],[-.011,1.095,.197],[-.013,1.085,.197]],.0017,'#ccf0d2');
}

function taviHarness(body: GroveFigureSculpt) {
  const strap = '#70513d', buckle = '#c59b5c';
  // The folded spars fasten into a common canvas pack behind the harness.
  body.fabric([[[-.047,.812,-.158],[0,.812,-.17],[.047,.812,-.158]],
    [[-.086,.986,-.196],[0,.986,-.216],[.086,.986,-.196]],
    [[-.089,1.177,-.19],[0,1.177,-.208],[.089,1.177,-.19]]], strap);
  body.oval([0,1.13,-.206],[.076,.051,.026], strap);
  body.oval([0,1.13,-.229],[.024,.024,.008], buckle);
  for (const side of [-1, 1]) {
    const path = [[.054,1.13,-.204],[.109,1.24,-.119],[.112,1.286,-.012],[.119,1.252,.088],
      [.115,1.229,.134],[.081,1.13,.157],[.035,1.066,.171],[-.032,.995,.169],[-.104,.927,.124]];
    const tape = (x: number, y: number, z: number, w: number, lift = 0): Point =>
      [side*(x+w*.018), y, z + lift - w*x*.093 + (side > 0 && y<1.1 ? .006 : 0)];
    body.fabric(path.map(([x,y,z]) => [tape(x,y,z,-1), tape(x,y,z,1)]), strap);
    body.fabric(path.slice(3).map(([x,y,z]) => [tape(x,y,z,.72,.002),tape(x,y,z,.88,.002)]), '#bc8351');
    body.oval([side * .078, 1.12, .162], [.026, .021, .007], buckle, [0, side*.36, side*.59]);
    body.oval([side * .078, 1.12, .168], [.016, .012, .004], strap, [0, side*.36, side*.59]);
    const bottom: Point = [side * 0.066, 0.702, -0.154], wing: Point = [side * 0.352, 1.44, -0.213];
    body.fabric([[bottom, [side * 0.077, 0.71, -0.169]], [[side * 0.144, 0.99, -0.183], [side * 0.022, 0.973, -0.209]],
    [wing, [side * 0.065, 1.159, -0.205]]], '#d6c098');
    body.fabric([[[side * 0.047, 0.77, -0.221], [side * 0.065, 0.773, -0.224]],
    [[side * 0.152, 1.142, -0.218], [side * 0.107, 1.013, -0.226]],
    [wing, [side * 0.19, 1.255, -0.229]]], '#5e8eaa');
    body.limb(bottom, wing, 0.011, 0.008, '#b68b61');
    body.stroke([[side * 0.04, 1.13, -0.204], [side * 0.174, 1.285, -0.227], wing], 0.005, '#eef0c8');
    body.fabric([[wing, [side * 0.317, 1.417, -0.204]],
      [[side * 0.341, 1.361, -0.201], [side * 0.303, 1.397, -0.199]],
      [[side * 0.368, 1.324, -0.184], [side * 0.331, 1.346, -0.182]]], '#699aaf');
  }
  body.shell([[1.248, 0.144, 0.111], [1.28, 0.127, 0.097], [1.312, 0.098, 0.087]], '#6d9cab');
  // Tavi's pennant is cut from the same faded sail as the glider panels.
  body.fabric([[[-.02,1.246,.161],[.003,1.247,.168],[.028,1.247,.161]],
    [[-.012,1.171,.176],[.017,1.175,.182],[.047,1.177,.175]],
    [[.008,1.096,.182],[.033,1.126,.185],[.059,1.11,.176]]], '#5da5c5');
  body.fabric([[[-.001,1.143,.181],[.014,1.159,.186],[.05,1.169,.179]],
    [[.001,1.134,.182],[.017,1.15,.187],[.052,1.161,.18]]],'#f3d797');
  body.oval([-.132,.849,.087],[.071,.079,.042],strap,[0,-.43,0]);
  for (let i=0;i<3;i++) {
    const a:Point=[-.16+i*.021,.868,.119+i*.006];
    const b:Point=[-.182+i*.033,.957+i*.006,.115+i*.011];
    body.limb(a,b,.006,.008,buckle);
    body.oval(b,[.008,.006,.008],'#f2c373');
  }
  body.fabric([[[-.189,.895,.095],[-.137,.893,.14],[-.082,.906,.15]],
    [[-.183,.831,.099],[-.14,.819,.144],[-.087,.837,.149]],
    [[-.167,.8,.116],[-.132,.783,.13],[-.094,.799,.141]]],'#91523a');
  body.stroke([[-.189,.895,.095],[-.137,.893,.14],[-.082,.906,.15]],.0048,'#e0a955');
  body.oval([-.136,.855,.141],[.014,.014,.006],buckle);
}

function bell(sculpt: GroveFigureSculpt, at: Point, radius: number) {
  const r = radius;
  sculpt.shell([[-r * 1.75, r * 1.03, r * 1.03], [-r * 1.62, r * 1.10, r * 1.10], [-r * 1.38, r * 0.78, r * 0.78],
  [-r * 0.51, r * 0.63, r * 0.63], [-r * 0.25, r * 0.36, r * 0.36], [-r * 0.18, r * 0.12, r * 0.12]], '#c89a51', at);
  sculpt.oval([at[0], at[1] - r * 1.83, at[2]], [r * 0.22, r * 0.31, r * 0.22], '#997547');
}

export const sculptPocketClothes = { ferrin: ferrinApron, ember: emberShawl, lumen: lumenMantle, tavi: taviHarness };

export function sculptPocketEquipment(id: PocketGuideId, arm: GroveFigureSculpt) {
  const x = -0.077, z = 0.125;
  if (id === 'ferrin') {
    waterIris(arm);
  } else if (id === 'ember') {
    meadowChime(arm);
  } else if (id === 'lumen') {
    const brass = '#b08348', moss = '#39594c', gold='#f5c875';
    arm.stroke([[x-.087,-.566,z],[x-.073,-.469,z],[x-.036,-.404,z],[x,-.394,z],
      [x+.036,-.404,z],[x+.073,-.469,z],[x+.087,-.566,z]],.0074,brass);
    arm.shell([[-.822,.052,.051],[-.808,.067,.067],[-.802,.087,.087],[-.783,.086,.086],[-.771,.075,.075]],moss,[x,0,z]);
    arm.shell([[-.579,.088,.088],[-.565,.092,.092],[-.548,.076,.076],
      [-.523,.042,.042],[-.512,.019,.019]],moss,[x,0,z],.025);
    for (const [h,r] of [[-.808,.077],[-.786,.091],[-.571,.097],[-.549,.081],[-.521,.041]]) {
      arm.shell([[h-.005,r-.004,r-.004],[h-.003,r,r],[h+.003,r,r],[h+.005,r-.004,r-.004]],brass,[x,0,z]);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i+.5)*Math.PI*2/5;
      const p = (r:number,h:number,u=0):Point => [x+Math.sin(a+u)*r,h,z+Math.cos(a+u)*r];
      arm.stroke([p(.078,-.788),p(.095,-.69),p(.078,-.565)],.0046,brass);
      arm.stroke([p(.084,-.753),p(.074,-.773,.57),p(.084,-.753,1.256)],.003,brass);
      arm.stroke([p(.085,-.608),p(.083,-.581,.61),p(.085,-.608,1.256)],.003,brass);
      arm.oval(p(.095,-.572),[.008,.012,.008],gold);
      arm.oval(p(.085,-.61),[.006,.009,.006],'#87b998');
      arm.stroke([p(.081,-.55),p(.047,-.523),p(.019,-.511)],.003,brass);
      arm.oval(p(.063,-.772,.34),[.011,.017,.008],'#7a9d5b',[.26,a+.34,.68]);
    }
    arm.oval([x,-.51,z],[.014,.017,.014],gold);
    for (const [dx, dy, dz] of sporeCaps) {
      arm.limb([x + dx * 0.6, -0.786, z + dz * 0.6], [x + dx, dy, z + dz], 0.008, 0.006, '#cfcd9c');
    }
  }
}

const sporeCaps = [[-0.032, -0.658, -0.008, 0.038], [0.021, -0.709, 0.019, 0.035], [0.028, -0.671, -0.036, 0.03]];

export function sculptSporeLanternCaps() {
  const fungi = new GroveFigureSculpt();
  for (const [dx, dy, dz, radius] of sporeCaps) {
    const at:Point=[dx-.077,dy,dz+.125];
    fungi.shell([[0,radius,radius],[radius*.19,radius*.97,radius*.97],
      [radius*.55,radius*.72,radius*.72],[radius*.74,radius*.36,radius*.36],[radius*.8,radius*.09,radius*.09]],
      '#57bf99',at,.034,16);
    fungi.shell([[-.005,.52*radius,.52*radius],[-.002,radius,radius],[.002,radius,radius]],'#ffdab0',at,.05,16);
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3;
      const r=radius*(i%2 ? .79 : .54);
      fungi.oval([at[0]+r*Math.sin(a),dy+radius*(i%2 ? .46 : .656),at[2]+r*Math.cos(a)],
        [.0034,.0022,.0036],'#fff2ce');
    }
  }
  return fungi;
}
