import {
  Color, DoubleSide, InstancedMesh, MeshLambertMaterial, Object3D, type BufferGeometry,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { wet } from './Meadow';
import { season } from './Season';
import { gardenRandom } from './ValleySky';
import type { GameSceneId } from './regions/types';
import type { paintValleyGround } from './ValleyGround';

const grasses = {
  hub:              ['#24412f','#729744','#c5cc69','#fce6ac'],
  cinder_meadow:    ['#384528','#a09e31','#e4bb54','#ffd479'],
  cloudmill_ridge:  ['#305350','#7b9c83','#cede9a','#fff1af'],
  mosslight_hollow: ['#143a3d','#389c81','#82cca0','#a2fddd'],
  sunken_garden:    ['#1c4f3c','#669745','#b3d36e','#ffdf89'],
} as const;

// Overlapping slivers of shale with the lower rim buried in the road.
// One asymmetric shelf and two chips break up the sunlit edge.
function gravel() {
  const g = gardenGeometry();
  const rand = gardenRandom(18571);
  function stone(x: number,z: number,w: number,h: number,segments: number) {
    const center = g.vertex(x+w*.09,h,z,'#ceb389');
    const top: number[] = [], base: number[] = [];
    for (let i=0;i<segments;i++) {
      const a = i*2*Math.PI/segments;
      const r = w*(.75+.31*rand()), u=r*Math.cos(a), v=.68*r*Math.sin(a);
      top.push(g.vertex(x+u*.86,h*(.59+.32*rand()),z+v*.88,i%3 === 0 ? '#b8a17e' : '#d6bd98'));
      base.push(g.vertex(x+u,-.009,z+v,'#5a514e'));
    }
    for (let i=0;i<segments;i++) {
      const j=(i+1)%segments;
      g.tri(center,top[j],top[i]); g.tri(top[i],top[j],base[i]); g.tri(base[i],top[j],base[j]);
    }
  }
  stone(0,0,.126,.024,7);
  stone(-.014,.113,.045,.019,5);
  stone(-.118,-.046,.033,.014,4);
  return g.finish();
}

function oats(id: GameSceneId) {
  const [root,grass,tip,seed] = grasses[id];
  const g = gardenGeometry(), random = gardenRandom(417);
  // Fine curved blades among the broad leaves. Different lengths and leans
  // let the waving seeds catch the backlight just above a low patch.
  for (let i=0;i<14;i++) {
    const a=i*2.4, c=Math.cos(a), s=Math.sin(a);
    const x=random()*.48-.24,z=random()*.46-.23;
    const w=.008+.012*random(), h=i===0?.415:.095+.154*random();
    const span=i===0?.095:.07+random()*.13;
    const v=(t:number,k:number,tint:string)=>{
      const distance = span*t*t;
      return g.vertex(x+c*distance-s*k*w,h*t-.015,z+s*distance+c*k*w,tint);
    };
    const start=v(0,-1,root), toe=v(0,1,root);
    const l=v(.56,-.64,grass), r=v(.56,.64,grass), end=v(1,0,tip);
    g.tri(start,toe,l); g.tri(l,toe,r); g.tri(l,r,end);
    if (i===0) {
      for(let j=0;j<5;j++){
        const t=.72+j*.053, side=(j%2 ? 1 : -1);
        g.tri(v(t,0,grass),v(t+.069,side*(2.1-j*.205),seed),v(t+.087,0,tip));
      }
    }
  }
  return g.finish();
}

function makeBatch(geometry: BufferGeometry, title: string, count: number) {
  const material = new MeshLambertMaterial({vertexColors:true,side:DoubleSide});
  const batch = new InstancedMesh(geometry,material,count);
  batch.name = title;
  batch.receiveShadow = true;
  return batch;
}

export function pathEdges(id: GameSceneId, ground: ReturnType<typeof paintValleyGround>,
  heightAt: (x:number,z:number)=>number, clock: {value:number}) {
  const random=gardenRandom(5531+id.length);
  const stones=makeBatch(gravel(),'Worn path gravel',640);
  const tufts=makeBatch(oats(id),'Bent seed heads',2350);
  const state = season(clock);
  stones.userData.rootRadius=.144;
  tufts.userData.rootRadius=.256;
  const fadeEnd = 19;
  tufts.userData.fadeEnd = fadeEnd;
  tufts.material.onBeforeCompile = shader => {
    shader.uniforms.breeze=clock;
    shader.uniforms.visitor=state.visitor;
    shader.uniforms.tide=state.tide;
    shader.vertexShader = 'uniform float breeze,tide; uniform vec2 visitor;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 root = instanceMatrix[3].xz;
        vec2 away = root - visitor;
        float brush = 1.-smoothstep(.13,.86,length(away));
        float gust = sin(dot(root,vec2(.74,.53))+breeze*1.51)+.33*sin(root.x*2.5-breeze*.91);
        float dist = length((modelViewMatrix*instanceMatrix[3]).xyz);
        float visible = 1.-smoothstep(9.,${fadeEnd}.,dist);
        // Leave the roots in the ground until the tips have disappeared.
        transformed.y *= visible*(1.-.63*brush);
        transformed.y -= (1.-visible)*.047;
        vec2 wind = vec2(.48,.16)*gust + 4.*away*brush;
        vec2 lean = vec2(dot(wind,instanceMatrix[0].xz),dot(wind,instanceMatrix[2].xz));
        transformed.xz += lean*transformed.y*transformed.y;
        vColor.rgb *= .79 + .34*tide + .22*smoothstep(.04,.3,position.y)*(.68+.31*gust);
      `);
  };
  const pose=new Object3D(), color=new Color();
  let gravelCount=0, grassCount=0;
  const plant=(x:number,z:number,size:number)=>{
    if (grassCount>=tufts.count || ground.nearPath(x,z) || wet(id,x,z)) return;
    pose.position.set(x,heightAt(x,z),z);
    pose.rotation.y=random()*Math.PI*2;
    const tall = id==='cinder_meadow' ? 1.19 : id==='mosslight_hollow' ? .75 : 1;
    pose.scale.set(size,size*(.42+.8*random())*tall,size);
    pose.updateMatrix();
    tufts.setMatrixAt(grassCount,pose.matrix);
    tufts.setColorAt(grassCount++,color.setScalar(.67+.55*random()));
  };

  // Different stretches of path have their own density. Low quality takes
  // a prefix, so interleave all routes instead of leaving the later ones bare.
  const sections = ground.routes.flatMap(route => route.slice(1).map((p,i) => {
    const [x,z]=route[i], dx=p[0]-x,dz=p[1]-z;
    return {x,z,dx,dz,length:Math.hypot(dx,dz)};
  }));
  for(let i=0; i<21; i++) for(const {x,z,dx,dz,length} of sections) {
    if (length<.01 || i>length*5.8) continue;
    const t=random(), side=(random()<.5?-1:1);
    const u=x+t*dx,v=z+t*dz;
    const margin=(id==='hub'?.78:1.23);
    const offset=margin*(.28+.75*random())*side;
    const a=u+dz*offset/length,b=v-dx*offset/length;
    if (gravelCount<stones.count && ground.nearPath(a,b) && !wet(id,a,b)) {
      const size=.27+1.12*random()**2;
      pose.position.set(a,heightAt(a,b),b);
      pose.rotation.y=Math.atan2(-dz,dx)+random()*1.51-.75;
      pose.scale.set(size,Math.min(.94,size),size*(.57+.63*random()));
      pose.updateMatrix();
      stones.setMatrixAt(gravelCount,pose.matrix);
      const shade = .45+.54*random();
      stones.setColorAt(gravelCount++,color.setRGB(shade,shade,shade*(id==='cloudmill_ridge'?1.33:1)));
    }
    const verge=(margin+.06+random()*.73)*side;
    for(let j=0;j<3;j++){
      plant(u+dz*verge/length+.62*random()-.31,v-dx*verge/length+.62*random()-.31,.7+.6*random());
    }
  }
  // Smaller drifts carry the same silhouette across the open lawn.
  for (let i=0;i<810&&grassCount<tufts.count;i++) {
    const x=random()*42-21,z=random()*42-21;
    if (x*x+z*z>440) continue;
    const size=.67+random()*.76;
    for (let j=0;j<3;j++)plant(x+random()-.5,z+random()-.5,size);
  }
  stones.count=gravelCount; tufts.count=grassCount;
  return [stones,tufts];
}
