import { MathUtils, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { GROVE_ARRIVAL, REGION_LAYOUTS } from '../content/layout/worldLayout';
import { FirstFlight } from './FirstFlight';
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
      // Rise from the returning villagers to the highest spray. A bowed
      // dolly keeps the whole blossoming crown in frame as we cross center.
      eye.set(-4.9+9.8*p,2.31+3.82*p,12.36-1.22*p+.45*Math.sin(Math.PI*p));
      at.set(0,4.1+.55*p,.51);break;
  }
  if (id==='hub') {
    // On portrait screens travel along the clear aisle between the two
    // pairs of path trees. Backing up along the lens would hit a trunk.
    const retreat = Math.max(0,12.65/aspect-10.48);
    eye.z = Math.min(eye.z + retreat, GROVE_ARRIVAL.arch[2]-1.08-.55*p);
    eye.x *= 1 - .85*narrow;
    eye.y += .67*narrow*(1-p);
  } else eye.lerp(at,-narrow*.22);
  const origin = new Vector3(...REGION_LAYOUTS[id==='hub'?'heart_grove':id].center);
  return {eye:eye.add(origin),at:at.add(origin)};
}

/** Owns the camera only while controls are suspended. No save or story writes. */
export class GardenShot {
  readonly overlay=document.createElement('section');
  private readonly caption=document.createElement('p');
  private readonly veil=document.createElement('div');
  private readonly start;
  private readonly rotation;
  private readonly guide?: FirstFlight;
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
    if (id === 'path' && !reduced) this.guide = new FirstFlight(scene, this.start);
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
      if (this.guide) {
        this.guide.trace(camera, this.age);
        camera.quaternion.slerp(this.rotation,smooth(this.age,4.25,7.78));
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
