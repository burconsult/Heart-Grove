import type { GroveFigureSculpt, Point } from './GroveFigureSculpt';

/** Coordinates on Rowan's survey, before the tool is recentered on the palm.
 * The first fold sits inside the fingers. The remaining leaf opens towards
 * the keeper so the other hand can follow the route on the inked face. */
export function surveyPoint(u: number, v: number, lift = 0): Point {
  const crease = 1 - Math.abs(u * 2 - 1);
  const tuck = Math.max(0, 1 - v * 5);
  const rise = Math.min(1, v * 4);
  const x = -.222 + .21*u + .004*(1-v)*(1-u);
  const y = -.394 + .135*v - .006*crease - .006*tuck;
  const z = .191 - .083*v + .015*crease + .002*v - .068*(1-rise);
  return [x, y + .5*lift, z + lift];
}

type ChartPoint = [number, number];

/** Ink and foil are sewn to the same creases as the page. Keep bands on the
 * reverse readable when the map is raised, like the spine of a field guide. */
export function sculptSurvey(gear: GroveFigureSculpt) {
  const sheet = (lo: number, hi: number, lift: number, color: string) => {
    const rows: Point[][] = [];
    for (const v of [0,.1,.2,.25,.38,.5,.62,.74,.86,1]) {
      rows.push(Array.from({length:7},(_,i)=>surveyPoint(lo+(hi-lo)*i/6,v,lift)));
    }
    gear.fabric(rows,color);
  };
  sheet(0,.5,0,'#e4cc98');
  sheet(.5,1,0,'#eddbac');
  const path = (p: ChartPoint[], width: number, dye: string, lift = .0014) => {
    const rows = p.map(([u,v],i) => {
      const a=p[Math.max(0,i-1)], b=p[Math.min(i+1,p.length-1)];
      const dx=(b[0]-a[0])*1.44, dy=b[1]-a[1], r=width/Math.hypot(dx,dy);
      return [-1,1].map(side=>surveyPoint(u+side*r*dy/1.44,v-side*r*dx,lift));
    });
    gear.fabric(rows,dye);
  };
  const rim: ChartPoint[]=[[.04,.06],[.04,.2],[.04,.25],[.04,.94],[.5,.94],[.96,.94],
    [.96,.25],[.96,.2],[.96,.06],[.5,.06],[.04,.06]];
  path(rim,.008,'#ae7745');
  path(rim,.012,'#be8d58',-.0016);
  for (const u of [.49,.51]) path([[u,.01],[u,.2],[u,.25],[u,.99]],.006,
    u<.5 ? '#ad7c4d' : '#fff1c9');
  // A blue river passes the western bridge and bends towards the grove.
  path([[.079,.28],[.11,.364],[.22,.42],[.305,.38],[.405,.47],[.45,.554],
    [.5,.596],[.565,.61],[.66,.63],[.737,.755],[.832,.79],[.94,.82]],.019,'#5e9596');
  path([[.29,.52],[.333,.408]],.015,'#946844',.0024);
  const route: ChartPoint[] = [[.148,.72],[.27,.61],[.315,.52],[.36,.45],
    [.43,.416],[.5,.48],[.56,.58],[.638,.68],[.77,.66],[.89,.588]];
  path(route,.009,'#964e32',.0028);
  // Tiny tree, hill and sun symbols read as a survey even in a medium shot.
  for (const [u,v] of [[.16,.55],[.22,.62],[.087,.46],[.57,.79],[.66,.833],[.8,.414]]) {
    path([[u,v-.055],[u,v+.034]],.013,'#80572f');
    path([[u-.03,v],[u,v+.062],[u+.03,v]],.022,'#597755');
  }
  for (const [u,v] of [[.788,.596],[.332,.765],[.87,.523]]) {
    path([[u-.075,v-.052],[u,v+.079],[u+.064,v-.052]],.013,'#795843');
  }
  for (const side of [-1,1]) {
    path([[.528,.58+side*.047],[.599,.58-side*.047]],.016,'#b63b27',.0038);
  }
  const here = surveyPoint(.177,.796,.003);
  gear.oval(here,[.009,.008,.003],'#d89139',[.42,0,0]);
  // Countermark and spine on the outer face.
  path([[.319,.54],[.25,.715],[.181,.54],[.25,.365],[.319,.54]],.014,'#775a37',-.0021);
  for (const side of [-1,1]) {
    path([[.25,.54],[.25+side*.115,.532],[.25,.489]],.011,'#8d6950',-.0026);
  }
  path([[.5,.06],[.5,.2],[.5,.25],[.5,.94]],.014,'#b6814b',-.0018);
}
