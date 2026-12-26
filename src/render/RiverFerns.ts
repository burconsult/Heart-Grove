import type { gardenGeometry } from './BotanicalGeometry';

// Bicolour pinnae fold away from the rachis in pairs. Sink the first pair
// slightly into the bank so the plant holds from the opposite shore too.
export function riverFern(
  g: ReturnType<typeof gardenGeometry>, x: number, y: number, z: number,
  size: number, direction: number, alpine = false,
) {
  const root = alpine ? '#345d4d' : '#21584d';
  const mid = alpine ? '#6f956c' : '#508870';
  const tip = alpine ? '#c0d48a' : '#acd594';
  // Keep the normals of both halves pointing out of the same face as
  // they meet along the center rib.
  const pinna = (side: number, a: number, b: number, c: number) =>
    side > 0 ? g.tri(a,b,c) : g.tri(a,c,b);
  for (let frond = 0; frond < 5; frond++) {
    const a = direction + frond * 2.4, dx = Math.cos(a), dz = Math.sin(a);
    const rise = size * (.64 + .21 * Math.cos(frond*4.2));
    const point = (t: number, side: number, lift: number, color: string) => {
      const r = size * (.47 + .044 * frond) * t * t;
      const h = rise * (.84 * Math.sin(t * 2.49) + .19 * t);
      return g.vertex(x+dx*r-dz*side*size, y+h+size*lift, z+dz*r+dx*side*size, color);
    };
    let last = point(0,0,-.08,root);
    for (let i = 0; i < 6; i++) {
      const t = .09 + .15*i, w = .119*Math.sin(t*3.21);
      const stem = point(t+.07,0,.013,i<2 ? mid : tip);
      for (const side of [-1,1]) {
        const base = point(t+.013, side*.018, 0, i<2 ? root : mid);
        const joint = point(t+.09, side*w*.56, 0, mid);
        const end = point(t+.16, side*w, -.017, tip);
        pinna(side,last,base,stem);
        pinna(side,base,joint,stem);
        pinna(side,joint,end,stem);
      }
      last = stem;
    }
    const apex = point(1,0,0,tip);
    for (const side of [-1,1]) pinna(side,last,point(.942,.038*side,0,mid),apex);
  }
}
