import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createPollinatorHall, createSluice } from '../../src/render/SunkenWaterworks';
import { createRidgeBridge } from '../../src/render/RidgeBridge';
import { createWindChimes } from '../../src/render/regions/CinderLandmarks';
import { settledAge } from '../../src/render/GardenRestoration';
import { fieldwork } from '../../src/content/fieldwork';
import { nurseryCells } from '../../src/render/SunkenIrrigation';

describe('Songlock hive', () => {
  it('has a sealed chamber and a real aperture, not a painted opening', () => {
    const hive = createPollinatorHall();
    const origin = new Vector3(0,1.13,0);
    const blocked = (x:number,y:number,z:number) =>
      new Raycaster(origin,new Vector3(x,y,z).normalize()).intersectObject(hive.group).length > 0;
    hive.group.updateMatrixWorld();
    for (let i=0; i<360; i+=3) {
      expect(blocked(Math.sin(i),0,Math.cos(i))).toBe(true);
    }
    expect(blocked(0,1,0)).toBe(true);
    expect(blocked(0,-1,0)).toBe(true);
    hive.update(2.73,0);
    hive.group.updateMatrixWorld();
    expect(blocked(0,0,1)).toBe(false);
    expect(blocked(.77,0,1)).toBe(true);
  });

  it('releases, accelerates, lands and clears the lock before the hatch moves', () => {
    const hive = createPollinatorHall();
    const lock = hive.group.getObjectByName('Honey keyhole')!;
    const hatch = hive.group.getObjectByName('Sliding hive hatch')!;
    const heights = [1.12,1.28,1.44,1.6].map(t=>{
      hive.update(t,5);
      expect(lock.children[0].position.y).toBeGreaterThan(.1);
      expect(hatch.position.y).toBe(1.13);
      return lock.position.y;
    });
    expect(heights[0]-heights[1]).toBeLessThan(heights[1]-heights[2]);
    expect(heights[2]-heights[3]).toBeGreaterThan(heights[1]-heights[2]);
    for(let i=160;i<280;i++){
      hive.update(i/100,0);
      const bottom = new Box3().setFromObject(lock,true).min.y;
      expect(bottom).toBeGreaterThanOrEqual(.44);
      expect(bottom).toBeLessThan(.52);
    }
    expect(hatch.position.y).toBeGreaterThan(1.84);
  });

  it('sends every bee through the open tunnel, never through the shell, and settles on flowers', () => {
    const hive = createPollinatorHall();
    const bees = hive.group.children.filter(o=>o.userData.soundSite==='bees');
    const passed = new Set();
    for(let i=-1;i<480;i++) {
      const age=i/60;
      hive.update(age,age+13);
      bees.forEach(bee=>{
        if (!bee.visible) return;
        expect(age).toBeGreaterThan(2.69);
        if (bee.position.z <= 1.05 && Math.abs(bee.position.x)<1.2) {
          const bounds=new Box3().setFromObject(bee,true);
          expect(bounds.min.x).toBeGreaterThan(-.4);
          expect(bounds.max.x).toBeLessThan(.4);
          expect(bounds.min.y).toBeGreaterThan(.8);
          expect(bounds.max.y).toBeLessThan(1.46);
          if (bee.position.z>.88) passed.add(bee);
        }
      });
    }
    expect(passed.size).toBe(6);
    hive.update(.01,13,true);
    const points=bees.map(bee=>bee.position.clone());
    hive.update(settledAge,55,true);
    bees.forEach((bee,i)=>{
      expect(bee.position).toEqual(points[i]);
      expect(Math.abs(bee.position.x)).toBeGreaterThan(1.3);
    });
    hive.update(-1,56);
    expect(bees.some(b=>b.visible)).toBe(false);
  });
});

it('keeps the sluice dry until the wheel pulls the boards clear',()=>{
  const gate=createSluice();
  const stream=gate.group.children.find(o=>o.userData.soundSite==='water')!;
  gate.restore(.02);
  expect(stream.visible).toBe(false);
  expect(gate.group.getObjectByName('Iris valve')!.rotation.z).toBeGreaterThan(0);
  gate.restore(1);
  expect(stream.visible).toBe(true);
  expect(gate.group.getObjectByName('Lifting sluice boards')!.position.y).toBeGreaterThan(.9);
});

it('targets the actual nursery beds',()=>{
  const activity=fieldwork.plant_lotus_seeds!;
  if(activity.kind!=='trail')throw Error('Missing nursery trail');
  activity.stops.forEach(([x,z],i)=>{
    const cell=nurseryCells[i];
    expect(Math.hypot(x+.992-cell.x,z+2.604-cell.z)).toBeLessThan(.02);
  });
});

it('pulls each slack span taut, including on a saved return',()=>{
  for(const restored of [false,true]) {
    const bridge=createRidgeBridge(restored);
    const spans=bridge.group.children.filter(o=>o instanceof Mesh && o.morphTargetInfluences) as Mesh[];
    expect(spans.length).toBe(4);
    const taut=()=>spans.map(o=>o.morphTargetInfluences![0]);
    expect(taut()).toEqual(Array(4).fill(+restored));
    bridge.update(settledAge,0);
    expect(taut()).toEqual([1,1,1,1]);
  }
});

it('can light just the struck bell without flashing the entire bough',()=>{
  const chimes=createWindChimes();
  expect(new Set(chimes.metals).size).toBe(3);
  chimes.bells.forEach((group,i)=>expect((group.children[0] as Mesh).material).toBe(chimes.metals[i]));
});
