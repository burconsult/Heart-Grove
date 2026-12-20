import { pressFlowers } from './Herbarium';
import { Float32BufferAttribute, MathUtils } from 'three';
import { characterPaint } from './CharacterPaint';
import { HairSculpt } from './GardenerHair';
import type { Point } from './GroveFigureSculpt';
import { GUIDE_PALETTES, type GroveGuideId } from './GroveGuidePortraits';

/** The pinned crown and braid are sculpted with the hat. Only loose strands
 * respond to a nod or a breeze. Mark the roots as we comb each lock. */
export function createGuideCurls(id: GroveGuideId, warmth: { value: number }) {
  const curls = new HairSculpt();
  const { hair, strand } = GUIDE_PALETTES[id];
  const ends: number[] = [];
  function lock(points: Point[], width: number, tint = hair, streak?: string, loose = .5) {
    const [x, y, z] = points[0], [tx, ty, tz] = points.at(-1)!;
    const weight = loose * Math.min(1, 4 * Math.hypot(x - tx, y - ty, z - tz));
    curls.lock(points, width, tint, .49, undefined, streak,
      t => ends.push(MathUtils.smoothstep(t, .44, 1) * weight));
  }
  const sideCurl = (s: number, drop: number, size: number, dye = hair) => {
    lock([[s * .087, .312, .123], [s * .142, .281, .123], [s * .164, .238, .086],
      [s * .156, .191, .084], [s * .173, .158 - drop, .08], [s * .201, .168 - drop, .046]],
      size, dye, strand, .98);
    lock([[s * .116, .276, .127], [s * .142, .251, .121], [s * .15, .21, .099],
      [s * .146, .181 - drop, .089], [s * .16, .144 - drop, .079]], .008, strand, undefined, 1);
  };
  if (id === 'juniper') {
    for (const s of [-1, 1]) {
      sideCurl(s, s < 0 ? .022 : .004, .025, '#ac927f');
      for (let i = 0; i < 4; i++) {
        const d = i * .044;
        lock([[s * .108, .302, .028 - d], [s * (.151 - d * .23), .258, .022 - d],
          [s * (.172 - d * .36), .173, -.045 - d], [s * (.139 - d * .32), .132, -.076 - d],
          [s * (.109 - d * .16), .158, -.095 - d]], .033, i % 2 ? hair : '#a58b78', '#dec8ab', .16);
      }
    }
    lock([[.061,.345,.116], [.041,.304,.17], [-.022,.288,.187], [-.084,.297,.164], [-.132,.261,.12]], .022, '#b39a87', '#f3ddbf');
    lock([[.058,.329,.132], [.034,.286,.169], [-.011,.277,.178], [-.055,.288,.156]], .011, '#ccb6a3');
  } else if (id === 'ferrin') {
    // A low side part, swept over a cowlick. Keep the crown's silhouette
    // irregular and tuck the ends back towards the scalp.
    for (let i = 1; i < 8; i++) {
      const a = i * Math.PI / 4, lift = .024 * Math.sin(a * 3 + .5);
      const r = (t: number, radius: number, y: number): Point =>
        [Math.sin(a+t)*radius, y, Math.cos(a+t)*radius];
      lock([r(-.61,.064,.411), r(-.57,.115,.404 + lift), r(-.28,.173,.359 + lift),
        r(.06,.183,.273 + lift), r(.37,.181,.266 + lift), r(.55,.164,.284 + lift)],
        .032, i%2 ? '#995032' : '#b35d35', '#ce8147', .61);
    }
    lock([[.047,.368,.138],[-.009,.384,.17],[-.066,.356,.19],[-.132,.322,.143],
      [-.172,.341,.098],[-.158,.371,.069]], .043,'#ac592c','#e29756');
    lock([[.054,.36,.148],[.004,.316,.194],[-.053,.289,.189],[-.092,.306,.164],
      [-.082,.326,.171]], .022,'#b45e34','#dfa05f',.84);
    lock([[.039,.374,.152],[.106,.38,.147],[.155,.331,.128],[.171,.278,.091],
      [.155,.251,.096],[.145,.269,.111]],.031,'#ab572c',strand,.7);
    lock([[.023,.357,.152],[.058,.302,.17],[.036,.279,.179],[.019,.293,.178]],.013,'#ac582b',strand,1);
    sideCurl(-1, -.014, .021);
  } else if (id === 'mira' || id === 'ember') {
    const ribbon = id === 'mira';
    for (const s of [-1,1]) {
      if (!(ribbon && s > 0)) sideCurl(s, ribbon ? .043 : s < 0 ? .019 : -.009, ribbon ? .021 : .015);
      const t = s > 0 ? 1 : 0;
      lock([[.027,.38,.12], [s*.057,.366,.17], [s*.119,.309 + t*.017,.149],
        [s*.155,.264 + t*.02,.109], [s*.173,.242 + t*.024,.074], [s*.159,.203 + t*.025,.062]],
        ribbon ? .028 : .016, hair, ribbon ? '#75587b' : '#8a523b', .6);
    }
    if (ribbon) {
      lock([[.046,.366,.166], [-.023,.34,.206], [-.083,.286,.164], [-.129,.282,.131],
        [-.155,.263,.067]], .023,'#49384c','#805e84');
      lock([[.141,.276,.083],[.151,.225,.103],[.149,.151,.084],[.167,.127,.057],
        [.174,.144,.038]],.014,'#432f4a','#795574');
    } else {
      lock([[-.077,.36,.148],[-.033,.31,.174],[.02,.294,.192],[.052,.313,.178],[.032,.334,.164]],.018,hair,strand);
    }
  } else if (id === 'sable') {
    for (let i=0; i<4; i++) {
      const x = i*.025;
      lock([[.099-x,.32,.139], [.129-x,.397,.119], [.025-x,.435,.087], [-.105-x*.52,.378,.106],
        [-.163,.322-x,.064]], .034, i%2 ? '#706864' : '#807977', '#beb29e', .14);
    }
    for (const s of [-1,1]) {
      for (let i = 0; i < 4; i++) {
        const a = .045 + i * .322;
        const point = (r: number, y: number, t: number): Point =>
          [s*Math.sin(a+t)*r, y+.081*(1-Math.cos(a)), Math.cos(a+t)*r+.011];
        lock([point(.143,.052,0),point(.155,.035,.048),point(.145,.008,-.027),
          point(.117,-.014,-.10),point(.12,-.003,-.18)], .021, i%2 ? '#625e5b' : '#696766', '#918b82', .1);
      }
      lock([[s*.084,.089,.122],[s*.101,.073,.128],[s*.114,.043,.111],[s*.119,.026,.069],
        [s*.102,.022,.074]], .017, '#77716c', '#aca197', .1);
    }
  } else if (id === 'rowan') {
    for (const s of [-1,1]) for (let j=0;j<3;j++) {
      const z = .08-j*.061;
      lock([[s*.131,.313,z],[s*.176,.274,z+.02],[s*.186,.24,z],[s*.177,.213,z-.034],
        [s*.159,.231,z-.036],[s*.172,.246,z-.021]],.024, hair, strand,.36);
    }
    lock([[-.084,.312,.124],[-.12,.268,.142],[-.121,.227,.123],[-.135,.22,.102]],.016,hair,strand,.83);
  } else {
    const aviator = id === 'tavi';
    for (const s of [-1,1]) {
      const side = aviator ? .172 : .157;
      lock([[s*.057,.32,.135],[s*.124,.274,.145],[s*side,.231,.092],
        [s*.148,.168,.072],[s*.17, aviator?.146:.107,.056],[s*.182,aviator?.163:.116,.027]],
        .023,hair,strand,.72);
      if (!aviator) lock([[s*.086,.271,.112],[s*.135,.207,.099],[s*.156,.142,.074],
        [s*.137,.112,.085],[s*.128,.129,.084]],.016,'#4e3c49','#a78681',.73);
    }
    lock([[-.074,.312,.147],[-.04,.296,.179],[.018,.278,.177],[.07,.293,.152]],
      .019,hair,strand,.15);
  }

  const sprig = pressFlowers(curls, id);
  const mesh = curls.finish(id + '-loose-locks', characterPaint('hair', warmth));
  const displacements = new Float32Array(curls.vertexCount*3);
  ends.forEach((free, i) => displacements.set([free*.011, free*.004, free*-.003], i*3));
  sprig.weights.forEach((t,i) => displacements.set([.012*t,.003*t,-.01*t], (i+sprig.start)*3));
  mesh.geometry.morphTargetsRelative = true;
  mesh.geometry.morphAttributes.position = [new Float32BufferAttribute(displacements,3)];
  mesh.updateMorphTargets();
  return mesh;
}
