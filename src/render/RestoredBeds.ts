import { mooncapLight } from './MooncapLight';
import {
  Color, DoubleSide, Float32BufferAttribute, InstancedMesh, MeshLambertMaterial, Object3D,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { overlapsSpring } from './MosslightSprings';
import { inRidgeBrook } from './RidgeBrook';
import { season } from './Season';

const tau = Math.PI*2;
type Field = 'cloudmill_ridge' | 'mosslight_hollow' | 'cinder_meadow';

// One slightly leaning flower, repeated by the last tide. The vein, left
// and right lobes of each petal sit at different heights. A windbell folds
// upwards around the anthers, a poppy opens to a ruffled, translucent cup.
function flower(bell: boolean) {
  const g = gardenGeometry();
  const h = bell ? .41 : .46, petals = bell ? 6 : 5;
  const x = .041, z = -.013;
  const bottom = g.vertex(-.011,-.017,0,'#31543d');
  const bend = g.vertex(-.009,h*.51,.021,'#657d37');
  const join = g.vertex(x,h,z,'#73813b');
  for (const side of [-1,1]) {
    const edge = g.vertex(-.018+side*.013,h*.51,.025+side*.009,'#a2b14d');
    g.tri(bottom,bend,edge);
    g.tri(bend,edge,join);
  }
  for (let i=0; i<3; i++) {
    const a = i*2.4, c = Math.cos(a), s = Math.sin(a), y = h*(.19+.124*i);
    const root = g.vertex(-.012,y,.012,'#416238');
    const tip = g.vertex(.157*c,.126+y,.157*s,'#a6b748');
    const rib = g.vertex(.075*c,.114+y,.075*s,'#98b851');
    for (const sign of [-1,1]) {
      const lip = g.vertex(.068*c+.036*s*sign,.07+y,.068*s-.036*c*sign,'#588543');
      g.tri(root,rib,lip); g.tri(lip,rib,tip);
    }
  }

  const crown = g.vertexCount;
  const reach = bell ? .118 : .148;
  for (let i=0;i<petals;i++) {
    const a = tau*i/petals, c = Math.cos(a), s = Math.sin(a);
    const w = bell ? .051 : .084;
    const lift = bell ? .117 : .066+.018*Math.sin(i*3.82);
    const v = (r: number, cross: number, k: number, color: string) => {
      const dy = r*reach*s+w*cross*c;
      return g.vertex(x+r*reach*c-w*cross*s,h+lift*k+dy*.31,z+dy,color);
    };
    const root = v(.015,0,0, bell ? '#a879ba' : '#673451');
    const crease = v(.58,0,.27,'#ffe3a5');
    const tip = v(bell ? .99 : .928,0,bell ? 1.23 : .84,'#fff3dc');
    for (const sign of [-1,1]) {
      const edge = v(.51,sign*.72,.66,'#feb1c3');
      const rim = v(bell ? .77 : .84,sign*(bell ? .73 : .94),1.08,'#fff9ef');
      g.tri(root,edge,crease);
      g.tri(crease,edge,rim);
      g.tri(rim,tip,crease);
    }
  }
  const pollen = g.vertexCount;
  const top = g.vertex(x,h+(bell ? .087 : .046),z,'#ffe689');
  const ring = Array.from({length:10},(_,i)=>{
    const a = i*tau/10;
    return g.vertex(x+.031*Math.cos(a), h+.026-.009*(i%2), z+.031*Math.sin(a),
      i%2 ? '#ffffa9' : bell ? '#ae5d40' : '#44203d');
  });
  ring.forEach((n,i) => g.tri(n,top,ring[(i+1)%ring.length]));
  const geometry = g.finish();
  // Dyes belong to petals only. Keep green leaves and sunny anthers in a
  // stand of scarlet flowers, even though all three share one draw.
  geometry.setAttribute('dyed',new Float32BufferAttribute(new Float32Array(g.vertexCount).fill(1,crown,pollen),1));
  return geometry;
}

// Curved stems, pleated gills and a scalloped, gently lopsided cap. The
// last row closes to one point rather than a ring of degenerate triangles.
function mooncap() {
  const g = gardenGeometry();
  const sides = 24;
  const profile: [number,number,string][] = [
    [.058,-.016,'#345068'], [.046,.072,'#756188'], [.026,.235,'#eac6af'],
    [.032,.354,'#f3dcaf'], [.138,.339,'#c599c1'], [.234,.381,'#fff4c7'],
    [.244,.407,'#e2ffff'], [.213,.464,'#51a4bf'], [.156,.538,'#7a78ab'],
    [.093,.584,'#97c4dc'], [.041,.607,'#e4f3ff'],
  ];
  let prev: number[] = [];
  profile.forEach(([radius,y,tint],k)=>{
    const row = Array.from({length:sides},(_,i)=>{
      const a=i*tau/sides;
      const ripple = Math.sin(a*5+.7)*.046 + Math.sin(3*a)*.062;
      const pleat = k===4 && i%2===0;
      const r = radius*(1+ripple);
      const dx = k<4 ? -.042*Math.cos(y*9.) : .041;
      return g.vertex(dx+r*Math.cos(a),y + r*(.113*Math.sin(a)+ripple*.58) + (pleat ? .02 : 0),
        r*Math.sin(a),pleat ? '#8266a7' : tint);
    });
    if (k>0) {
      for(let i=0;i<sides;i++){
        const j = (i+1)%sides;
        g.tri(prev[i],row[i],prev[j]); g.tri(prev[j],row[i],row[j]);
      }
    }
    prev=row;
  });
  const top=g.vertex(.041,.616,0,'#f2ffff');
  prev.forEach((n,i)=>g.tri(n,top,prev[(i+1)%sides]));
  return g.finish();
}

const petalGlaze = `
  float rim = 1.-saturate(abs(dot(normal,normalize(vViewPosition))));
  float bloom = smoothstep(.35,.42,vPetal.y);
  vec2 p = vPetal.xz-vec2(.041,-.013);
  float veins = sin(39.*atan(p.y,p.x+.00001)+length(p)*20.);
  float edge = smoothstep(.039,.133,length(p));
  float detail = 1.-smoothstep(.003,.014,length(fwidth(p)));
  outgoingLight *= 1.+.095*veins*detail*edge;
  outgoingLight += diffuseColor.rgb*bloom*(.24+.29*rim+.22*edge);
  outgoingLight += vec3(.17,.084,.031)*rim*rim*edge*bloom;
`;

export function landBlossoms(id: Field, clock: {value:number}, nearPath:(x:number,z:number)=>boolean, random: () => number) {
  const {tide,visitor}=season(clock), pose=new Object3D();
  const caps=id==='mosslight_hollow', ridge=id==='cloudmill_ridge';
  const wet = caps ? overlapsSpring : ridge ? inRidgeBrook : undefined;
  const beds=ridge?2100:caps?510:4150;
  const material = new MeshLambertMaterial({vertexColors:true,side:DoubleSide});
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{tide,visitor,clock});
    const varyings = 'varying vec3 vPetal; varying vec3 vLight;\n';
    shader.vertexShader = varyings + (caps ? '' : 'attribute float dyed;\n') +
      'uniform float clock,tide; uniform vec2 visitor;\n' +
      shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 base=instanceMatrix[3].xyz;
        // Instance slots are compacted against the view. The phase and
        // tint must follow a stationary root as it moves between slots.
        float seed=fract(dot(base.xz,vec2(1.257,1.871)));
        float arrival=${ridge?'(base.x+20.)*.018':caps?'length(base.xz)*.032':'(base.x+20.)*.016+.045*sin(base.z*.68)'};
        float age=tide-arrival-.059*seed;
        float opened=smoothstep(.0,.126,age);
        float crest=4.*opened*(1.-opened);
        vec3 transformed=position*(opened+.22*crest);
        transformed.xz*=.25+.75*opened;
        vec2 away=base.xz-visitor;
        float bend=1.-smoothstep(.12,1.,length(away));
        float wind=sin(clock*1.66+base.x*.77+base.z*.31);
        vec2 movement=vec2(.17,.075)*wind+away*bend*1.95;
        ${ridge?'movement.x+=1.45*crest+.23+.22*sin(clock*2.-base.x*.91);':''}
        ${caps?'movement*=.33;':''}
        transformed+=transpose(mat3(instanceMatrix))*vec3(movement.x,0.,movement.y)*transformed.y*transformed.y;
        vColor.rgb = mix(color,vColor.rgb,${caps?'smoothstep(.24,.365,position.y)':'dyed'});
        vColor.rgb *= .84+.22*seed;
        vPetal = position;
        vLight = vec3(crest,clock*1.45 - length(base.xz) + .32*seed, seed);
      `);
    if (caps) mooncapLight(shader);
    shader.fragmentShader=varyings+shader.fragmentShader.replace('#include <opaque_fragment>',`
      ${caps?'':petalGlaze}
      outgoingLight += (diffuseColor.rgb + vec3(.48,.23,.055)) * vLight.x*1.32;
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>`last-flush-${id}`;
  const flush=new InstancedMesh(caps?mooncap():flower(ridge),material,beds);
  flush.receiveShadow=true;
  if (caps) {
    flush.geometry.userData.reflectInPond = true;
    material.userData.mooncap = true;
  }
  flush.name=caps?'Choir of lantern caps':ridge?'Windbells':'Poppies after ash';
  const colors=caps?['#60f5d9','#eaa4ff','#83deff']:ridge?['#eef4ff','#ad9aff','#ffe98e']:['#ff3f39','#ff981d','#fff7dc','#f35d89','#ffe360'];
  const tint=new Color();
  const islands=Array.from({length:caps?68:130},()=>{
    const a=random()*tau, r=3+Math.sqrt(random())*15;
    return [Math.cos(a)*r,Math.sin(a)*r];
  });
  const capsSeen: [number,number,number][] = [];
  let count=0;
  for(let i=0;i<beds*(caps ? 5 : 2) && count<beds;i++) {
    const a=random()*tau, r=Math.sqrt(random());
    let size=.63+random()*.73;
    const [x,z]=islands[i%islands.length], spread=r*(caps?1:2.84);
    pose.position.set(x+Math.cos(a)*spread,0,z+Math.sin(a)*spread);
    if(nearPath(pose.position.x,pose.position.z) || wet?.(pose.position.x,pose.position.z)) continue;
    if (caps) {
      size *= .58+random()**4*1.41;
      // Small caps can nest beneath a larger one. Twins at the same
      // height need enough room for both scalloped rims to show.
      const {x, z} = pose.position;
      const crowded = capsSeen.some(([cx,cz,s]) => {
        const room = (s+size) * (Math.abs(s-size)<.38 ? .241 : .166);
        return (x-cx)**2+(z-cz)**2 < room*room;
      });
      if(crowded) continue;
      capsSeen.push([x,z,size]);
    }
    pose.rotation.set(.14*random(),a,.28*(random()-.5));
    pose.scale.setScalar(size);pose.updateMatrix();flush.setMatrixAt(count,pose.matrix);
    flush.setColorAt(count++,tint.set(colors[(i+Math.floor(random()*2))%colors.length]));
  }
  flush.count=count;flush.computeBoundingSphere();
  return flush;
}
