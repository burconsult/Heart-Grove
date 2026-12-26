import { DoubleSide, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { gardenRandom } from './ValleySky';

// Small groups launched together from beyond the trees. Each paper shell,
// reed hoop and folded top is part of the same instanced draw. The open
// base shows the light inside when a player looks straight up.
export function skyLanterns(clock:{value:number}, dusk:{value:number}) {
  const g = gardenGeometry(), sides=10;
  const profile: [number,number,string][] = [
    [-.247,.114,'#86411a'],[-.218,.126,'#ff995b'],[-.175,.141,'#ffeba5'],
    [-.114,.164,'#fff8b7'],[.036,.188,'#ffab65'],[.19,.182,'#ee532f'],
    [.244,.152,'#ff8345'],[.266,.097,'#ec5f25'],
  ];
  let row:number[] = [];
  const heart = g.vertex(0,-.198,0,'#fff7ac');
  const top = g.vertex(0,.268,0,'#f8992a');
  for(const [y,r,color] of profile) {
    const next = Array.from({length:sides},(_,i)=>{
      const a = i*Math.PI*2/sides;
      return g.vertex(Math.sin(a)*r,y,Math.cos(a)*r,color);
    });
    for(let i=0;i<sides;i++) {
      const j=(i+1)%sides;
      if(!row.length) g.tri(next[i],heart,next[j]);
      else {
        g.tri(row[i],row[j],next[i]);
        g.tri(next[i],row[j],next[j]);
      }
    }
    row=next;
  }
  row.forEach((n,i)=>g.tri(n,row[(i+1)%sides],top));
  const paper = new MeshBasicMaterial({vertexColors:true,side:DoubleSide});
  paper.onBeforeCompile = shader=>{
    shader.uniforms.lanternTime = clock;
    shader.uniforms.evening = dusk;
    shader.vertexShader = 'uniform float lanternTime, evening;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        float id = float(gl_InstanceID);
        float phase = id*2.399;
        float rate = .018+.009*fract(phase*3.91);
        float age = fract(phase + rate*lanternTime);
        float distant = 1.-smoothstep(.825,1.,age);
        float lift = smoothstep(.0,.09,age)*distant*smoothstep(.4,.95,evening);
        float pulse = .82+.11*sin(2.63*lanternTime+phase)+.07*sin(4.31*lanternTime+id);
        float roll = .118*sin(phase+.92*lanternTime);
        transformed.xy = mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*position.xy;
        transformed *= lift;
        transformed.x += .62*sin(phase+.24*lanternTime) + age*3.2;
        transformed.z += .26*cos(phase+.31*lanternTime);
        transformed.y += age*(11.7+2.4*cos(phase)) + .09*sin(id+lanternTime);
        float warmth = 1.-smoothstep(.09,.41,abs(position.y+.142));
        vColor.rgb *= (.86+3.12*warmth)*pulse;
        vColor.gb *= vec2(.72+.28*fract(id*.52),.5+.48*fract(id*.203));
      `);
  };
  const pose = new Object3D(), random = gardenRandom(597);
  const fleet = new InstancedMesh(g.finish(),paper,57);
  fleet.name = 'Wishes over the treeline';
  fleet.userData.cameraPassThrough = true;
  fleet.frustumCulled = false;
  for(let i=0;i<fleet.count;i++) {
    const a = Math.floor(i/3)*2.4+random()*.24;
    const r = 19+random()*19;
    pose.position.set(Math.cos(a)*r,4.9+random()*2.6,Math.sin(a)*r);
    pose.scale.setScalar(.78+random()*.54);
    pose.updateMatrix();
    fleet.setMatrixAt(i,pose.matrix);
  }
  return fleet;
}
