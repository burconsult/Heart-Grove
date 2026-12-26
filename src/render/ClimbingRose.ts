import { BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { gardenRandom } from './ValleySky';

type XYZ = [number, number, number];

/** A whole planting on a wall or arch uses one indexed mesh. Leaf midribs and
 * the two overlapping whorls of each rose are folded out from the masonry. */
export function rambler(seed: number, petal: string) {
  const random = gardenRandom(seed);
  const xyz: number[] = [], rgb: number[] = [], indices: number[] = [];
  const dark = new Color('#284635'), light = new Color('#a3b94e');
  const blush = new Color(petal), cream = new Color('#fff3d6'), gold = new Color('#f1aa35');
  function point(p: Vector3, pigment: Color, exposure: number) {
    xyz.push(p.x,p.y,p.z);
    rgb.push(pigment.r * exposure, pigment.g * exposure, pigment.b * exposure);
    return xyz.length / 3 - 1;
  }
  function blade(root: Vector3, angle: number, length: number, width: number, depth: number, pigment: Color) {
    const x = Math.cos(angle), y = Math.sin(angle);
    const add = (t: number, s: number, z: number, l: number) => point(new Vector3(
      root.x + x * length*t - y*width*s, root.y + y*length*t + x*width*s, root.z + z*depth,
    ), pigment, l);
    const a = add(0,0,0,.54), b = add(.4,-1,.4,.78), c = add(.49,0,.95,1.26);
    const d = add(.39,1,.55,.92), e = add(1,0,.76,1.22);
    const l = add(.73,-.72,.61,1.05), r = add(.73,.65,.53,.84);
    indices.push(a,b,c, c,b,l, c,l,e, a,c,d, d,c,r, c,e,r);
  }
  function rose(root: Vector3, size: number, face: number) {
    const paint = blush.clone().lerp(cream, random() ** 2 * .73);
    const turn = random()*6.28;
    for (let i=0; i<9; i++) {
      const inner = i>=5;
      const a = turn+i*(inner ? 1.571 : 1.257);
      const x = Math.cos(a), y = Math.sin(a);
      const radius = size*(inner ? .62 : 1);
      const v = (t:number,s:number,lift:number,brightness:number) => point(new Vector3(
        root.x+radius*(x*t-y*s),root.y+radius*(y*t+x*s),
        root.z+face*size*(lift+(inner ? .27 : 0)),
      ),paint,brightness);
      const base = v(0,0,.04,.54), middle = v(.56,0,.115,.91);
      const tip = v(.966,.026,.31,1.21);
      for(const sign of [-1,1]) {
        const edge = v(.51,.485*sign,.25,.88);
        const lip = v(.86,.371*sign,.34,1.4);
        indices.push(base,edge,middle, middle,edge,lip, middle,lip,tip);
      }
    }
    blade(root, turn, size*.22, size*.21, size*face*.66, gold);
  }
  function trail(path: XYZ[], face = 1, scale = 1) {
    const curve = new CatmullRomCurve3(path.map(p => new Vector3(...p)));
    const n = Math.max(3, Math.ceil(curve.getLength() / (.067 * scale)));
    let previous = -1;
    const pigment = new Color();
    for (let i = 0; i<=n; i++) {
      const t = i/n;
      const p = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const w = .014 * scale * (1 - .63*t);
      const side = new Vector3(-tangent.y, tangent.x, 0).normalize();
      const next = point(p.clone().addScaledVector(side, w), dark, .75);
      point(p.clone().addScaledVector(side,-w), dark, 1.25);
      if (i) indices.push(previous, previous+1, next, next, previous+1, next+1);
      previous = next;
      const angle = Math.atan2(tangent.y,tangent.x);
      for (const sign of [-1,1]) {
        pigment.copy(dark).lerp(light, .1 + random()*.78);
        blade(p, angle + sign*(.6 + random()*1.1), (.10 + random()*.103)*scale*(1-.43*t),
          (.034 + random()*.029)*scale, face*scale*(.03+random()*.076), pigment);
      }
      if (i % 6 === 2) rose(p.addScaledVector(side,.054 * scale).add(new Vector3(0,0,.075*face*scale)),
        (.054 + random()*.045)*scale,face);
    }
  }
  function finish() {
    const geo = new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new Float32BufferAttribute(rgb,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new Mesh(geo, new MeshLambertMaterial({ vertexColors:true, side:DoubleSide, emissive:'#312419' }));
    mesh.name = 'Climbing roses';
    // The plants are flush with the supporting wall and share its shadow.
    mesh.userData.receiveOnly = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  return { trail, finish };
}

export function gateRoses(accent: string) {
  const plant = rambler(parseInt(accent.slice(1),16), new Color(accent).lerp(new Color('#fff0c9'),.38).getStyle());
  for (const face of [-1,1]) {
    const z = face*.38;
    const side = face;
    plant.trail([[side*.24,2.91,z],[side*.57,2.78,z],[side*.89,2.6,z],
      [side*1.12,2.24,z],[side*1.22,1.87,z],[side*1.1,1.46,z],[side*1.23,1.12,z]],face);
    plant.trail([[side*.67,2.76,z],[side*.61,2.5,z],[side*.73,2.27,z]],face,.74);
    plant.trail([[-side*1.15,.12,face*.48],[-side*1.24,.46,z],[-side*1.08,.74,z],
      [-side*1.23,1.04,z]],face,.93);
    // A younger shoot crosses the opposite spring, leaving the heart clear.
    plant.trail([[-side*1.31,1.57,face*.445],[-side*1.3,1.91,z],[-side*1.15,2.3,z],
      [-side*.78,2.68,z],[-side*.54,2.75,z]],face,.9);
    plant.trail([[-side*1.14,2.28,z],[-side*1.12,2.06,face*.423],[-side*.98,1.83,face*.436]],face,.74);
    plant.trail([[-side*1.3,.19,face*.48],[-side*.98,.44,z],[-side*.96,.65,z]],face,.68);
  }
  // Short runners spill over the outer curve of the arch.
  for (const s of [-1,1]) plant.trail([[s*.65,2.83,s*.38],[s*.72,2.79,s*.19],
    [s*.85,2.7,0],[s*.91,2.64,-s*.27],[s*.89,2.45,-s*.38]],s,.94);
  const roses = plant.finish();
  roses.material.userData.finish = 'petals';
  return roses;
}
