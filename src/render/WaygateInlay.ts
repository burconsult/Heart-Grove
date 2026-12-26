import { Color, DoubleSide, Mesh, MeshStandardMaterial } from 'three';
import { gardenGeometry } from './BotanicalGeometry';

type Point = [number, number];

// Each gilt line follows one cut stone, with a thin dark bed and a polished
// ridge. Both faces share one draw, including the heart in the keystone.
export function waygateInlay(accent: string) {
  const g = gardenGeometry();
  const enamel = new Color(accent);
  const stem = '#855124', glint = '#ffd982';
  let z = 0;
  function point([x,y]: Point, height: number, color: string | Color) {
    return g.vertex(x,y,Math.sign(z)*(Math.abs(z)+height),color);
  }
  function wire(path: Point[], w: number, color = glint) {
    let last: number[] = [];
    path.forEach(([x,y],i)=>{
      const a = path[Math.max(0,i-1)], b = path[Math.min(i+1,path.length-1)];
      const dx = a[1]-b[1], dy = b[0]-a[0];
      const scale = w / Math.hypot(dx,dy);
      const row = [
        point([x-dx*scale,y-dy*scale],0,stem),
        point([x,y],w*.78,color),
        point([x+dx*scale,y+dy*scale],0,'#593d37'),
      ];
      if (i) for (let k=0;k<2;k++) {
        g.tri(last[k],last[k+1],row[k]);
        g.tri(row[k],last[k+1],row[k+1]);
      }
      last = row;
    });
  }

  function leaf(x:number,y:number,a:number,r:number, color: Color | string = enamel) {
    const dx = r*Math.cos(a), dy=r*Math.sin(a);
    const base = point([x,y],.005,stem), tip = point([x+dx,y+dy],.01,glint);
    const middle = point([x+dx*.52,y+dy*.52],.026,color);
    for (const side of [-.29,.29]) {
      const shoulder = point([x+.47*dx+side*dy,y+.47*dy-side*dx],.006,side>0?stem:color);
      g.tri(base,shoulder,middle); g.tri(shoulder,tip,middle);
    }
  }
  function heart(y:number) {
    const points: Point[] = [];
    for(let i=0; i<34; i++){
      const a = i*Math.PI/17;
      const x = .122*Math.sin(a)**3;
      const dy = .0072*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a));
      points.push([x,y+dy]);
    }
    const center = point([0,y-.023],.069,new Color('#fff6b1').multiplyScalar(2.9));
    const rim = points.map((p,i) => point(p,.014,enamel.clone().multiplyScalar(i%4?1.1:.48)));
    rim.forEach((v,i) => g.tri(center,v,rim[(i+1)%rim.length]));
    wire([...points.slice(-1), ...points, points[0]],.018);
    for (const s of [-1,1]) {
      leaf(.024*s,y-.152,Math.atan2(.065,s*.055),.076,glint);
      leaf(.015*s,y+.105,Math.atan2(.61,s*.72),.102,glint);
    }
    leaf(0,y+.094,Math.PI/2,.133);
    leaf(0,y-.139,-Math.PI/2,.079);
  }
  return {
    pier(side:number, base:number, top:number, depth:number) {
      for (const face of [-1,1]) {
        z = face*(depth*.5+.024);
        const x = side*1.084, y = (base+top)*.5;
        wire([[side*.939,base],[side*.939,top]],.021);
        if (top-base < .29) continue;
        const h = Math.min((top-base)*.46,.21);
        wire([[x,y-h],[x-.102,y],[x,y+h],[x+.102,y],[x,y-h]],.011);
        leaf(x,y-.065,Math.PI*.5,.13);
        for(const s of [-1,1]) leaf(x+s*.016,y,Math.atan2(-.68,s*.86),.065,glint);
      }
    },
    wedge(left:number, right:number, cy:number, depth:number, center?:number) {
      const angle = (left+right)*.5;
      const polar = (a:number,r:number): Point => [r*Math.cos(a),cy+r*Math.sin(a)];
      for (const face of [-1,1]) {
        z = face*(depth*.5+.024);
        if (center !== undefined) { heart(center); continue; }
        for (const [r,w] of [[.94,.023],[1.237,.012]]) {
          wire([polar(left,r),polar(angle,r),polar(right,r)],w);
        }
        const [x,y] = polar(angle,1.053);
        leaf(x,y,angle,.135);
        for(const s of [-1,1]) {
          leaf(x,y,angle+s*.9,.107,glint);
          leaf(...polar(angle+s*.087,1.107),angle+s*2.71,.084);
        }
        leaf(x,y,angle+Math.PI,.068,glint);
      }
    },
    finish() {
      const mat = new MeshStandardMaterial({side:DoubleSide, vertexColors:true, roughness:.29, metalness:.29});
      // The facet that catches the light stays legible even along the
      // shady side of the arch. Warm reflected light pools in the enamel.
      mat.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          vec3 eye = normalize(vViewPosition);
          float gleam = pow(max(0.,dot(reflect(-eye,normal),normalize(vec3(.38,.74,.66)))),19.);
          outgoingLight += diffuseColor.rgb * (.6 + gleam*1.42);
          #include <opaque_fragment>
        `);
      };
      const mesh = new Mesh(g.finish(),mat);
      mesh.name = 'Gilt sprigs and enamel heart';
      mesh.userData.receiveOnly = true;
      return mesh;
    },
  };
}
