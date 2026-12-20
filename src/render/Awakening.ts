import { Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, MathUtils, MeshBasicMaterial, Object3D, Vector3 } from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { softenNearFlight, wings } from './Butterflies';
import { gardenRandom } from './ValleySky';
import { treeSightline } from './TreeSightline';
import { season } from './Season';
import type { GameSceneId } from './regions/types';

const tau = 2*Math.PI;
const smooth = MathUtils.smoothstep;

function corolla(lotus: boolean, branch: boolean) {
  const g = gardenGeometry();
  const h = branch ? 0 : lotus ? .15 : .44;
  const centre = g.vertex(0,h+.04,0,'#ffce54');
  if (!branch) {
    const foot = g.vertex(0,0,0,'#214427');
    const top = g.vertex(.017,h,0,'#859138');
    g.tri(foot,top,g.vertex(-.011,h,0,'#59722f'));
    g.tri(foot,top,g.vertex(0,h,.022,'#91a848'));
    if (lotus) {
      for(let i=0;i<11;i++) {
        const a=i*tau/12, b=a+tau/12;
        g.tri(foot,g.vertex(.36*Math.cos(a),.01,.36*Math.sin(a),'#679555'),g.vertex(.36*Math.cos(b),.012,.36*Math.sin(b),'#80b264'));
      }
    }
  }
  for(let i=0;i<(lotus?16:6);i++) {
    const a=i*tau/(lotus?8:6)+(i>=8?.39:0), r=lotus?(i>=8?.16:.27):.115;
    const point=(turn:number,d:number,y:number,color:string)=>g.vertex(r*d*Math.cos(a+turn),h+y,r*d*Math.sin(a+turn),color);
    const height=lotus?(i>=8?.25:.16):.056;
    const left=point(-.44,.78,height*.47,'#ffcad2'), right=point(.44,.78,height*.61,'#fff1dc');
    const end=point(0,1,height,'#ffffff');
    g.tri(centre,left,right); g.tri(left,end,right);
  }
  return g.finish();
}

function mooncap() {
  const g=gardenGeometry();
  const tip=g.vertex(0,.64,0,'#ffffff');
  const band=(r:number,h:number,c:string)=>Array.from({length:10},(_,i)=>g.vertex(r*Math.cos(i*tau/10),h+.014*Math.sin(i*2),r*Math.sin(i*tau/10),c));
  const rings=[band(.07,0,'#27485e'),band(.038,.39,'#b1ffff'),band(.24,.37,'#ffffff'),band(.23,.41,'#a4fff6'),band(.16,.56,'#469edd')];
  for(let i=0;i<10;i++) {
    const j=(i+1)%10;
    for(let k=1;k<rings.length;k++) {
      const a=rings[k-1], b=rings[k];
      g.tri(a[i],a[j],b[i]);g.tri(a[j],b[j],b[i]);
    }
    g.tri(tip,rings[4][i],rings[4][j]);
  }
  return g.finish();
}

// A split, curled cherry petal catches the light on its folded lip.
function petal() {
  const g=gardenGeometry();
  const rib=g.vertex(0,0,0,'#ff8c91');
  const edge=[[0,-.88],[-.36,-.25],[-.47,.48],[-.23,.86],[0,.68],[.22,.9],[.46,.48],[.33,-.26]];
  const rim=edge.map(([x,z])=>g.vertex(x,x*x*.72+z*.13,z,z>0?'#ffd1aa':'#fc4379'));
  rim.forEach((n,i)=>g.tri(rib,n,rim[(i+1)%rim.length]));
  return g.finish();
}

// The hollow's spirits have a bell of light, two dark eyes, and trailing
// streamers. Keep the face visible as they bob above the cap clusters.
function lanternSpirit() {
  const g=gardenGeometry();
  const top=g.vertex(0,.81,0,'#fffed5');
  const rim=Array.from({length:11},(_,i)=>{
    const a=tau*i/10, x=Math.cos(a),z=Math.sin(a);
    return [g.vertex(x*.53,.37,z*.53,'#c2fffc'),g.vertex(x*.56,-.16,z*.56,'#70f7e2'),
      g.vertex(x*.34,-.43,z*.34,'#4dc7ef'),g.vertex(x*.29,-.77-.43*Math.cos(4*a),z*.29,'#4140bc')];
  });
  for(let i=0;i<10;i++) {
    const a=rim[i],b=rim[i+1];
    g.tri(top,a[0],b[0]);
    for(let j=0;j<3;j++) {
      g.tri(a[j],b[j],a[j+1]);
      if(j<2)g.tri(a[j+1],b[j],b[j+1]);
    }
  }
  for(const x of [-.22,.22]) {
    const k='#11163e';
    const top=g.vertex(x,.27,.55,k),bottom=g.vertex(x,-.012,.55,k);
    for(const side of [-1,1])g.tri(top,bottom,g.vertex(x+side*.074,.12,.55,k));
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

// A single indexed draw for each new mass planting. The bloom front runs in
// the vertex shader, including on small devices: never upload 4k transforms/frame.
export function createAwakening(id: GameSceneId, clock: {value:number}, nearPath:(x:number,z:number)=>boolean, crown: Vector3[]) {
  const group=new Group(); group.name='After the last repair';
  const {tide,visitor}=season(clock), random=gardenRandom(id.length*974+16), pose=new Object3D();
  const grove=id==='hub', lotus=id==='sunken_garden', caps=id==='mosslight_hollow', ridge=id==='cloudmill_ridge';
  const beds=grove?1340:ridge?2100:caps?510:lotus?139:4150;
  const material=new MeshBasicMaterial({vertexColors:true,side:DoubleSide});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{tide,visitor,clock});
    shader.vertexShader=`uniform float clock,tide; uniform vec2 visitor;\n`+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 base=instanceMatrix[3].xyz;
      float seed=fract(float(gl_InstanceID)*.61803);
      float arrival=${grove?'clamp((base.y-3.)*.09+length(base.xz)*.056,.0,.69)':lotus?'(base.x+18.)*.021':ridge?'(base.x+20.)*.018':caps?'length(base.xz)*.032':'(base.x+20.)*.016+.045*sin(base.z*.68)'};
      float age=tide-arrival-.059*seed;
      float opened=smoothstep(.0,.126,age);
      float crest=4.*opened*(1.-opened);
      vec3 transformed=position*(opened+.22*crest);
      transformed.xz*=.25+.75*opened;
      vec2 away=base.xz-visitor;
      float bend=1.-smoothstep(.12,1.,length(away));
      float wind=sin(clock*1.66+base.x*.77+base.z*.31);
      vec2 movement=vec2(.17,.075)*wind+${grove||lotus?'vec2(0.)':'away*bend*1.95'};
      ${ridge?'movement.x+=1.45*crest+.23+.22*sin(clock*2.-base.x*.91);':''}
      transformed+=transpose(mat3(instanceMatrix))*vec3(movement.x,0.,movement.y)*transformed.y*transformed.y;
      vColor.rgb*=.77+.22*seed+crest*1.8+${grove?'1.21':caps?'1.05+.45*sin(clock*2.-length(base.xz))':'.12'};
      if(position.y<.018 && base.y<.2) vColor.rgb=vec3(.09,.29,.105);
    `);
  };
  material.customProgramCacheKey=()=>`last-flush-${id}`;
  // The last, luminous layer belongs to the same branches as the blossom
  // sprays. It should recede with the trunk when the camera passes behind it.
  if (grove) treeSightline(material);
  const flush=new InstancedMesh(caps?mooncap():corolla(lotus,grove),material,beds);
  flush.name=grove?'Heart blossoms':lotus?'Cascading waterlilies':caps?'Choir of lantern caps':ridge?'Windbells':'Poppies after ash';
  const colors=grove||lotus?['#ff6796','#ffb0b2','#fff2cc']:caps?['#60ffd9','#e38aff','#75e7ff']:ridge?['#eef4ff','#a898ff','#ffe98e']:['#ff5159','#ffae40','#fff6d9','#f27aaa','#ffec6b'];
  const tint=new Color();
  const islands=Array.from({length:caps?68:130},()=>{
    const a=random()*tau, r=3+Math.sqrt(random())*15;
    return [Math.cos(a)*r,Math.sin(a)*r];
  });
  const pools=[[-12.85,3.95,4,2.4],[-.4,-4.55,4.8,1.86],[9.4,6.8,3.2,1.55],[1.8,-12.7,4,1.7]];
  let count=0;
  for(let i=0;i<beds*2 && count<beds;i++) {
    const a=random()*tau, r=Math.sqrt(random());
    let size=.63+random()*.73;
    if(grove) {
      pose.position.copy(crown[i%crown.length]).add(new Vector3(Math.cos(a)*r,.54-random()*.98,Math.sin(a)*r));
      size*=1.61;
    } else if(lotus) {
      const [x,z,w,d]=pools[i%4];
      pose.position.set(x+Math.cos(a)*r*w,.084,z+Math.sin(a)*r*d);
      size*=.89;
    } else {
      const [x,z]=islands[i%islands.length], spread=r*(caps?1:2.84);
      pose.position.set(x+Math.cos(a)*spread,0,z+Math.sin(a)*spread);
      if(nearPath(pose.position.x,pose.position.z)) continue;
      if(caps) size*=.58+random()**4*1.49;
    }
    pose.rotation.set(grove?random()*Math.PI:lotus?0:.14*random(),a,lotus?0:.28*(random()-.5));
    pose.scale.setScalar(size);pose.updateMatrix();flush.setMatrixAt(count,pose.matrix);
    flush.setColorAt(count++,tint.set(colors[(i+Math.floor(random()*2))%colors.length]));
  }
  flush.count=count;flush.computeBoundingSphere();group.add(flush);
  const swarmSize=grove?490:lotus?110:caps?40:ridge?34:96;
  const air=new MeshBasicMaterial({side:DoubleSide,vertexColors:true});
  air.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;
    shader.vertexShader=`uniform float clock; ${ridge?'attribute float wing;':''}\n`+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float flap=sin(clock*${ridge?'9.':'21.'}+float(gl_InstanceID)*4.);
      ${caps?`transformed.x+=smoothstep(.2,1.,-position.y)*.22*sin(clock*4.+position.y*4.);`:
        grove?`transformed.y+=position.z*position.z*.15;`:
        ridge?`transformed.y+=wing*max(0.,abs(position.x)-.06)*(.38+.65*flap);`:
        `transformed.y+=abs(position.x)*(.38+.65*flap);`}
      ${softenNearFlight}
      vColor.rgb*=${grove||caps?'3.7':ridge?'1.':'.91 + .14 * flap'};
    `);
  };
  air.customProgramCacheKey=()=>`flight-${id}`;
  const flock=new InstancedMesh(ridge?swallow():caps?lanternSpirit():grove?petal():wings(id),air,swarmSize);
  flock.name=grove?'Luminous petal fall':caps?'Lantern spirits':ridge?'Returning swallows':'First flight';
  flock.frustumCulled=false;group.add(flock);
  const seeds=Array.from({length:swarmSize},()=>[random(),random(),random()]);
  return {group, update(low:boolean,reduced:boolean) {
    flush.count=low?Math.ceil(count*.62):count;
    const p=tide.value, t=clock.value;
    flock.visible=!reduced && p>.12;
    if(!flock.visible) return;
    flock.count=low?Math.ceil(swarmSize*.62):swarmSize;
    for(let i=0;i<flock.count;i++) {
      const [u,v,w]=seeds[i], age=smooth(p-.22*u,.12,.62), phase=v*tau;
      const theta=phase+t*(.28+.32*w), radius=(2+12*w)*age;
      let size=.12+.11*u;
      pose.rotation.set(0,-theta,.2*Math.cos(theta));
      if(grove) {
        const drop=(v+t*.115)%1;
        pose.position.set(Math.cos(theta)*(1.4+4*w), (6+2*u)*(1-drop*age),1+Math.sin(theta)*(1.4+4*w));
        pose.rotation.set(theta*4,t+phase,phase);size*=.46*Math.sin(Math.PI*drop);
      } else if(ridge) {
        const arc=t*.26+u*.57+v*.16;
        pose.position.set(16*Math.sin(arc),5.4+v*3+.6*Math.sin(theta*2),-5+9*Math.cos(arc)+w*3);
        pose.rotation.y=arc+Math.PI/2;size*=5;
      } else {
        pose.position.set(Math.cos(theta)*radius,.25+age*(1+2.3*v+Math.sin(theta*3)*.61),Math.sin(theta)*radius);
        if(caps) {pose.rotation.set(0,.52*Math.sin(theta),.14*Math.cos(theta));size*=1.63;pose.position.y+=.48*Math.sin(t*2+phase);}
      }
      pose.scale.setScalar(age*size);pose.updateMatrix();flock.setMatrixAt(i,pose.matrix);
    }
    flock.instanceMatrix.needsUpdate=true;
  }};
}
