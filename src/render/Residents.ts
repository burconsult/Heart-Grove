import { DoubleSide, InstancedMesh, MathUtils, MeshBasicMaterial, Object3D, Vector3, type Scene } from 'three';
import { TraversalCollisionSystem, type TraversalCollider } from '../player/TraversalCollisionSystem';
import type { NPC } from '../entities/NPC';
import { strideRadiansPerMetre } from '../assets/GuideSteps';
import { swallow } from './Awakening';
import { softenNearFlight } from './Butterflies';

/** A short out-and-back inspection, chosen once against the same obstacle
 * shapes as traversal. Never route through a solid, even at the turn. */
export function inspectionWalk(at: Vector3, solids: TraversalCollider[], yaw: number) {
  const survey = new TraversalCollisionSystem(solids,59,.36);
  for (const reach of [2.25,1.6,.9]) for (let i=0;i<16;i++) {
    const angle=yaw + (i%2 ? -1:1)*Math.ceil(i/2)*Math.PI/8;
    const step=new Vector3(Math.sin(angle),0,Math.cos(angle)).multiplyScalar(reach);
    if (survey.move(at,step).distanceToSquared(at.clone().add(step))<.00001) return step;
  }
  return new Vector3();
}

/** Only pocket keepers patrol. Story marks and festival positions stay fixed. */
export function keeperRounds(npc:NPC, colliders:TraversalCollider[]) {
  const at=npc.object.position, home=at.clone(), face=npc.object.userData.baseRotationY;
  const step=inspectionWalk(home,colliders,face);
  const solid={kind:'circle' as const,x:at.x,z:at.z,radius:.25};
  colliders.push(solid);
  let age=0, armed=true, wave=0, cooldown=0, stride=0, settle=0;
  return (delta:number, reduced:boolean, player?:Vector3)=>{
    if(!player) return;
    const distance=Math.hypot(at.x-player.x,at.z-player.z);
    if(distance>5.1) armed=true;
    const busy=npc.busy || reduced;
    if(!busy && armed && distance<3.85 && cooldown<=0) {
      armed=false;wave=1.96;cooldown=15;
    }
    cooldown-=delta;
    wave=busy?0:Math.max(0,wave-delta);
    let gait=0;
    // Finish planting both feet before starting off again. Crossing the
    // edge of the greeting circle must not restart a stride every frame.
    settle=busy || distance<=4.1 || wave>0 ? .62 : Math.max(0,settle-delta);
    if(!settle && step.lengthSq()>0) {
      age=(age+delta)%21;
      const t=MathUtils.smoothstep(age,4,9)-MathUtils.smoothstep(age,13,18);
      const beforeX=at.x,beforeZ=at.z;
      at.copy(home).addScaledVector(step,t);
      solid.x=at.x;solid.z=at.z;
      const travel=Math.hypot(at.x-beforeX,at.z-beforeZ);
      stride+=travel*strideRadiansPerMetre;
      gait=Math.min(1,travel/Math.max(.00001,delta*.52));
      npc.object.userData.baseRotationY=age>3.3 && age<17.99 ? Math.atan2(step.x,step.z)+(age>12.3?Math.PI:0) : face;
    }
    npc.rounds(stride,gait,wave>0?Math.sin(wave*Math.PI/1.96):0);
  };
}

export class FlightCycle {
  private age=0;
  airborne=false;
  tick(dt:number, distance:number) {
    if (!this.airborne && distance<2.9) this.airborne=true;
    if(this.airborne) {
      // Hold the orbit if someone is standing on the landing patch.
      this.age=Math.min(distance<3.6?5.5:8.6,this.age+dt);
      if(this.age>=8.6){this.airborne=false;this.age=0;}
    }
    return this.age;
  }
}

/** A flock feeds just ahead of the arrival mark, rises in staggered pairs,
 * wheels away into the clearing and folds its wings back over the same roots. */
export function groundBirds(scene:Scene, arrival:Vector3, yaw:number) {
  const patch=new Vector3(arrival.x+Math.sin(yaw)*4.35,.09,arrival.z+Math.cos(yaw)*4.35);
  const feathers=new MeshBasicMaterial({vertexColors:true, side:DoubleSide});
  const flight={value:0}, time={value:0};
  feathers.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{flight,time});
    shader.vertexShader=`attribute float wing; uniform float flight,time;\n`+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float spread=smoothstep(.0,.32,flight-.064*float(gl_InstanceID))*(1.-smoothstep(7.8,8.55,flight));
      float beat=sin(time*17.+float(gl_InstanceID)*3.);
      float span = wing * max(0., abs(position.x) - .06);
      transformed.y += span * (.45 + .67 * beat) * spread;
      transformed.x -= sign(position.x) * span * .9 * (1.-spread);
      transformed.z -= span * .36 * (1.-spread);
      ${softenNearFlight}
    `);
  };
  const flock=new InstancedMesh(swallow(),feathers,7);
  flock.name='Seed gleaners';flock.frustumCulled=false;scene.add(flock);
  const pose=new Object3D(), cycle=new FlightCycle();
  return (dt:number,reduced:boolean,player?:Vector3)=>{
    const distance=player?Math.hypot(player.x-patch.x,player.z-patch.z):100;
    if(!reduced) time.value+=dt;
    const t=time.value;
    const age=flight.value=reduced?0:cycle.tick(dt,distance);
    for(let i=0;i<7;i++) {
      const a=i*2.39, f=MathUtils.smoothstep(age-i*.064,0,1.56)*(1-MathUtils.smoothstep(age,5.88,8.55));
      const turn=t*.96+a*.24;
      const hop=Math.pow(Math.max(0,Math.sin(t*2.3+i*17)),12);
      const reach=f*(3.6+.28*i);
      pose.position.set(patch.x+Math.sin(a)*(1+i*.14)+reach*Math.sin(turn),
        patch.y+.11*hop+f*(3.45+i*.3+.56*Math.cos(turn*2)),patch.z+Math.cos(a)+reach*Math.cos(turn));
      pose.rotation.set(.37*Math.sin(t*4+i)*(1-f)-.34*f, f>.04?turn+Math.PI/2:a+Math.floor((t+i)*.38)*1.34,.29*f);
      pose.scale.setScalar(.47+.033*i);pose.updateMatrix();flock.setMatrixAt(i,pose.matrix);
    }
    flock.instanceMatrix.needsUpdate=true;
  };
}
