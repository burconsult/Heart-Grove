import { cascadingLilies } from './WaterLilies';
import { landBlossoms } from './RestoredBeds';
import { visiblePlants } from './VisiblePlants';
import type { Camera } from 'three';
import { DoubleSide, Float32BufferAttribute, Group, InstancedMesh, MathUtils, MeshBasicMaterial, Object3D, Vector3 } from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { softenNearFlight, wings } from './Butterflies';
import { gardenRandom } from './ValleySky';
import { nightBlossoms } from './HeartFlowers';
import { season } from './Season';
import type { GameSceneId } from './regions/types';

const tau = 2*Math.PI;
const smooth = MathUtils.smoothstep;

// A split, curled cherry petal catches the light on its folded lip.
function petal() {
  const g=gardenGeometry();
  const rib=g.vertex(0,0,0,'#ff8c91');
  const edge=[[0,-.88],[-.36,-.25],[-.47,.48],[-.23,.86],[0,.68],[.22,.9],[.46,.48],[.33,-.26]];
  const rim=edge.map(([x,z])=>g.vertex(x,x*x*.72+z*.13,z,z>0?'#ffd1aa':'#fc4379'));
  rim.forEach((n,i)=>g.tri(rib,n,rim[(i+1)%rim.length]));
  return g.finish();
}

// The small lantern keepers echo the mushroom hems. A pair of seed
// leaves and three tapering tails distinguish them from the wick moth.
function lanternSpirit() {
  const g=gardenGeometry(), sides=16;
  const head: [number,number,string][] = [
    [.19,.63,'#fffcd3'],[.39,.53,'#a1fff0'],[.529,.34,'#84faf5'],
    [.566,.125,'#c6fff3'],[.534,-.096,'#9cebdc'],[.452,-.24,'#52bfde'],
    [.48,-.32,'#fffad4'],[.328,-.43,'#858cfa'],[.164,-.51,'#6360ba'],
  ];
  const top=g.vertex(0,.677,0,'#ffda74');
  let rim:number[]=[];
  head.forEach(([r,h,tint],j)=>{
    const row=Array.from({length:sides},(_,i)=>{
      const a=tau*i/sides;
      return g.vertex(r*Math.sin(a),h+(j===6?.041*Math.cos(5*a):0),r*Math.cos(a),tint);
    });
    row.forEach((n,i)=>{
      const k=(i+1)%sides;
      if(!j) g.tri(top,n,row[k]);
      else {g.tri(rim[i],n,row[k]);g.tri(rim[i],row[k],rim[k]);}
    });
    rim=row;
  });
  const point=g.vertex(0,-.56,0,'#c0f7ff');
  rim.forEach((n,i)=>g.tri(n,point,rim[(i+1)%sides]));

  function oval(x:number,y:number,w:number,h:number,tint:string,pad:number) {
    const dot=(dx:number,dy:number)=>g.vertex(x+dx,y+dy,
      Math.sqrt(.568**2-(x+dx)**2-(y+dy-.128)**2)+pad,tint);
    const center=dot(0,0);
    const ring=Array.from({length:10},(_,i)=>dot(w*Math.cos(i*tau/10),h*Math.sin(i*tau/10)));
    ring.forEach((n,i)=>g.tri(center,n,ring[(i+1)%ring.length]));
  }
  for(const s of [-1,1]){
    oval(s*.205,.122,.077,.127,'#121C4F',.026);
    oval(s*.205-.018,.172,.027,.035,'#ffffff',.034);
    oval(s*.32,-.016,.063,.034,'#ff917f',.041);
    const base=g.vertex(0,.634,0,'#236564'), crease=g.vertex(.202*s,.803,.084,'#ffeb7d');
    const end=g.vertex(.447*s,.894+s*.079,-.044,'#fff4af');
    for (const q of [-1,1]) {
      const edge=g.vertex(s*(.194-q*.035),.777+.124*q,-.06*q,q>0?'#97f3a2':'#45cc91');
      g.tri(base,crease,edge);g.tri(edge,crease,end);
    }
  }
  for (const s of [-1,0,1]) {
    const x=s*.238, y=s?-.922:-1.17;
    const top=g.vertex(x,-.372,0,'#9ae5f9'), tail=g.vertex(x*1.43,y,-.11,'#74c3fb');
    const pearl=g.vertex(x*1.24,-.66,.054,'#98fcf6');
    for (const k of [-1,1]) {
      const edge=g.vertex(x+k*.114,-.548,-.019,'#6962c2');
      g.tri(top,pearl,edge);g.tri(pearl,tail,edge);
    }
  }
  return g.finish();
}

/** Glossy blue back, russet bib, swept primaries and a long forked tail.
 * Only vertices past the shoulder unfold. Keep the head still on each beat. */
export function swallow() {
  const g = gardenGeometry();
  // Rings run from tail to beak. Copper on the throat gives way to a pale belly.
  const body = [
    [-.20, .022, .022, .016], [-.086, .005, .067, .054],
    [.044, .013, .084, .076], [.116, .046, .069, .066],
    [.17, .062, .054, .052], [.209, .056, .026, .022],
  ];
  let previous: number[] = [];
  for (const [z, y, w, h] of body) {
    const ring = Array.from({length: 10}, (_, i) => {
      const a = i * tau / 10;
      const pigment = i === 0 ? '#365880' : i < 3 || i > 7 ? '#182d50'
        : z >= .116 ? '#ce7549' : i === 5 ? '#fff1c7' : '#d4b894';
      return g.vertex(w * Math.sin(a), y + h * Math.cos(a), z, pigment);
    });
    if (previous.length) for (let i = 0; i < 10; i++) {
      const j = (i+1) % 10;
      g.tri(previous[i], ring[i], previous[j]);
      g.tri(previous[j], ring[i], ring[j]);
    }
    previous = ring;
  }
  const tip = g.vertex(0, .046, .262, '#f2bc64');
  for (let i = 0; i < 10; i++) g.tri(tip, previous[i], previous[(i+1)%10]);
  for (const s of [-1,1]) {
    const v = (x:number,y:number,z:number,c:string) => g.vertex(s*x,y,z,c);
    const eye = '#080f24';
    g.tri(v(.069,.073,.148,eye), v(.061,.078,.174,eye), v(.066,.05,.163,eye));
    const root = v(.035,.022,-.13,'#224567');
    const split = v(.004,.019,-.237,'#19365a');
    const quill = v(.082,.015,-.27,'#315274');
    g.tri(root, split, quill);
    g.tri(quill, split, v(.131,.043,-.416,'#101d40'));
  }
  const inner = g.vertexCount;
  for (const s of [-1,1]) {
    const v = (x:number,y:number,z:number,c:string) => g.vertex(s*x,y,z,c);
    const shoulder = v(.055,.037,.091,'#23385c');
    const back = v(.048,.022,-.115,'#163354');
    const elbow = v(.231,.08,.064,'#476e9a');
    const wrist = v(.33,.057,.014,'#1f3e66');
    const bar = v(.22,.044,-.061,'#7899b2');
    g.tri(shoulder, elbow, back);
    g.tri(back, elbow, bar);
    g.tri(bar, elbow, wrist);
    let edge = back;
    for (const [x,z] of [[.154,-.157],[.25,-.143],[.328,-.167],[.417,-.158],[.545,-.192]]) {
      const point = v(x, .012, z, '#0f2142');
      g.tri(x < .32 ? bar : wrist, edge, point);
      if (x === .25) g.tri(bar, wrist, point);
      edge = point;
    }
  }
  const mesh = g.finish();
  const wing = new Float32Array(g.vertexCount).fill(1, inner);
  mesh.setAttribute('wing', new Float32BufferAttribute(wing, 1));
  return mesh;
}

export function createAwakening(
  id: GameSceneId, clock: {value:number}, nearPath:(x:number,z:number)=>boolean, crown: Vector3[],
  lightCaps?: (caps: InstancedMesh) => void,
) {
  const group=new Group(); group.name='After the last repair';
  const {tide}=season(clock), random=gardenRandom(id.length*974+16), pose=new Object3D();
  const grove=id==='hub', lotus=id==='sunken_garden', caps=id==='mosslight_hollow', ridge=id==='cloudmill_ridge';
  const flush = lotus ? cascadingLilies(clock) : grove ? nightBlossoms(clock, crown) : landBlossoms(id, clock, nearPath, random);
  const count = flush.count;
  const rows = !lotus && !grove ? visiblePlants([flush]) : undefined;
  let sparse: boolean | undefined;
  group.add(flush);
  const swarmSize=grove?Math.min(392, crown.length):lotus?110:caps?29:ridge?34:96;
  const air=new MeshBasicMaterial({side:DoubleSide,vertexColors:true});
  air.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;
    shader.vertexShader=`uniform float clock; ${ridge?'attribute float wing;':''}\n`+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float flap=sin(clock*${ridge?'9.':'21.'}+float(gl_InstanceID)*4.);
      ${caps?`float beat = clock*2.44+float(gl_InstanceID)*3.85;
        transformed.x+=smoothstep(.4,1.,-position.y)*.23*sin(beat+position.y*3.);
        transformed.y*=1.+.028*sin(beat);`:
        grove?`transformed.y+=position.z*position.z*.15;`:
        ridge?`transformed.y+=wing*max(0.,abs(position.x)-.06)*(.38+.65*flap);`:
        `transformed.y+=abs(position.x)*(.38+.65*flap);`}
      ${softenNearFlight}
      vColor.rgb*=${grove?'.81+1.34*fract(float(gl_InstanceID)*.614)':caps?'1.04+.14*sin(beat)':ridge?'1.':'.91 + .14 * flap'};
    `);
  };
  air.customProgramCacheKey=()=>`flight-${id}`;
  const flock=new InstancedMesh(ridge?swallow():caps?lanternSpirit():grove?petal():wings(id),air,swarmSize);
  flock.name=grove?'Luminous petal fall':caps?'Lantern spirits':ridge?'Returning swallows':'First flight';
  flock.frustumCulled=false;group.add(flock);
  const seeds=Array.from({length:swarmSize},()=>[random(),random(),random()]);
  return {group, flush, cull(camera: Camera, fogEnd: number) {
    rows?.update(camera, fogEnd);
  }, update(low:boolean,reduced:boolean) {
    if (!rows || sparse !== low) {
      sparse = low;
      flush.count=low?Math.ceil(count*.62):count;
      rows?.captureLimits();
      if (caps) lightCaps?.(flush);
    }
    const p=tide.value, t=clock.value;
    flock.visible=!reduced && p>.12;
    if(!flock.visible) return;
    flock.count=low?Math.ceil(swarmSize*.62):swarmSize;
    for(let i=0;i<flock.count;i++) {
      const [u,v,w]=seeds[i], age=smooth(p-.22*u,.12,.62), phase=v*tau;
      const theta=phase+t*(caps ? .071+.058*w : .28+.32*w), radius=(2+12*w)*age;
      let size=.12+.11*u;
      pose.rotation.set(0,-theta,.2*Math.cos(theta));
      if(grove) {
        // Start at an actual spray and drift away on the descent.
        const tip=crown[i], drop=(v+t*(.088+.078*u))%1;
        const drift=drop*(1.46+1.55*w);
        pose.position.set(tip.x+Math.cos(theta)*drift, tip.y*(1-drop*age), tip.z+Math.sin(theta)*drift);
        pose.rotation.set(theta*3.1,t+phase,phase);size*=.4*Math.sin(Math.PI*drop);
      } else if(ridge) {
        const arc=t*.26+u*.57+v*.16;
        pose.position.set(16*Math.sin(arc),5.4+v*3+.6*Math.sin(theta*2),-5+9*Math.cos(arc)+w*3);
        pose.rotation.y=arc+Math.PI/2;size*=5;
      } else {
        pose.position.set(Math.cos(theta)*radius,.25+age*(1+2.3*v+Math.sin(theta*3)*.61),Math.sin(theta)*radius);
        if(caps) {
          pose.rotation.set(.079*Math.sin(phase+t),.74*Math.sin(theta)+.27*Math.sin(.87*t+phase),.14*Math.cos(theta));
          size*=1.55;
          pose.position.y+=.345+.29*Math.sin(t*1.7+phase);
        }
      }
      pose.scale.setScalar(age*size);pose.updateMatrix();flock.setMatrixAt(i,pose.matrix);
    }
    flock.instanceMatrix.needsUpdate=true;
  }};
}
