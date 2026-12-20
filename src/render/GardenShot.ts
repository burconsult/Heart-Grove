import { AdditiveBlending, CatmullRomCurve3, DoubleSide, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, ShaderMaterial, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { GROVE_ARRIVAL, REGION_LAYOUTS } from '../content/layout/worldLayout';
import { wings } from './Butterflies';
import type { GameSceneId } from './regions/types';

const smooth = MathUtils.smoothstep;
export type Shot = 'path' | GameSceneId;

// A wide travelling master in each pocket. The focus tracks the front, not
// the fixed order of the tasks. Coordinates are relative to the island.
export function survey(id: GameSceneId, p: number, aspect: number) {
  const eye = new Vector3(), at = new Vector3();
  const narrow = 1-smooth(aspect,.53,1.4);
  switch(id) {
    case 'sunken_garden':
      eye.set(-10+17*p,9+3*Math.sin(p*Math.PI),12+2*p);
      at.set(-9+15*p,.2,0); break;
    case 'cinder_meadow':
      eye.set(-12+21*p,4+6*Math.sin(Math.PI*p),13+3*p);
      at.set(-8+15*p,.75,-1);break;
    case 'mosslight_hollow':
      eye.set(-3+7*p,4.6-2.1*p,10.6+1.3*p);
      at.set(0,1.4+1.61*p,-3);break;
    case 'cloudmill_ridge':
      eye.set(-8+16*p,4+2.1*p,13-3*p);
      at.set(0,3.3,-3);break;
    case 'hub':
      eye.set(-4.2+8.4*p,2.25+3.5*p,10-1.7*p);
      at.set(0,3.35+1.36*p,.7);break;
  }
  eye.lerp(at,-narrow*(id==='hub'?.55:.22));
  const origin = new Vector3(...REGION_LAYOUTS[id==='hub'?'heart_grove':id].center);
  return {eye:eye.add(origin),at:at.add(origin)};
}

function moth(scene:Scene) {
  const wing=new Mesh(wings('hub'),new MeshBasicMaterial({vertexColors:true,side:DoubleSide,color:0xffdb79}));
  wing.name='First light';wing.material.color.multiplyScalar(3.6);
  const time={value:0};
  wing.material.onBeforeCompile=shader=>{
    shader.uniforms.age=time;
    shader.vertexShader=`uniform float age; attribute float wing;\n`+shader.vertexShader.replace('#include <begin_vertex>',`
      float angle=wing*(.43+.84*sin(age*16.5));
      vec3 transformed=vec3(position.x*cos(angle)-position.y*sin(angle),position.x*sin(angle)+position.y*cos(angle),position.z);
    `);
  };
  const dust=new InstancedMesh(new PlaneGeometry(),new ShaderMaterial({
    transparent:true,depthWrite:false,blending:AdditiveBlending,
    vertexShader:`varying vec2 q;void main(){q=uv*2.-1.;vec4 v=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);v.xy+=position.xy*instanceMatrix[0].x;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 q;void main(){float d=dot(q,q);gl_FragColor=vec4(1.,.61,.174,.31*exp(-d*5.)+.83*exp(-d*88.));
    #include <colorspace_fragment>
    }`,
  }),29);
  dust.frustumCulled=false;
  scene.add(wing,dust);
  const trail=new Object3D();
  return {
    draw(at:(seconds:number)=>Vector3,age:number,size:number) {
      time.value=age;
      wing.position.copy(at(age));wing.scale.setScalar(.245*size);
      wing.rotation.set(.57+.23*Math.sin(age*4),.64*Math.cos(age*2),.4*Math.sin(age*2));
      for(let i=0;i<dust.count;i++) {
        const tail=i/dust.count;
        trail.position.copy(at(Math.max(0,age-tail*.35)));
        trail.position.x+=Math.sin(i*51+age*2)*tail*.25;
        trail.position.y+=Math.cos(i*93-age*2)*tail*.21;
        trail.scale.setScalar((i===0?1.54:.23*(1-tail))*size);
        trail.updateMatrix();dust.setMatrixAt(i,trail.matrix);
      }
      dust.instanceMatrix.needsUpdate=true;
    },
    dispose(){scene.remove(wing,dust);dust.dispose();for(const mesh of [wing,dust]) {mesh.geometry.dispose();mesh.material.dispose();}},
  };
}

/** Owns the camera only while controls are suspended. No save or story writes. */
export class GardenShot {
  readonly overlay=document.createElement('section');
  private readonly caption=document.createElement('p');
  private readonly veil=document.createElement('div');
  private readonly start;
  private readonly rotation;
  private readonly trail?: CatmullRomCurve3;
  private readonly guide?: ReturnType<typeof moth>;
  private readonly duration:number;
  private age=0;
  spoken=false;
  constructor(private root:HTMLElement, private camera:PerspectiveCamera, scene:Scene,
    readonly id:Shot, private reduced:boolean, skip:()=>void) {
    // The survey moves independently of the walking camera. Its former
    // sightline must not remove trees from a wide shot.
    if (camera.userData.gardenFocus) camera.userData.gardenFocus.w = 0;
    this.start=camera.position.clone();this.rotation=camera.quaternion.clone();
    this.duration=id==='path'?(reduced?5.8:8.6):reduced?1.45:6.6;
    if(id==='path'&&!reduced) {
      // Stay inside the authored south-path gap. The sleeping crown is at
      // the far end of the path; don't teleport the player past the wick.
      const [x,,z] = GROVE_ARRIVAL.arch;
      this.trail = new CatmullRomCurve3([
        new Vector3(-4.1, 7.5, z + 12), new Vector3(-1.4, 3.8, z + 7),
        new Vector3(x, 1.8, z + 3), new Vector3(x, 1.52, z), this.start,
      ]);
      this.guide=moth(scene);
    }
    this.overlay.className='garden-shot';this.overlay.dataset.shot=id;
    const button=document.createElement('button');button.textContent='Skip';button.onclick=skip;
    this.caption.setAttribute('role','status');
    this.overlay.append(this.veil,this.caption,button);root.append(this.overlay);
    root.classList.add('in-shot');button.focus({preventScroll:true});
  }
  get cue(){return !this.spoken && this.id==='path' && this.age>=(this.reduced?0:2.07);}
  say(text:string){this.spoken=true;this.caption.textContent=text;}
  draw(seconds:number, holding:boolean, grow?:(p:number)=>void) {
    this.age+=Math.min(seconds,.12);
    const p=Math.min(1,this.age/this.duration);
    const camera=this.camera;
    if(this.id==='path') {
      if(this.trail) {
        const fly=(t:number)=>this.trail!.getPoint(smooth(t,-1.35,7.46));
        const at=(t:number)=>{
          const a=fly(t+.54), drift=1-smooth(t,4,7.8);
          a.x+=Math.sin(t*2.45)*.73*drift;
          a.y+=Math.sin(t*3.75)*.32-.83;
          a.z-=3.15;
          return a.lerp(new Vector3(...GROVE_ARRIVAL.lantern).setY(1.7),smooth(t,5.35,8.2));
        };
        camera.position.copy(fly(this.age));
        camera.lookAt(at(this.age));
        camera.quaternion.slerp(this.rotation,smooth(this.age,4.25,7.78));
        this.guide?.draw(at,this.age,1-smooth(p,.79,.96));
      }
      this.veil.style.opacity=String(this.reduced?0:1-smooth(p,0,.08));
    } else {
      const beat=this.reduced?.6:smooth(p,.03,.97);
      const {eye,at}=survey(this.id,beat,camera.aspect);
      if(!this.reduced) {
        camera.position.copy(eye);camera.lookAt(at);
        this.veil.style.opacity=String(1-smooth(p,0,.09)+smooth(p,.944,1));
      } else this.veil.style.opacity='0';
      grow?.(this.reduced?1:smooth(p,.04,.87));
    }
    return p===1 && (!holding || this.age>this.duration+2.5);
  }
  dispose(){
    this.guide?.dispose();this.overlay.remove();this.root.classList.remove('in-shot');
    this.camera.position.copy(this.start);this.camera.quaternion.copy(this.rotation);
  }
}
