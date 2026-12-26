import { BufferGeometry, Color, Float32BufferAttribute, MeshStandardMaterial, Vector3 } from 'three';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';

export const gardenerHandSkin = '#efab7d';

type DigitRing = [Point, number, number];

/** Elliptical knuckles and finger pads follow the curve from the palm to the nail. */
export function sculptDigit(hand: GroveFigureSculpt, rings: DigitRing[], pigment = gardenerHandSkin,
  across: Point = [1,0,0]) {
  const positions: number[] = [], indices: number[] = [], colors: number[] = [];
  const sides = 12, skin = new Color(pigment), nail = skin.clone().lerp(new Color('#f9c3ac'), .37);
  const flush = skin.clone().multiply(new Color().setRGB(1.06,.87,.83));
  const tone = new Color(), tangent = new Vector3(), width = new Vector3(), back = new Vector3();
  const xAxis = new Vector3(...across), center = new Vector3(), next = new Vector3(), vertex = new Vector3();
  for (const [i, [point, halfWidth, halfDepth]] of rings.entries()) {
    center.fromArray(point);
    tangent.fromArray(rings[Math.min(rings.length - 1, i + 1)][0])
      .sub(next.fromArray(rings[Math.max(0, i - 1)][0])).normalize();
    back.crossVectors(tangent, xAxis);
    if (back.lengthSq() < 1e-9) back.set(0,0,1).cross(tangent);
    back.normalize();
    width.crossVectors(back, tangent).normalize();
    for (let j = 0; j < sides; j++) {
      const a = 2 * Math.PI * j / sides, dorsal = Math.cos(a);
      const tip = i >= rings.length - 3;
      const cuticle = i === rings.length - 4;
      const bed = Math.max(0, (dorsal - .56) * 2.27);
      const arc = dorsal - .062 * Math.max(dorsal,0)**3;
      const pad = dorsal < 0 && tip ? 1.15 : 1;
      vertex.copy(center).addScaledVector(width, halfWidth * Math.sin(a))
        .addScaledVector(back, halfDepth * (arc*pad + (tip ? .062 : cuticle ? -.034 : 0)*bed));
      positions.push(vertex.x, vertex.y, vertex.z);
      tone.copy(skin).lerp(flush, tip || cuticle ? .7 : i===2 ? .53 : .1);
      if (tip) tone.lerp(nail,bed*(i===rings.length-1 ? .27 : 1));
      tone.multiplyScalar(i===0 ? .69 : i===1 ? .84 : cuticle ? 1-.17*bed : 1);
      colors.push(tone.r, tone.g, tone.b);
      if (i < rings.length - 1) {
        const l = i * sides + j, r = i * sides + (j + 1) % sides;
        indices.push(l, l + sides, r, r, l + sides, r + sides);
      }
    }
  }
  // Close both ends along their local tangent. In a wave the camera can
  // look directly into the last ring, including the thumb's small pad.
  for (const last of [false,true]) {
    const i = last ? rings.length-1 : 0;
    const [point,w] = rings[i];
    center.fromArray(point);
    tangent.copy(center).sub(next.fromArray(rings[last ? i-1 : 1][0])).setLength(w*.28);
    center.add(tangent);
    const pole = positions.length/3;
    positions.push(...center.toArray());
    colors.push(flush.r,flush.g,flush.b);
    for (let j=0; j<sides; j++) {
      const a = i*sides + j, b = i*sides + (j+1)%sides;
      if (last) indices.push(pole,b,a);
      else indices.push(pole,a,b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  hand.append(geometry, '#ffffff');
}

// A cupped metacarpal arch, full thumb mound and staggered knuckles.
// The palm narrows between the fingers so the web tucks into each root.
function sculptPalm(hand: GroveFigureSculpt, side: number, pigment: string) {
  const p: number[] = [], ink: number[] = [], faces: number[] = [];
  const around = 28;
  const levels = [
    [-.057,.020,.0045,.005],[-.054,.027,.008,.005],[-.050,.032,.011,.004],
    [-.044,.034,.014,.003],[-.035,.034,.016,.003],[-.026,.032,.017,.002],
    [-.019,.030,.017,.001],[-.011,.026,.018,0],[-.002,.023,.019,0],[.011,.022,.019,0],
  ];
  for (const [row,[h,w,d,forward]] of levels.entries()) {
    const knuckles = Math.exp(-(((h+.044)/.013)**2));
    for (let i=0; i<around; i++) {
      const a=i*Math.PI*2/around, cos=Math.cos(a);
      const x=w*Math.sin(a), thumb=-side*x;
      const ribs=.5+.5*Math.cos((x-.008)*Math.PI/.008);
      const arch=.004*Math.sin(thumb*75)*Math.max(0,(-h-.012)/.044);
      const heel=Math.exp(-(((h+.021)/.017)**2 + ((thumb-.018)/.013)**2));
      const z=cos*d*(1+.19*Math.sin(a)**2)+forward
        + .0022*knuckles*ribs*cos-.007*heel*Math.max(-cos,0);
      const y=h + arch - .003*knuckles*ribs + .004*(x/w)**2*knuckles;
      p.push(x,y,z);
      const shade = (.98+.05*knuckles*ribs)*(row<2 ? .74 : 1);
      ink.push(shade,shade*(1-.067*knuckles),shade*(1-.08*knuckles));
      if (!row) continue;
      const j=row*around+i, n=row*around+(i+1)%around;
      faces.push(j-around,n-around,j,n-around,n,j);
    }
  }
  const last=(levels.length-1)*around;
  for(let i=1; i<around-1; i++) faces.push(0,i+1,i,last,last+i,last+i+1);
  const palm=new BufferGeometry();
  palm.setAttribute('position',new Float32BufferAttribute(p,3));
  palm.setAttribute('color',new Float32BufferAttribute(ink,3));
  palm.setIndex(faces);
  palm.computeVertexNormals();
  hand.append(palm,pigment);
}

function handPose(side: number, open: number, material: MeshStandardMaterial, pigment: string) {
  const skin = new GroveFigureSculpt();
  sculptPalm(skin,side,pigment);
  const fingers = [
    [-0.022, 0.045, 0.0087], [-0.007, 0.050, 0.009], [0.009, 0.046, 0.0083], [0.023, 0.036, 0.0074],
  ];
  for (const [i, [knuckle, length, radius]] of fingers.entries()) {
    const rings: DigitRing[] = [];
    // Joint and fingertip angles build up toward the palm on the smaller fingers.
    const curl = (1 - open) * (.84 + i * .21);
    const yRoot = -0.046 + .001*Math.abs(i-1)+i*.0006;
    const spread = (i - 1.2) * (0.035 + open * 0.098);
    let y = yRoot, z = .004-.0015*(i-1);
    const sections = [[0, .92], [.14, 1.06], [.24, 1.01], [.36, .92], [.45, .975],
      [.53, .966], [.63, .85], [.73,.83], [.78,.88], [.91,.8], [.972,.55], [1,.23]];
    let previous = 0;
    for (const [t, r] of sections) {
      const bend = .025 + curl*(.208+.69*t*t+.29*Math.max(0,Math.min(1,(t-.35)*6)));
      y -= length * (t - previous) * Math.cos(bend);
      z -= length * (t - previous) * Math.sin(bend);
      rings.push([[side * (knuckle + spread * t * length), y, z], radius * r, radius * r * 0.91]);
      previous = t;
    }
    sculptDigit(skin, rings, pigment);
  }
  const thumbSpread = open * 0.013;
  sculptDigit(skin, [
    [[side * -0.012, -0.011, -0.004], 0.011, 0.011],
    [[side * -0.016, -0.016, -0.006], 0.015, 0.013], [[side * -0.024, -0.025, -0.010], 0.014, 0.012],
    [[side * (-0.032 - thumbSpread * 0.32), -0.034, -0.015], 0.012, 0.011],
    [[side * (-0.035 - thumbSpread * 0.65), -0.043, -0.017], 0.010, 0.010],
    [[side * (-0.037 - thumbSpread), -0.051 + open * 0.003, -0.019], 0.0095, 0.0095],
    [[side * (-0.037 - thumbSpread), -0.057 + open * 0.006, -0.020], 0.0078, 0.0075],
    [[side * (-0.036 - thumbSpread), -0.060 + open * 0.007, -0.021], 0.002, 0.002],
  ], pigment,[0,0,side]);
  const pose = skin.finish('Gardener hand', material);
  pose.geometry.rotateY(side * (0.88 - open * 0.62));
  return pose;
}

export function createGardenerHand(side: number, material: MeshStandardMaterial, pigment = gardenerHandSkin) {
  const hand = handPose(side, 0, material, pigment);
  const open = handPose(side, 1, material, pigment);
  for (const attribute of ['position', 'normal'] as const) {
    const target = open.geometry.getAttribute(attribute);
    hand.geometry.morphAttributes[attribute] = [target];
  }
  open.geometry.dispose();
  hand.updateMorphTargets();
  hand.position.set(side * 0.008, -0.174, 0.009);
  return hand;
}
