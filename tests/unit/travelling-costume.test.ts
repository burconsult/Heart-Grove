import { Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { sculptDigit } from '../../src/assets/GardenerHands';
import { GroveFigureSculpt } from '../../src/assets/GroveFigureSculpt';
import { sculptGrip } from '../../src/assets/GroveGuideWardrobe';
import { travelResponse } from '../../src/assets/TravellingCloth';
import { buildPlayerAvatar } from '../../src/player/PlayerAvatar';

vi.mock('../../src/assets/GroundingShadow', () => ({
  createGroundingShadow: () => new Mesh(undefined, new MeshBasicMaterial()),
}));

describe('travelling costume', () => {
  it('carries a change of direction from shoulder to hem, then releases the load', () => {
    const { loads, step } = travelResponse();
    const move = { turn:1, acceleration:1, airborne:0 };
    step(1, .8, 1/30, false, move);
    expect(loads.turn).toBeGreaterThan(loads.trail);
    expect(loads.trail).toBeGreaterThan(0);
    for (let i=0; i<24; i++) step(1, .8, 1/60, false, move);
    expect(loads.trail).toBeGreaterThan(.85);
    step(1, -.4, .1, false, {...move,turn:-1});
    expect(loads.trail).toBeGreaterThan(loads.turn);
    for (let i=0; i<60; i++) step(0,0,1/30,false);
    expect(Math.max(...Object.values(loads).map(Math.abs))).toBeLessThan(.0001);
    step(1,1,.03,false,move);
    step(0,1,.03,true,move);
    expect(Object.values(loads).every(value=>value===0)).toBe(true);
  });

  it('keeps the travelling light on its moving stitch, with unit normals and a still reduced pose', () => {
    const actor = buildPlayerAvatar('#f5d48b');
    const cloth = actor.group.getObjectByName('Wind-caught ochre cape') as Mesh;
    const spark = actor.group.getObjectByName('Spark from the lantern path') as Mesh;
    const flowers = actor.group.getObjectByName('Satchel oxeye daisies') as Mesh;
    const p = cloth.geometry.getAttribute('position'), n = cloth.geometry.getAttribute('normal');
    const uv = cloth.geometry.getAttribute('uv');
    const stitch = Array.from({length:uv.count},(_,i)=>i).find(i=>
      Math.abs(uv.getX(i)-.5)<.001 && Math.abs(uv.getY(i)-.46154)<.001)!;
    actor.setSpark(true);
    const point = new Vector3(), normal = new Vector3();
    let worst = 0;
    for(let tick=1; tick<=56; tick++) {
      const speed = tick<20 ? .65 : 1;
      actor.updateMotion(tick/30, speed, tick<31 || tick>47, speed===1);
      point.fromBufferAttribute(p,stitch).addScaledVector(normal.fromBufferAttribute(n,stitch),.014);
      expect(spark.position.distanceTo(point)).toBeLessThan(.00001);
      for(let i=0; i<n.count; i++) {
        worst = Math.max(worst,Math.abs(normal.fromBufferAttribute(n,i).lengthSq()-1));
      }
    }
    expect(worst).toBeLessThan(.001);
    actor.setReducedMotion(true);
    for(let i=1;i<=30;i++) actor.updateMotion(2+i/20,0,true,false);
    const rest = p.array.slice(), cluster = flowers.morphTargetInfluences!.slice();
    actor.updateMotion(5,0,true,false);
    expect(p.array).toEqual(rest);
    expect(flowers.morphTargetInfluences).toEqual(cluster);
  });

  it('keeps the cape on the body side of the bag through greetings, takeoff and turns', () => {
    const figure = buildPlayerAvatar('#f3be69');
    const bag = figure.group.getObjectByName('Botanist field bag')!;
    const wool = figure.group.getObjectByName('Wind-caught ochre cape') as Mesh;
    const vertices = wool.geometry.getAttribute('position');
    const point = new Vector3(), local = new Matrix4();
    let clock = 0, nearest = Infinity;
    const path = { x: 0, z: 0, yaw: 0, up: 0, clearance: 0, bloomLeap: false };
    for (const move of ['greet','tend','offer','bloom','farewell',null] as const) {
      figure.playGesture(move);
      let closest = 10;
      for (let i = 0; i < (move === 'farewell' ? 162 : 90); i++) {
        const air = !move && i >= 25 && i < 56;
        path.yaw += move ? 0 : Math.sin(i*.062)*.182;
        path.bloomLeap = air && i === 30;
        path.up = air ? (44-i)*.36 : 0;
        figure.updateMotion(clock+=1/30, move ? 0 : 1, !air, !move, {yaw:.22,pitch:.47}, path);
        figure.group.updateMatrixWorld(true);
        local.copy(bag.matrixWorld).invert().multiply(wool.matrixWorld);
        for (let k=0; k<vertices.count; k++) {
          point.fromBufferAttribute(vertices,k).applyMatrix4(local);
          if (Math.abs(point.x) < .127 && point.y < .123 && point.y > -.147) {
            closest = Math.min(closest,point.z);
          }
        }
      }
      nearest = Math.min(nearest, closest);
    }
    expect(nearest).toBeGreaterThan(.09);
  });

  it.each([false,true])('keeps the carrying hand outside the journal with reduced motion %s', reduced => {
    const actor = buildPlayerAvatar('#f5d48b');
    actor.setReducedMotion(reduced);
    const bag = actor.group.getObjectByName('Botanist field bag')!;
    const hand = actor.group.getObjectsByProperty('name','Gardener hand')[1] as Mesh;
    const carried = [hand,hand.parent as Mesh];
    const point = new Vector3(), local = new Matrix4();
    let time=0, penetration=-Infinity;
    for(const speed of [.1875,.65,1]) for(let frame=0;frame<38;frame++) {
      actor.updateMotion(time+=1/30, speed, true, speed===1);
      if(frame<16) continue;
      actor.group.updateMatrixWorld(true);
      for(const part of carried) {
        local.copy(bag.matrixWorld).invert().multiply(part.matrixWorld);
        for(let i=0;i<part.geometry.getAttribute('position').count;i++) {
          part.getVertexPosition(i,point).applyMatrix4(local);
          const depth=Math.min(.13-Math.abs(point.x),.072-Math.abs(point.z),.143-Math.abs(point.y+.024));
          penetration=Math.max(depth,penetration);
        }
      }
    }
    expect(penetration).toBeLessThan(0);
  });

  it('closes both ends of a curled finger and preserves the grip topology when the flower is released', () => {
    const paint=new MeshStandardMaterial(), digit=new GroveFigureSculpt();
    sculptDigit(digit,[[[0,0,0],.01,.01],[[0,-.021,.003],.009,.01],[[0,-.029,.014],.004,.005]]);
    const index=digit.finish('finger',paint).geometry.index!.array;
    const edges = new Map<string,number>();
    for(let i=0;i<index.length;i+=3) for(let side=0;side<3;side++) {
      const a=index[i+side],b=index[i+(side+1)%3];
      const key=Math.min(a,b)+'/'+Math.max(a,b);
      edges.set(key,(edges.get(key)??0)+1);
    }
    expect([...edges.values()].every(count=>count===2)).toBe(true);
    for(const side of [-1,1]) {
      const poses=[0,1].map(open=>{
        const hand=new GroveFigureSculpt();
        sculptGrip('juniper',side,hand,open);
        return hand.finish('grip',paint).geometry;
      });
      expect(poses[0].index!.array).toEqual(poses[1].index!.array);
      expect(poses[0].getAttribute('position').count).toBe(poses[1].getAttribute('position').count);
      expect(poses[0].boundingSphere!.center.distanceTo(poses[1].boundingSphere!.center)).toBeGreaterThan(.002);
    }
  });
});
