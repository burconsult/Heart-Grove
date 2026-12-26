import {
  Color, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh,
  Object3D, ShaderMaterial, Sphere, Vector3,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { pools, waterline } from './LotusPools';
import { season } from './Season';
import type { poolContacts } from './WaterLilies';
import { waterOptics, waterSun } from './WaterOptics';

function koi() {
  const g = gardenGeometry();
  // Shade on the submerged shelf, kept in the same articulated draw.
  const shade = g.vertex(-.04,-.15,0,'#ffffff');
  const edge = Array.from({length: 16},(_,i) => {
    const a = i*Math.PI/8;
    return g.vertex(-.04+.39*Math.cos(a),-.15,.166*Math.sin(a),'#000000');
  });
  edge.forEach((v,i) => g.tri(shade,edge[(i+1)%edge.length],v));
  const body = g.vertexCount;
  let previous: number[] = [];
  // Asymmetric hoops taper from the narrow tail to a short round snout.
  for (const [x, y, width, height] of [
    [-.247,.003,.011,.022],[-.211,.004,.018,.032],[-.181,.006,.025,.044],
    [-.135,.005,.041,.057],[-.092,.003,.056,.069],[-.032,.004,.071,.081],
    [.016,.005,.078,.086],[.052,.006,.081,.086],[.091,.006,.079,.083],
    [.128,.005,.074,.077],[.159,.002,.068,.069],[.193,-.003,.058,.057],
    [.221,-.009,.047,.044],[.243,-.012,.033,.028],[.258,-.013,.017,.014],
  ]) {
    const ring = Array.from({length:20}, (_,i) => {
      const a = Math.PI * i/10;
      return g.vertex(x,y+height*Math.sin(a),width*Math.cos(a),'#ffffff');
    });
    if (previous.length) for (let i=0; i<ring.length; i++) {
      const j=(i+1)%ring.length;
      g.tri(previous[i],ring[i],previous[j]);
      g.tri(previous[j],ring[i],ring[j]);
    }
    previous = ring;
  }
  const snout = g.vertex(.266,-.013,0,'#ffffff');
  for (let i=0; i<previous.length; i++) g.tri(previous[i],snout,previous[(i+1)%previous.length]);
  const fins = g.vertexCount, eyes: number[] = [];
  const rings: number[] = [];
  for (const side of [-1,1]) {
    const point = (x: number, y: number, z: number, pigment: string) => g.vertex(x,y,side*z,pigment);
    const fan = (a: number, b: number, c: number) => side>0 ? g.tri(a,b,c) : g.tri(a,c,b);
    // Soft rays fan from each shoulder through the translucent wavy hem.
    const rays = (root: number, spread: number[][]) => {
      const rim = spread.map(([x,y,z],i) => point(x,y,z,i%2 ? '#ffedb9' : '#f4b967'));
      rim.forEach((v,i) => fan(root,v,rim[(i+1)%rim.length]));
    };
    rays(point(-.298,.018,.044,'#c17736'), [
      [-.206,.011,0], [-.314,.009,0], [-.347,.013,.021], [-.391,.022,.062],
      [-.414,.023,.084], [-.397,.029,.091], [-.381,.031,.1],
      [-.338,.026,.088], [-.292,.017,.059], [-.25,.012,.027],
    ]);
    rays(point(.023,.026,.094,'#d58039'), [
      [.103,.012,.062], [.009,.022,.072], [-.053,.015,.092], [-.073,.007,.116],
      [-.059,.004,.129], [-.038,.001,.136], [-.011,.002,.14], [.024,.005,.137],
      [.06,.008,.121], [.083,.011,.094],
    ]);
    const dorsal = point(.042,.094,0,'#ffe0a6'), back = point(-.133,.058,.003,'#fbb376');
    fan(dorsal,back,point(-.07,.104,.011,'#ffdb9a'));
    // The iris sits on the curved shoulder, keeping its own highlight
    // through a turn instead of fluttering with the translucent fins.
    const eye = point(.184,.05,.047,'#101425');
    eyes.push(eye);
    rings.push(0,0);
    const iris = Array.from({length:16},(_,i)=>{
      const a = i*Math.PI/8, dx = Math.cos(a), dy = Math.sin(a);
      const k = point(.184+.016*dx,.044+.011*dy-.005*dx,.045-.011*dy-.003*dx,'#160f1d');
      eyes.push(k);
      rings.push(dx,dy);
      return k;
    });
    iris.forEach((v,i) => fan(eye,v,iris[(i+1)%iris.length]));
  }
  const shape = g.finish();
  const part = new Float32Array(g.vertexCount).fill(-1,0,body).fill(1,fins);
  const iris = new Float32Array(g.vertexCount*2);
  eyes.forEach((index,i) => {
    part[index]=2;
    iris[index*2]=rings[i*2];
    iris[index*2+1]=rings[i*2+1];
  });
  shape.setAttribute('iris',new Float32BufferAttribute(iris,2));
  shape.setAttribute('fin',new Float32BufferAttribute(part,1));
  return shape;
}

/**
 * The game has an unbroken ground mesh under the water. Refract each
 * submerged vertex toward the eye and draw it at its apparent intersection
 * with the surface. Opaque leaves still hide the fish, even on a low view.
 */
export function poolKoi(clock: {value: number}, contacts: ReturnType<typeof poolContacts>) {
  const {tide,visitor} = season(clock);
  const geometry = koi();
  const material = new ShaderMaterial({
    uniforms: { clock, tide, visitor, lilyInk: { value: contacts.map }, density: contacts.density },
    transparent:true, depthWrite:false, vertexColors:true,
    vertexShader: `
      uniform float clock, tide;
      uniform vec3 waterSun;
      varying vec3 submerged;
      uniform vec2 visitor;
      attribute vec4 route;
      attribute float fin;
      attribute vec2 iris;
      varying vec4 lens;
      varying vec4 scales;
      varying vec3 wash;
      varying vec2 marking;
      void main() {
        float phase=route.z+clock*route.w;
        float angle=phase+.16*sin(2.*phase);
        vec2 r=vec2(cos(angle),sin(angle));
        vec2 tangent=normalize(route.xy*vec2(-r.y,r.x));
        vec2 spot=instanceMatrix[3].xz;
        mat2 basis=mat2(instanceMatrix[0].xz,instanceMatrix[2].xz);
        vec2 center=spot+basis*(route.xy*r);
        vec2 away=center-visitor;
        float shy=1.-smoothstep(1.1,3.4,length(away));
        center+=away*shy*.18;
        vec2 forward=basis*tangent;
        mat2 facing=mat2(forward,vec2(-forward.y,forward.x));
        float stroke=clock*5.6+position.x*8.7+route.z+.82*shy;
        float beat=sin(stroke);
        vec3 p=position;
        float tail=1.-smoothstep(-.391,.167,position.x);
        float bendAmount=.071+.034*shy;
        float slope=bendAmount*(8.7*cos(stroke)*tail*tail - 3.6*beat*tail);
        vec2 rib=normalize(vec2(-slope,1.));
        p.xz=vec2(p.x,beat*(.004+bendAmount*tail*tail))+p.z*rib;
        float shoulder=smoothstep(.064,.135,abs(position.z))*smoothstep(-.19,-.08,position.x);
        p.z*=1.+beat*.17*shoulder;
        if (fin==1.) p.y+=.014*beat;
        float size=.82+.17*cos(route.z);
        vec2 world=center+facing*p.xz*size;
        if(fin<-.5) world+=vec2(.043,-.061);
        float deep=.196+.047*sin(phase*3.)-p.y;
        vec4 lake=modelMatrix*vec4(world.x,instanceMatrix[3].y,world.y,1.);
        submerged=vec3(lake.x,deep,lake.z);
        vec3 eye=normalize(cameraPosition-lake.xyz);
        vec3 ray=refract(-eye,vec3(0.,1.,0.),.751);
        vec2 bend=ray.xz*(deep/min(-.2,ray.y));
        bend+=.006*vec2(sin(world.y*19.+clock),sin(world.x*13.-clock*1.3));
        lake.xz+=bend;
        // Bend the scale normals with the local frame of the spine.
        // Trace both the key and the viewer through the water surface.
        vec2 n=facing*(vec2(rib.y,-rib.x)*normal.x + rib*normal.z);
        vec3 surface=vec3(n.x,normal.y,n.y);
        vec3 incident=refract(-waterSun,vec3(0.,1.,0.),.751);
        float lit=max(0.,dot(surface,-incident));
        vec2 at=world-deep*incident.xz/max(.4,-incident.y);
        float polish=dot(surface,normalize(-incident-ray));
        lens=vec4((at+vec2(20.,17.))/vec2(36.,28.),polish,fin);
        float arrival=(spot.x+18.)*.021;
        float visibility=smoothstep(.02,.25,tide-arrival)*smoothstep(.073,.53,eye.y);
        scales=vec4(instanceColor,visibility*(.56+.24*lit));
        wash=color*(.29+.91*lit);
        marking=fin>1.5 ? iris : position.xz;
        if(fin>.5) {
          scales.rgb=vec3(-1.);
          scales.a=fin>1.5 ? visibility*.94 : scales.a*.82;
        }
        if(fin<-.5) {
          scales=vec4(-1.,-1.,-1.,visibility*.42*color.r);
          wash=vec3(0.);
        }
        gl_Position=projectionMatrix*viewMatrix*lake;
      }`,
    fragmentShader: `
      ${waterOptics}
      varying vec3 submerged;
      uniform float clock, density;
      uniform sampler2D lilyInk;
      varying vec4 lens;
      varying vec4 scales;
      varying vec3 wash;
      varying vec2 marking;
      void main(){
        vec3 body=wash;
        float caustic=waterFocus(submerged.xz,submerged.y,clock);
        vec4 ink=texture2D(lilyInk,lens.xy);
        float covered=max(ink.r,ink.g*step(ink.b,ink.g*density));
        float sun=1.-.81*smoothstep(.14,.87,covered);
        // Scale rows, fins and iris all use derivatives taken before
        // material selection. Lose the fine detail in the walking view.
        float fine=1.-smoothstep(.004,.015,length(fwidth(marking)));
        if(lens.w>1.5) {
          float pupil=length(marking);
          body=mix(vec3(.008,.016,.031),vec3(.56,.26,.041),smoothstep(.55,.81,pupil));
          body+=vec3(.81,1.,1.)*(1.-smoothstep(.072,.25,length(marking-vec2(.25,.28))));
        } else if(lens.w>.5) {
          vec2 base=marking.x<-.17 ? vec2(-.218,0.) : vec2(.092,.064);
          vec2 axis=vec2(marking.x,abs(marking.y))-base;
          float ray=cos(38.*atan(axis.y,-axis.x+.00001));
          body*=1.+.17*ray*fine;
          body+=waterKey*caustic*vec3(.24,.22,.16)*sun;
        } else if(scales.r>=0.) {
          float spot=sin(28.*marking.x+2.5*scales.g)+.61*sin(marking.y*52.+marking.x*13.);
          body*=mix(vec3(.94,.82,.61),scales.rgb,smoothstep(.036,.29,spot));
          float tail=1.-smoothstep(.091,.165,marking.x);
          float row=marking.y*51.;
          float w=fract(row)-.5;
          float tile=fract(marking.x*49.+floor(row)*.5+.93*w*w);
          float pearl=smoothstep(.47,.93,tile);
          float crease=smoothstep(.66,1.,tile);
          body*=.94+(pearl*.17-.38*crease)*fine*tail;
          float gleam=pow(max(0.,lens.z),29.)*(.18+.57*pearl*fine*tail);
          body+=waterKey*((vec3(.22,.27,.16)+body*.29)*caustic+vec3(.95,.86,.65)*gleam)*sun;
        }
        body*=mix(vec3(.54,.69,.77),vec3(1.),sun);
        gl_FragColor=vec4(body*.86+vec3(.005,.034,.039),scales.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  waterSun(material);
  // Schoolmates share an angular speed, with staggered starts and different
  // turning radii. Keep the western oval clear of the aqueduct footings.
  const fish = new InstancedMesh(geometry,material,pools.length*2);
  const routes:number[] = [];
  const pose = new Object3D(), tint = new Color();
  for (const [i,pool] of pools.entries()) {
    pose.position.set(pool.x+(i ? 0 : .55),waterline,pool.z);
    pose.rotation.y=-pool.turn;
    pose.updateMatrix();
    for (let member=0; member<2; member++) {
      const k=i*2+member;
      fish.setMatrixAt(k,pose.matrix);
      fish.setColorAt(k,tint.set(['#fbb139','#e86437','#ffc964','#e04a27'][k%4]));
      routes.push(pool.width*(.35+.119*member),pool.depth*(.31+.124*member), i*1.94+member*.97+.53,.297+.032*i);
    }
  }
  geometry.setAttribute('route',new InstancedBufferAttribute(new Float32Array(routes),4));
  fish.name='Koi beneath the lilies';
  fish.boundingSphere = new Sphere(new Vector3(),19.5);
  fish.renderOrder=1;
  fish.userData.cameraPassThrough=true;
  fish.visible=tide.value>0;
  return fish;
}
