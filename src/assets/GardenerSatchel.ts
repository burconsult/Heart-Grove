import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, MathUtils, Matrix4,
  Mesh, MeshStandardMaterial, Vector3,
} from 'three';
import type { TravelLoads } from './TravellingCloth';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import { sewMotif } from './WardrobeMotifs';
import { sculptDetail } from '../render/SculptDetail';

// A small, ridged brass boss with a hammered edge on the punched leather.
function pressStud(g: GroveFigureSculpt, x:number, y:number, z:number, r:number) {
  g.oval([x,y,z],[r,r,r*.41],'#905326');
  g.oval([x,y+.0008,z-r*.28],[r*.8,r*.8,r*.36],'#e3af5c');
}

function burnish(material: MeshStandardMaterial) {
  const leather = material.clone();
  const compile = material.onBeforeCompile;
  leather.customProgramCacheKey = () => 'botanist-leather';
  leather.onBeforeCompile = function(shader,renderer) {
    compile.call(this,shader,renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      float brass = smoothstep(.18,.34,vColor.g)*smoothstep(.39,.65,vColor.r);
      vec3 hide = vPaint*vec3(177.,223.,193.);
      float wear = sin(hide.x+1.7*sin(hide.y))*sin(hide.y+hide.z);
      float grain = cos(4.*hide.x + 1.7*sin(3.9*hide.z)) * sin(6.*hide.y + wear*2.);
      float fine = 1.-smoothstep(.09,.86,length(fwidth(hide)));
      // The rubbed peaks of the leather develop a smoother finish.
      roughnessFactor = mix(.65-fine*(.084*wear+.053*grain),.374,brass);
    `).replace('#include <opaque_fragment>', `
      float occlusion = smoothstep(-.043,-.015,vPaint.y)*(1.-smoothstep(-.016,.006,vPaint.y));
      float satin = pow(shine,19.);
      outgoingLight *= 1.+fine*(.161*grain+.083*wear) - occlusion*.24*(1.-brass);
      outgoingLight += vec3(.43,.28,.095)*brass*(.24+1.39*sunFlux*satin+.51*skyReturn);
      outgoingLight += vec3(.17,.107,.063)*(.32+.56*rimPower)*(rim+sunFlux*satin);
      #include <opaque_fragment>
    `);
  };
  return leather;
}

// The upper part of the leather sling is sewn to the waistcoat. Two short
// articulated tails join its ends to the actual brass loops as the load sways.
function slingEnds(bag: Group) {
  const rows=8, width=7;
  const colors:number[]=[], indices:number[]=[];
  const span=[-1,-.81,-.59,0,.59,.81,1];
  const dyes=['#502e20','#b0804f','#765039','#825637','#735038','#c3905c','#42281c'];
  const straps=[
    {anchor:new Vector3(.114,.115,-.173),loop:new Vector3(-.107,.138,.064)},
    {anchor:new Vector3(.181,.125,.014),loop:new Vector3(.107,.138,.064)},
  ];
  for(let i=0; i<2; i++) for(let r=0; r<=rows; r++) {
    for (let j=0; j<width; j++) {
      const c=new Color(dyes[j]);
      colors.push(c.r,c.g,c.b);
      if(!j||!r) continue;
      const a=colors.length/3-1;
      indices.push(a-width-1,a-width,a,a-width-1,a,a-1);
    }
  }
  const g=new BufferGeometry();
  const p=new Float32BufferAttribute(new Float32Array(colors.length),3);
  g.setAttribute('position',p);
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  const ends=new Mesh(g,new MeshStandardMaterial({vertexColors:true,roughness:.81,side:DoubleSide}));
  ends.name='Leather sling returns';
  ends.frustumCulled=false;
  bag.add(ends);
  const inv=new Matrix4(), start=new Vector3();
  function update() {
    bag.updateMatrix();
    inv.copy(bag.matrix).invert();
    let k=0;
    for(const {anchor,loop} of straps) {
      start.copy(anchor).applyMatrix4(inv);
      for(let r=0; r<=rows; r++) {
        const t=r/rows, slack=4*t*(1-t);
        // Take the forward return around the inside of the waist before
        // it turns out to the ring, under the overhang of the flap.
        const tucked=loop.x>0 ? .12*slack*t : 0;
        const x=MathUtils.lerp(start.x,loop.x,t)-tucked;
        const y=MathUtils.lerp(start.y,loop.y,t)+.012*slack;
        const z=MathUtils.lerp(start.z,loop.z,t)+.006*slack+.18*tucked;
        for(const s of span) {
          p.setXYZ(k++,x+.012*s*t,y+.014*s*(1-t)-.003*s*s,z-.004*(1-s*s));
        }
      }
    }
    p.needsUpdate=true;
    g.computeVertexNormals();
  }
  update();
  return update;
}

/** The journal squares the back of the bag; the unsupported front bellies out below it. */
function satchelCase(leather: GroveFigureSculpt) {
  const contour = [
    [-0.92, -0.68], [-0.74, -0.97], [0, -1], [0.77, -0.97], [0.96, -0.66],
    [1, 0.06], [0.92, 0.79], [0.69, 0.94], [-0.69, 0.94], [-0.97, 0.68], [-1, -0.08],
  ];
  const rings = [
    [-0.165, 0.098, 0.051], [-0.157, 0.120, 0.072], [-0.131, 0.139, 0.084],
    [-0.070, 0.142, 0.091], [0.020, 0.132, 0.085], [0.090, 0.126, 0.071], [0.118, 0.122, 0.060],
  ];
  const positions: number[] = [], indices: number[] = [], dyes: number[] = [];
  for (const [row, [y, width, depth]] of rings.entries()) {
    for (const [i, [x, z]] of contour.entries()) {
      const drop = 0.028 * (1 - x * x) * Math.max(0, -z) * ((y + 0.17) / 0.29);
      const lean = 0.013 * (0.118 - y) / 0.283;
      positions.push(x * width + lean, y + 0.007 * x - drop, z * depth);
      // Burnish the curved gussets. Both straps shade the oiled leather
      // while the lower roll and the lip under the flap stay dark.
      const worn = [.46,.89,1.18,1.03,.7,.78,.62][row]*(1+.13*x-.1*z);
      dyes.push(worn,worn*.98,worn*.92);
      if (!row) continue;
      const a = (row - 1) * contour.length + i;
      const b = (row - 1) * contour.length + (i + 1) % contour.length;
      indices.push(a, a + contour.length, b, b, a + contour.length, b + contour.length);
    }
  }
  // Fan the floor inward. The field journal and flap cover the open mouth.
  for (let i = 1; i < contour.length - 1; i++) indices.push(0, i, i + 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color',new Float32BufferAttribute(dyes,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  leather.append(geometry, '#915c39');
}

/** A field bag with an articulated spray of pressed flowers; its pivot is the top of its sling. */
export function createBotanistSatchel(material: MeshStandardMaterial) {
  const leather = new GroveFigureSculpt();
  satchelCase(leather);
  // The dark lining sits below the journal and stops the open mouth showing through to the cloak.
  leather.fabric([
    [[-0.111, 0.095, -0.037], [0, 0.076, -0.053], [0.114, 0.102, -0.033]],
    [[-0.116, 0.100, 0.007], [0, 0.079, 0.004], [0.116, 0.104, 0.007]],
    [[-0.109, 0.103, 0.039], [0, 0.092, 0.052], [0.110, 0.108, 0.041]],
  ], '#513b2f');
  // A little bound field journal follows the flat back of the bag.
  leather.fabric([
    [[-0.099, 0.10, 0.04], [0.098, 0.101, 0.041]], [[-0.104, 0.142, 0.031], [0.092, 0.135, 0.034]],
    [[-0.104, 0.146, 0.018], [0.092, 0.139, 0.018]], [[-0.104, 0.139, 0.004], [0.092, 0.133, 0.003]],
  ], '#d8c69c');
  leather.stroke([[-0.102, 0.146, 0.033], [-0.01, 0.145, 0.034], [0.094, 0.139, 0.036]], 0.0045, '#5e7969');
  // Cover, folded corner and alternating edges of the hand-bound pages.
  leather.fabric([
    [[-.108,.102,.003],[.104,.098,.004]],
    [[-.107,.152,.002],[.099,.145,.002]],
    [[-.107,.153,.008],[.099,.146,.008]],
    [[-.103,.125,.009],[.097,.12,.008]],
  ],'#466c62');
  for (const [i,z] of [.013,.019,.026].entries()) {
    leather.stroke([[-.101,.146,z],[-.042,.147-i*.001,z],[.092,.14,z]],.0012,i%2 ? '#97754e' : '#ffeecc');
  }
  leather.fabric([
    [[.068,.137,.016],[.083,.137,.016]],
    [[.066,.168,.014],[.081,.167,.014]],
    [[.064,.183,-.003],[.079,.179,-.003]],
  ],'#be4c31');
  for (const x of [-0.107, 0.107]) {
    leather.stroke([[x, 0.065, 0.064], [x, 0.128, 0.077], [x, 0.138, 0.054], [x, 0.114, 0.036]], 0.012, '#593c2e');
    leather.stroke([[x-.014,.111,.052],[x-.015,.14,.062],[x,.146,.063],
      [x+.016,.139,.063],[x+.013,.115,.054],[x-.014,.111,.052]],.004,'#ebba6a');
  }
  // Round the fold over the journal, then roll the cut edge back under the flap.
  const flap: Point[][] = [
    [[-0.119, 0.10, -0.016], [-0.063, 0.113, -0.031], [0, 0.116, -0.033], [0.060, 0.12, -0.030], [0.108, 0.12, -0.016]],
    [[-0.125, 0.117, -0.043], [-0.062, 0.122, -0.066], [0, 0.121, -0.071], [0.059, 0.124, -0.065], [0.109, 0.122, -0.044]],
    [[-0.126, 0.081, -0.071], [-0.066, 0.075, -0.096], [0, 0.075, -0.102], [0.059, 0.080, -0.099], [0.110, 0.082, -0.076]],
    [[-0.121, 0.021, -0.080], [-0.062, -0.001, -0.099], [0, -0.008, -0.104], [0.056, -0.003, -0.098], [0.103, 0.022, -0.081]],
    [[-0.114, 0.011, -0.080], [-0.061, -0.009, -0.099], [0, -0.015, -0.104], [0.055, -0.011, -0.098], [0.098, 0.013, -0.081]],
  ];
  leather.fabric(flap, '#a56a3a');
  const lip = flap[flap.length - 1];
  leather.fabric([lip, lip.map(([x, y, z]) => [x, y - 0.003, z + 0.007])], '#694228');
  leather.stroke(lip, 0.0042, '#955d36');
  leather.stroke(flap[3], 0.0016, '#d0a675');
  // A line of saddle stitching sewn between the folded edge and the piping.
  for(let i=0; i<4; i++){
    const a=flap[3][i], b=flap[3][i+1];
    const loop=(t:number,h:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+h,
      a[2]+(b[2]-a[2])*t-.0028];
    for(let j=0;j<5;j++) {
      const t=(j+.12)/5;
      leather.fabric([[loop(t,.003),loop(t,.005)],[loop(t+.13,.0038),loop(t+.13,.006)]],'#efba7a');
    }
  }
  for (const x of [-0.083, 0.061]) {
    const z = x < 0 ? -0.096 : -0.101;
    leather.fabric([
      [[x-.013,.059,z-.002],[x+.013,.059,z-.002]],
      [[x-.015,.086,z+.003],[x+.015,.086,z+.003]],
      [[x-.013,.122,-.066],[x+.013,.122,-.066]],
    ],'#6e4027');
    pressStud(leather,x,.046,z-.013,.0055);
    leather.fabric([
      [[x - 0.013, 0.064, z], [x + 0.013, 0.064, z]], [[x - 0.012, 0.001, z - 0.009], [x + 0.012, 0.001, z - 0.009]],
      [[x - 0.012, -0.065, z - 0.006], [x + 0.012, -0.064, z - 0.006]], [[x - 0.007, -0.078, z], [x + 0.006, -0.079, z]],
    ], '#613c29');
    leather.stroke([[x - 0.016, -0.024, z - 0.012], [x - 0.015, -0.012, z - 0.014], [x + 0.014, -0.012, z - 0.014],
      [x + 0.016, -0.015, z - 0.014], [x + 0.015, -0.035, z - 0.012], [x - 0.014, -0.035, z - 0.012],
      [x - 0.016, -0.030, z - 0.012], [x - 0.016, -0.024, z - 0.012]], 0.0042, '#deb56b');
    leather.stroke([[x, -0.034, z - 0.014], [x, -0.026, z - 0.018], [x, -0.020, z - 0.015]], 0.0026, '#edc57c');
    for(const y of [-.049,-.063])leather.oval([x,y,z-.01],[.0027,.0034,.0017],'#2f2321');
    // Turn up the keeper loops over each strap and add a raised wet edge.
    leather.fabric([
      [[x-.015,-.056,z-.006],[x,-.056,z-.014],[x+.015,-.056,z-.006]],
      [[x-.015,-.044,z-.007],[x,-.044,z-.015],[x+.015,-.044,z-.007]],
    ],'#b17743');
    for (const side of [-1,1]) leather.fabric([
      [[x+side*.009,.039,z-.005],[x+side*.0105,.039,z-.005]],
      [[x+side*.009,.003,z-.011],[x+side*.0105,.003,z-.011]],
      [[x+side*.009,-.011,z-.011],[x+side*.0105,-.011,z-.011]],
    ],'#bf864a');
  }
  // A pressed bronze sprig sits between the two buckles.
  sewMotif(leather, 'sprig', (u, v) => [.032-u*.09,.005+v*.058,-.107+(u-.48)**2*.009],
    { stem: '#d19e62', leaf: '#f5c079', bloom: '#fae0a3' });
  for (const side of [-1,1]) {
    const x = -.01+side*.027;
    pressStud(leather,x,.054,-.105,.0038);
    leather.stroke([[x,.06,-.103],[-.01+side*.016,.068,-.104],[-.01+side*.001,.08,-.102]],.0017,'#c78943');
  }
  // The full front bows outward behind the two buckles. Welt the lower
  // corners to bear the weight of the journal and shade the gusset seams.
  for (const side of [-1,1]) {
    const q=(x:number,y:number,z:number):Point=>[.01+side*x,y,z];
    leather.fabric([
      [q(.125,-.084,-.068),q(.1,-.098,-.088),q(.045,-.132,-.087)],
      [q(.134,-.118,-.058),q(.097,-.142,-.084),q(.043,-.148,-.085)],
      [q(.097,-.145,-.06),q(.078,-.153,-.068),q(.041,-.159,-.075)],
    ],'#5e3727');
    leather.stroke([q(.126,-.089,-.071),q(.095,-.113,-.093),q(.044,-.142,-.088)],.0016,'#d0955d');
    pressStud(leather,.01+side*.091,-.125,-.091,.0061);
  }
  leather.stroke([[-.082,-.082,-.094],[-.036,-.1,-.096],[.014,-.106,-.097],
    [.049,-.097,-.096],[.09,-.082,-.093]],.0022,'#a66c42');
  // A folded seed packet sticks out of the side pocket. A dark gusset
  // closes the gap between its rolled lip and the body of the bag.
  const pocket: Point[][] = [
    [[0.125, -0.115, -0.060], [0.144, -0.128, -0.032], [0.149, -0.132, 0.010], [0.128, -0.108, 0.043]],
    [[0.134, -0.069, -0.068], [0.165, -0.069, -0.040], [0.164, -0.066, 0.020], [0.137, -0.058, 0.052]],
    [[0.128, 0.047, -0.063], [0.157, 0.046, -0.038], [0.151, 0.047, 0.026], [0.125, 0.062, 0.055]],
  ];
  leather.fabric(pocket, '#835432');
  leather.stroke(pocket[2], 0.0044, '#bd8955');
  leather.fabric([pocket[2],pocket[2].map(([x,y,z])=>[x-.037,y-.021,z])],'#4d3024');
  leather.fabric([
    [[.136,.033,-.036],[.138,.034,.031]],[[.14,.104,-.039],[.142,.096,.032]],
    [[.129,.11,-.039],[.131,.103,.032]],[[.109,.08,-.033],[.108,.08,.028]],
  ],'#eaca8a');
  leather.fabric([
    [[.143,.071,-.038],[.145,.065,.032]],[[.143,.084,-.038],[.144,.077,.032]],
  ],'#6d8d57');
  leather.oval([.162,.011,-.007],[.003,.009,.008],'#eac382');
  // One side pocket holds the wax-sealed packet and the florist's pencil.
  leather.oval([.145,.077,-.004],[.0035,.014,.014],'#aa4630');
  leather.oval([.149,.077,-.004],[.0018,.007,.008],'#e9914a');
  leather.limb([.125,.033,.038],[.128,.155,.042],.0058,.0059,'#476258');
  leather.limb([.128,.152,.042],[.128,.172,.042],.006,.001,'#dfbd78');
  leather.oval([.128,.171,.042],[.0016,.0036,.0016],'#302524');
  // The opposite gusset pinches at the mouth and opens across the loaded base.
  leather.stroke([[-0.115, 0.092, 0.035], [-0.125, 0.049, 0.050], [-0.128, -0.063, 0.061],
    [-0.126, -0.120, 0.048], [-0.121, -0.136, 0.007], [-0.113, -0.128, -0.050],
    [-0.115, -0.051, -0.069], [-0.125, 0.040, -0.050], [-0.117, 0.090, -0.038]], 0.0032, '#9e704a');
  leather.stroke([[-0.097, -0.134, -0.059], [-0.049, -0.149, -0.079], [0.062, -0.146, -0.082], [0.125, -0.125, -0.053]], 0.0032, '#aa7b51');
  const body = leather.finish('Oiled leather specimen satchel', burnish(material));
  sculptDetail(body,.018);
  const posy = new GroveFigureSculpt();
  // A handful of oxeyes turns in different directions. Each spoon-shaped ray catches
  // light across its crease and keeps the silhouette of a daisy at gameplay distance.
  const blossoms = [
    [-.044,.203,-.075,.053],[.065,.198,-.063,.048],
    [-.096,.265,-.05,.038],[.022,.26,-.034,.034],
    [-.121,.164,-.061,.028],[.127,.174,-.038,.025],
  ];
  const cutEnds: number[] = [];
  for (const [i, [x, y, z, radius]] of blossoms.entries()) {
    const stem: Point = [x * 0.45, 0.101, -0.012];
    posy.stroke([stem, [x * 0.58, 0.131, -0.021], [x * 0.80, y - 0.023, z + 0.012], [x, y, z]], 0.0025, '#66754a');
    const side=x<0 ? -1 : 1;
    for (const dir of [-1,1]) {
      const a=dir*side, h=y-.048+(dir>0 ? .008 : -.014);
      const r=x*.765;
      posy.fabric([
        [[r,h,z+.009],[r+a*.001,h,z+.011],[r+a*.003,h,z+.009]],
        [[r+a*.014,h+.022,z],[r+a*.023,h+.017,z-.009],[r+a*.031,h+.008,z]],
        [[r+a*.037,h+.031,z-.006],[r+a*.039,h+.03,z-.009],[r+a*.038,h+.028,z-.006]],
      ], dir>0 ? '#899753' : '#51745a');
    }
    const azimuth = Math.PI - .42 + x * 6.8, tilt = .19 + (i % 3) * .24;
    const ax = Math.cos(azimuth), az = Math.sin(azimuth), cy = Math.cos(tilt), sy = Math.sin(tilt);
    for (let petal = 0; petal < 9; petal++) {
      const a = i * 0.59 + petal * Math.PI * 2 / 9;
      const sin = Math.sin(a), cos = Math.cos(a);
      const surface = (length: number, width: number, curl: number): Point => {
        const h = (sin * length + cos * width) * radius;
        const v = (cos * length - sin * width) * radius;
        return [x + ax * h + az * sy * v - az * cy * curl * radius,
        y + cy * v + sy * curl * radius,
        z + az * h - ax * sy * v + ax * cy * curl * radius];
      };
      posy.fabric([
        [surface(0.15, -0.05, 0), surface(0.14, 0, 0.02), surface(0.15, 0.05, 0)],
        [surface(.65,-.215,.19),surface(.66,0,.13),surface(.65,.215,.19)],
        [surface(.88,-.185,.105),surface(1.03,0,.14),surface(.88,.185,.105)],
      ], (i + petal) % 3 ? '#ffefd2' : '#fff9e9');
    }
    posy.oval([x, y + radius * sy * .05, z], [radius*.30,radius*.30,radius*.24], '#f1a32a', [-tilt, -azimuth, 0]);
    posy.oval([x-az*radius*.168,y+sy*radius*.218,z+ax*radius*.181],
      [radius*.182,radius*.159,radius*.135], '#ffdc78', [-tilt,-azimuth,0]);
    cutEnds.push(posy.indexCount);
  }
  const bouquet = posy.finish('Satchel oxeye daisies', material);
  // The first two are the traveller's own. Each restored garden adds a complete stem to the spray.
  function setBloomCount(count: number) {
    const restored = Math.max(0, Math.min(4, Math.floor(count) || 0));
    bouquet.geometry.setDrawRange(0, cutEnds[1 + restored]);
  }
  setBloomCount(0);
  // Each stem bends at the mouth of the journal. Offset the response of
  // the shorter stems so the whole spray never swings as one stiff card.
  const sprigs = bouquet.geometry;
  const p = sprigs.getAttribute('position');
  const bends = [new Float32Array(p.count*3),new Float32Array(p.count*3)];
  for(let i=0; i<p.count; i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const fall=MathUtils.smoothstep(y,.11,.258);
    bends[0][3*i]=fall*(.029+.075*x);
    bends[0][3*i+1]=-x*fall*.21;
    bends[1][3*i+2]=fall*(.024-.122*x);
    bends[1][3*i+1]=-z*fall*.14;
  }
  sprigs.morphTargetsRelative = true;
  sprigs.morphAttributes.position = bends.map(d => new Float32BufferAttribute(d,3));
  bouquet.updateMorphTargets();
  sprigs.computeBoundingSphere();
  const bag = new Group();
  bag.name = 'Botanist field bag';
  bag.position.set(0.236, -0.018, -0.135);
  const restingYaw = -0.70;
  bag.rotation.set(-0.032, restingYaw, 0.055,'YXZ');
  const sling = new Vector3(0,.125,.062);
  const pivot = sling.clone().applyQuaternion(bag.quaternion).add(bag.position);
  const offset = new Vector3();
  bag.add(body, bouquet);
  const slingEndsFollow = slingEnds(bag);
  return {
    bag,
    setBloomCount,
    animate(elapsed: number, loads: TravelLoads, reduced: boolean) {
      const { swing, turn, air, rise, bounce, stems }=loads;
      // Suspend the load from both strap loops, never the middle of the case.
      // A little outward lift keeps the hard book off the travelling hip.
      bag.rotation.set(-.032+.138*swing+.086*air+.132*rise,
        restingYaw+.078*swing-.09*turn+.14*air, .055-.106*swing+.087*air+.046*bounce);
      bag.position.copy(pivot).sub(offset.copy(sling).applyQuaternion(bag.quaternion));
      bag.position.y+=.012*bounce+.014*rise;
      // Let the sling out at rest. The loaded bag needs room for the
      // padded hip and the wool under it, even with a bent elbow.
      const room = 1 - MathUtils.smoothstep(air, .016, .34);
      bag.position.x+=.024*room-.01*air;
      // The arm's arc is broad even at a stroll. Slide the bag behind it
      // early, then let the trailing leather take up the remaining load.
      // Reduced motion keeps the book in a fixed travelling position. The
      // arm still makes a full stride even when cloth movement is muted.
      const stow=reduced ? .119 : .051*MathUtils.smoothstep(air,.012,.16)+.043*MathUtils.smoothstep(air,.12,.49);
      bag.position.z-=.016+.033*room+stow+.006*air+.028*Math.max(0,swing)+.01*Math.max(0,-turn)*air;
      slingEndsFollow();
      const breeze=reduced ? 0 : Math.sin(elapsed*2.5);
      bouquet.morphTargetInfluences![0]=stems*.76+.12*breeze;
      bouquet.morphTargetInfluences![1]=swing*.58-.21*rise-.14*breeze;
    },
  };
}
