import { pressFlowers } from './Herbarium';
import { Float32BufferAttribute, MathUtils, Vector3 } from 'three';
import { characterPaint } from './CharacterPaint';
import { HairSculpt } from './GardenerHair';
import type { Point } from './GroveFigureSculpt';
import { GUIDE_PALETTES, type GroveGuideId } from './GroveGuidePortraits';

/** The pinned crown and braid are sculpted with the hat. Only loose strands
 * respond to a nod or a breeze. Mark the roots as we comb each lock. */
export function createGuideCurls(id: GroveGuideId, warmth: { value: number }, expression?: number[]) {
  const curls = new HairSculpt();
  const { hair, strand } = GUIDE_PALETTES[id];
  const ends: number[] = [];
  function lock(points: Point[], width: number, tint = hair, streak?: string, loose = .5, support?:Vector3) {
    const [x, y, z] = points[0], [tx, ty, tz] = points.at(-1)!;
    const weight = loose * Math.min(1, 4 * Math.hypot(x - tx, y - ty, z - tz));
    curls.lock(points, width, tint, .55, support, streak,
      t => ends.push(MathUtils.smoothstep(t, .44, 1) * weight));
  }
  const sideCurl = (s: number, drop: number, size: number, dye = hair) => {
    lock([[s * .087, .312, .123], [s * .142, .281, .123], [s * .164, .238, .086],
      [s * .156, .191, .084], [s * .173, .158 - drop, .08], [s * .201, .168 - drop, .046]],
      size, dye, strand, .98);
    lock([[s * .116, .276, .127], [s * .142, .251, .121], [s * .15, .21, .099],
      [s * .146, .181 - drop, .089], [s * .16, .144 - drop, .079]], .008, strand, undefined, 1);
  };
  // Part and tuck the hair differently under each hat. A moving wave can
  // break the silhouette at the nape, but the roots always stay pinned.
  function nape(sweep:number, depth:number, tint:string) {
    const capped=id==='tavi'||id==='rowan';
    const silver=id==='sable';
    for (let i=-4;i<=4;i++) {
      const q=i/4, bend=Math.sin(i*2.4+1.3), start=(silver?.22:.54)+.24*q*q;
      const end=depth-.47*q*q+.081*bend, span=end-start;
      const row = Array.from({length:9},(_,j):Point=>{
        const t=j/8, p=start+t*span;
        const turn = sweep*(.15-.36*t+.24*Math.sin(t*5.9+.43*q)+.28*t**5);
        const a=Math.PI+q*1.27+turn*(1-.46*q*q)+.086*bend*Math.sin(t*4.5);
        const roll=.073*Math.exp(-61*(t-.83)**2);
        const tuck=capped ? .154*(1-MathUtils.smoothstep(p,1.21,1.59)) : 0;
        const r=Math.sin(p)*(.93+.146*Math.sin(t*2.68)+roll-.141*t**8-tuck);
        return [.181*Math.sin(a)*r,.214+.217*Math.cos(p)+.008*bend*Math.sin(4*t),-.002+.188*Math.cos(a)*r];
      });
      lock(row,.041+.004*bend,i%3 ? hair : tint,strand,.14);
    }
  }
  // Spiral from the outer edge of a pinned bun to its heart. The lock
  // frames follow the knot itself instead of the much larger scalp.
  function coil(center:Vector3, radii:Point, n:number, spin:number, dye:string) {
    for(let i=0;i<n;i++){
      const twist=Array.from({length:8},(_,j):Point=>{
        const t=j/7, p=1.71-1.65*t, a=i*2*Math.PI/n+spin*t*(1+.13*t);
        const r=Math.sin(p)*(1+.033*Math.cos(i*3+t*6));
        return [center.x+radii[0]*r*Math.sin(a),center.y+radii[1]*r*Math.cos(a),
          center.z-radii[2]*Math.cos(p)-.009*Math.sin(Math.PI*t)];
      });
      lock(twist,radii[0]*.36,i%2?hair:dye,strand,0,center);
    }
  }
  if (id === 'juniper') {
    nape(.53,2.48,'#a48977');
    coil(new Vector3(.012,.208,-.177),[.099,.076,.064],7,1.27,'#b0957a');
    for (const s of [-1, 1]) {
      sideCurl(s, s < 0 ? .022 : .004, .025, '#ac927f');
      for (let i=0;i<3;i++) {
        const d=i*.032;
        lock([[s*.112,.343,.058-d],[s*.159,.281,.044-d],[s*(.174-.1*d),.231,.01-d],
          [s*(.181-.3*d),.204-d*.29,-.06-d],[s*(.14-.67*d),.159-d*.21,-.123-d*.6],
          [s*.091,.17,-.175],[s*.058,.183,-.19]], .023, i===1 ? '#a98e78':hair,'#e1c7ae',.08);
      }
      lock([[s*.112,.356,.063],[s*.166,.299,.084],[s*.179,.247,.057],
        [s*.169,.219,.052],[s*.161,.19,.058],[s*.172,.172,.046]],.012,'#b6957b','#edd9bd',.5);
    }
    lock([[.061,.345,.116], [.041,.304,.17], [-.022,.288,.187], [-.084,.297,.164], [-.132,.261,.12]], .022, '#b39a87', '#f3ddbf');
    lock([[.058,.329,.132], [.034,.286,.169], [-.011,.277,.178], [-.055,.288,.156]], .011, '#ccb6a3');
  } else if (id === 'ferrin') {
    nape(1.18,2.55,'#ae562d');
    // A low side part, swept over a cowlick. Keep the crown's silhouette
    // irregular and tuck the ends back towards the scalp.
    for (let i = 1; i < 11; i++) {
      const a = i * Math.PI / 5.5, lift = .022 * Math.sin(a * 3 + .5);
      const r = (t: number, radius: number, y: number): Point =>
        [Math.sin(a+t)*radius, y, Math.cos(a+t)*radius];
      lock([[.023,.435,-.009],r(-.86,.071,.462 + lift*.44),r(-.6,.127,.429 + lift*.56),
        r(-.28,.171,.366 + lift),r(.06,.193,.289 + lift),
        r(.37,.199,.277 + lift), r(.58,.196,.303 + lift),r(.67,.154,.316+lift)],
        .041, i%2 ? '#944c2e' : '#a4532e', '#d68544', .47);
    }
    lock([[-.031,.431,-.048],[-.021,.477,-.036],[.025,.483,.021],[.072,.458,.051],
      [.081,.422,.066]],.027,'#a85329','#df8b48',.23);
    lock([[.05,.447,.025],[.009,.49,.009],[-.029,.491,-.013],[-.044,.472,-.044],
      [-.04,.456,-.052]],.012,'#b56331','#ec9b59',.64);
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
      // Long plum waves meet the braid over Mira's right shoulder.
      const mass = new Vector3(.025,.198,-.12);
      for (let i=-4;i<=4;i++) {
        const q=i/4;
        const waves=Array.from({length:9},(_,j):Point=>{
          const t=j/8, p=.14+t*(2.78-.46*q*q), r=Math.sin(p);
          const a=q*1.42+.89*t*t+.42*Math.sin(5*t+.5*q)-.23;
          return [
            mass.x+.157*r*Math.sin(a)+.019*t**3,
            mass.y+.213*Math.cos(p),
            mass.z-.099*r*Math.cos(a)+.09*t**6+.008*Math.sin(7*t+i),
          ];
        });
        lock(waves,.035+.004*Math.cos(3*i),i%2?hair:'#47354d',
          i%3 ? '#624465':'#704a6e',.08,mass);
      }
      for (const s of [-1,1]) for (let i=0;i<3;i++) {
        const d=i*.034, p=(x:number,y:number,z:number):Point=>[s*x,y,z];
        lock([p(.015,.404,.037-d*.41),p(.082,.398,.036-d),p(.146,.333,.027-d),
          p(.174,.273,.004-d),p(.177,.211,-.052-d),p(.139,.164,-.111-d),
          p(.09,.156,-.15-d)],.03,i===1?'#45344b':hair,'#705275',.05);
      }
      // Tuck the end of the side sweep under the braid.
      lock([[.08,.115,-.169],[.117,.099,-.192],[.153,.129,-.181],[.174,.148,-.141],
        [.171,.156,-.088],[.148,.121,-.046]],.021,hair,'#77517a',.1,mass);
      // Over-under arcs crossing a narrow braided core. Keep each crossing
      // clear of the chin when the keeper turns to listen.
      for (const s of [-1,1]) for(let i=0;i<4;i++) {
        const weft=Array.from({length:6},(_,j):Point=>{
          const u=j/5, t=.033+i*.205+(s>0 ? .097 : 0)+.247*u;
          const turn=.94+.2*Math.cos(2*t);
          return [.128+.026*Math.sin(t*2.5)+.021*s*Math.sin(Math.PI*(u-.19))*turn,
            .178-.285*t,-.038+.164*t+.023*turn*Math.sin(Math.PI*(u+.12))];
        });
        lock(weft,.018,i%2?hair:'#48344c','#765171',0,new Vector3(.147,.037,.044));
      }
      lock([[.046,.366,.166], [-.023,.34,.206], [-.083,.286,.164], [-.129,.282,.131],
        [-.155,.263,.067]], .023,'#49384c','#805e84');
      lock([[.141,.276,.083],[.151,.225,.103],[.149,.151,.084],[.167,.127,.057],
        [.174,.144,.038]],.014,'#432f4a','#795574');
    } else {
      nape(-.6,2.49,'#5d362b');
      coil(new Vector3(-.027,.27,-.151),[.126,.129,.11],8,-1.79,'#653929');
      for (const s of [-1,1]) {
        const p = (x:number,y:number,z:number):Point=>[s*x,y,z];
        lock([p(.016,.388,.025),p(.043,.431,.017),p(.094,.409,-.04),
          p(.121,.365,-.099),p(.112,.327,-.149),p(.091,.299,-.184),
          p(.055,.27,-.189)],.034,hair,'#9e6242',.07);
        lock([p(.011,.391,.054),p(.036,.429,.032),p(.021,.429,-.059),
          p(.038,.397,-.118),p(.056,.343,-.17)],.031,'#59332a','#8c553d',.08);
        for(let j=0;j<3;j++){
          const d=j*.023;
          lock([p(.017,.396,.092-d),p(.087,.381,.124-d*1.4),p(.157,.318,.105-d*1.3),
            p(.176,.254,.061-d*1.4),p(.183,.229,.002-d*1.5),p(.168,.223,-.077-d*.87),
            p(.131,.247,-.14-d*.61),p(.082,.269,-.15)],.028,j===1?'#613b2e':hair,strand,.06);
        }
        lock([p(.077,.363,.091),p(.143,.328,.127),p(.178,.266,.085),
          p(.156,.214,.071),p(.145,.192,.085),p(.159,.171,.066)],
          .012,'#6f402b','#b36c3c',.73);
      }
      lock([[-.077,.36,.148],[-.033,.31,.174],[.02,.294,.192],[.052,.313,.178],[.032,.334,.164]],.018,hair,strand);
    }
  } else if (id === 'sable') {
    // Silver waves grow from the part and turn over the brow. Tuck their
    // roots under the hairline rather than stacking exposed horizontal cuts.
    for (let i = 0; i < 4; i++) {
      const t = i/3;
      lock([[.066,.336,.087-.109*t],[.089,.394,.111-.114*t],
        [.05,.439+.014*t,.109-.139*t],[-.045,.434+.003*t,.091-.137*t],
        [-.132,.362-.009*t,.106-.14*t],[-.172,.271+.018*t,.052-.13*t],
        [-.167,.226+.047*t,.024-.117*t]],
        .039,i%2 ? '#777170' : '#85817d',i===1 ? '#c6bcaa' : undefined,.18);
    }
    lock([[.062,.364,.098],[.075,.392,.136],[.025,.387,.168],[-.065,.344,.166],
      [-.132,.286,.126],[-.161,.228,.075]],.038,'#817b76','#b0aa9f',.22);
    lock([[.062,.36,.128],[.04,.348,.172],[-.032,.321,.182],
      [-.102,.293,.151],[-.143,.236,.109]],.021,'#696464',strand,.32);
    lock([[.076,.342,.116],[.054,.343,.156],[.008,.313,.177],
      [-.043,.303,.175],[-.103,.287,.144],[-.138,.267,.108]],
      .023,'#7c7571','#b5ada2',.16);
    lock([[.075,.343,.111],[.062,.308,.146],[.088,.282,.142],
      [.129,.264,.117],[.151,.236,.096]],.019,'#6c6766',strand,.11);
    lock([[.051,.378,.122],[.089,.413,.101],[.036,.451,.088],[-.033,.454,.074],
      [-.099,.429,.071],[-.118,.402,.093]],.012,'#9c958c',undefined,.36);
    lock([[.069,.364,.104],[.114,.367,.135],[.143,.326,.113],[.173,.261,.067],
      [.17,.213,.029],[.15,.188,.043]],.034,'#787370',strand,.14);
    nape(.88,2.28,'#716e6e');
    for (const s of [-1,1]) {
      const p=(x:number,y:number,z:number):Point=>[x*s,y,z];
      lock([p(.009,.427,.014),p(.066,.424,-.06),p(.089,.395,-.109),p(.092,.351,-.143),
        p(.123,.29,-.145),p(.159,.251,-.104),p(.163,.26,-.078)],.036,'#797574',strand,.13);
      lock([p(.02,.422,-.044),p(.008,.41,-.097),p(.035,.374,-.142),
        p(.079,.336,-.151),p(.113,.29,-.132)],.027,'#85807b',strand,.12);
    }
    for(let i=0;i<3;i++){
      const d=.044*i;
      lock([[.047,.369,.09-d],[.097,.402,.087-d],[.149,.356,.053-d],[.173,.307,.04-d],
        [.184,.239,.019-d],[.166,.187,-.034-d],[.145,.185,-.063-d]],.03,
      i===1?'#87807a':'#7b7570',strand,.08);
    }
    lock([[-.012,.05,.117],[-.008,.039,.151],[.002,.017,.164],
      [.008,-.009,.15],[-.005,-.021,.135],[-.018,-.007,.13]],.022,'#6d6764','#b1a59a',.06);
    for (const s of [-1,1]) {
      const p = (x: number,y: number,z: number): Point => [s*x,y,z];
      lock([p(.079,.317,.125),p(.148,.294,.127),p(.17,.239,.074),p(.151,.171,.072),
        p(.14,.13,.083),p(.123,.114,.096)],.025,'#757373',undefined,.05);
      lock([p(.132,.309,.093),p(.167,.267,.085),p(.177,.211,.058),
        p(.15,.168,.067),p(.135,.13,.093),p(.12,.111,.101)],.011,'#928980','#d9c7b4',.09);
      // A swept moustache curls away from the corners of the mouth so the
      // old keeper's smile stays readable even as the lips round for speech.
      lock([p(.002,.107,.146),p(.017,.115,.15),p(.043,.112,.153),p(.068,.096,.143),
        p(.084,.093,.139),p(.096,.1,.134),p(.094,.108,.13)],.011,'#938a81','#d9c6aa',.025);
      lock([p(.008,.107,.146),p(.028,.107,.153),p(.049,.1,.15),p(.064,.088,.147),
        p(.085,.084,.143),p(.092,.091,.14)],.006,'#7f7872',undefined,.025);
      // Stagger the ends of the beard. Each wave joins the one below.
      for (let i = 0; i < 4; i++) {
        const a = .107 + i*.313;
        const y = .085*(1-Math.cos(a)) + .004*Math.sin(i*2.9+s);
        const point = (r: number, lift: number, t: number): Point =>
          p(Math.sin(a+t)*r, y+lift, Math.cos(a+t)*r+.011);
        lock([point(.105,.054,-.09),point(.142,.039,-.062),point(.148,.016,.038),
          point(.142,-.009,.046),point(.127,-.023,-.094),point(.099,-.015,-.168)],
          i===0 ? .022 : .026, i%2 ? '#66625f' : '#736f6a', i%2 ? '#9f9487' : undefined,.07);
      }
      lock([p(.136,.139,.062),p(.135,.098,.084),p(.12,.063,.114),p(.092,.043,.144),
        p(.069,.018,.16),p(.08,.004,.147)],.021,'#88837b','#afa697',.07);
    }
  } else if (id === 'rowan') {
    nape(-1.1,2.55,'#483b37');
    for (const s of [-1,1]) for (let j=0;j<3;j++) {
      const z = .08-j*.061;
      lock([[s*.131,.313,z],[s*.163,.259,z+.012],[s*.174,.211+j*.004,z],
        [s*.167,.18+j*.009,z-.024],[s*.156,.189+j*.008,z-.044],[s*.155,.221,z-.035]],
        .021, hair, strand,.36);
    }
    lock([[-.084,.312,.124],[-.12,.268,.142],[-.121,.227,.123],[-.135,.22,.102]],.016,hair,strand,.83);
    lock([[.076,.302,.135],[.028,.28,.174],[-.036,.275,.176],[-.093,.263,.159],
      [-.111,.235,.133],[-.101,.222,.139]],.017,hair,'#6e503e',.59);
  } else {
    const aviator = id === 'tavi';
    if (aviator) nape(.92,2.48,'#49342d');
    for (const s of [-1,1]) {
      const side = aviator ? .172 : .157;
      lock([[s*.057,.32,.135],[s*.124,.274,.145],[s*side,.231,.092],
        [s*.148,.168,.072],[s*.17, aviator?.146:.107,.056],[s*.182,aviator?.163:.116,.027]],
        .023,hair,strand,.72);
      if (!aviator) lock([[s*.086,.271,.112],[s*.135,.207,.099],[s*.156,.142,.074],
        [s*.137,.112,.085],[s*.128,.129,.084]],.016,'#4e3c49','#a78681',.73);
      if (!aviator) lock([[s*.106,.313,.128],[s*.144,.245,.112],[s*.163,.189,.081],
        [s*.146,.139,.092],[s*.161,.108,.082],[s*.169,.112,.07]],.008,
        '#65505d','#b29086',.86);
    }
    lock([[-.074,.312,.147],[-.04,.296,.179],[.018,.278,.177],[.07,.293,.152]],
      .019,hair,strand,.15);
  }

  const sprig = pressFlowers(curls, id);
  const paint = characterPaint('hair',warmth);
  if (id === 'sable') paint.userData.pose = expression;
  const mesh = curls.finish(id + '-loose-locks',paint,true);
  const displacements = new Float32Array(curls.vertexCount*3);
  ends.forEach((free, i) => displacements.set([free*.011, free*.004, free*-.003], i*3));
  sprig.weights.forEach((t,i) => displacements.set([.012*t,.003*t,-.01*t], (i+sprig.start)*3));
  mesh.geometry.morphTargetsRelative = true;
  mesh.geometry.morphAttributes.position = [new Float32BufferAttribute(displacements,3)];
  mesh.updateMorphTargets();
  return mesh;
}
