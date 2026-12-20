import { gardenBoundary } from '../../src/render/ValleyTerrain';
import { browserStorage } from '../../src/core/BrowserStorage';
import { EventBus } from '../../src/core/EventBus';
import type { GameEvents } from '../../src/core/GameEvents';
import { WorldState } from '../../src/world/WorldState';
import { groveChapter } from '../../src/world/GroveStory';

import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { FlightCycle, inspectionWalk } from '../../src/render/Residents';
import { season } from '../../src/render/Season';
import { survey } from '../../src/render/GardenShot';
import { createAwakening } from '../../src/render/Awakening';
import { GROVE_ARRIVAL, REGION_LAYOUTS } from '../../src/content/layout/worldLayout';

it('takes a clear route and never writes back into the keeper home',()=>{
  const at=new Vector3();
  const step=inspectionWalk(at,[{kind:'circle',x:0,z:1,radius:.65}],0);
  expect(step.length()).toBeCloseTo(2.25);
  expect(step.z).toBeLessThan(.001);
  expect(at.length()).toBe(0);
});

it('birds hold off while their feeding ground is occupied, then return and can scatter again',()=>{
  const flock=new FlightCycle();
  expect(flock.tick(1,5)).toBe(0);
  for(let i=0;i<300;i++)flock.tick(.05,1.5);
  expect(flock.airborne).toBe(true);
  for(let i=0;i<100;i++)flock.tick(.05,5);
  expect(flock.airborne).toBe(false);
  expect(flock.tick(.05,2)).toBeGreaterThan(0);
});

it('keeps a single mass planting draw and independent seasons in sleeping scenes',()=>{
  const clock={value:0};
  const bloom=createAwakening('cinder_meadow',clock,()=>false,[]);
  season(clock).tide.value=1;
  expect(season({value:0}).tide.value).toBe(0);
  bloom.update(true,true);
  expect(bloom.group.children).toHaveLength(2);
  expect(bloom.group.children[0]).toMatchObject({isInstancedMesh:true,count:2573});
  expect(bloom.group.children[1].visible).toBe(false);
  bloom.update(false,false);
  expect(bloom.group.children[0]).toMatchObject({count:4150});
});

it('frames actual scene origins, not legacy positions, including portrait screens',()=>{
  for(const id of ['hub','sunken_garden','cinder_meadow','mosslight_hollow','cloudmill_ridge'] as const) {
    const center=new Vector3(...REGION_LAYOUTS[id==='hub'?'heart_grove':id].center);
    for(const p of [0,.5,1])for(const aspect of [.52,1.65]) {
      const {eye,at}=survey(id,p,aspect);
      expect(at.distanceTo(center)).toBeLessThan(10);
      expect(eye.distanceTo(at)).toBeGreaterThan(7);
    }
  }
});

function permutations(ids:string[]):string[][] {
  if(!ids.length)return [[]];
  return ids.flatMap(id=>permutations(ids.filter(other=>other!==id)).map(tail=>[id,...tail]));
}

it('all 24 garden orders save before each third repair and never replay the reward on reload',()=>{
  const events=new EventBus<GameEvents>();
  const orders=permutations(new WorldState(events).getOuterRegionIds());
  expect(orders).toHaveLength(24);
  for(const order of orders) {
    let world=new WorldState(events);
    world.restartJourney();
    world.advanceGroveStory('lantern');world.advanceGroveStory('gardens');
    const thriving:string[]=[];
    const locals = world.getNpcDefinitions().filter(n => n.regionId === 'heart_grove');
    expect(locals.map(n => n.id).sort()).toEqual(['juniper', 'mira', 'rowan', 'sable']);
    const visitors = world.getNpcDefinitions().filter(n => n.regionId !== 'heart_grove');
    expect(visitors).toHaveLength(4);
    const checkKeepers = (completed: number) => {
      for (const keeper of visitors) {
        const repairs = Math.min(3, Math.max(0, completed - order.indexOf(keeper.regionId) * 3));
        expect(world.canVisitGrove(keeper.id)).toBe(repairs === 3);
        expect(world.getNpcRestoration(keeper.id)).toBeCloseTo(repairs / 3);
      }
      for (const keeper of locals) {
        expect(world.canVisitGrove(keeper.id)).toBe(true);
        expect(world.getNpcRestoration(keeper.id)).toBeCloseTo(completed / 12);
      }
    };
    let completed = 0;
    checkKeepers(completed);
    const off=events.on('taskCompleted',result=>{
      if(result.stage==='thriving') {
        thriving.push(result.regionId);
        const restored=new WorldState(events);
        expect(restored.getRegionSnapshot(result.regionId).completedTasks).toHaveLength(3);
      }
    });
    for(const id of order) {
      for(const task of world.getTasksForRegion(id)) {
        expect(world.completeTask(task.id)).not.toBeNull();
        checkKeepers(++completed);
        world=new WorldState(events);
        expect(world.completeTask(task.id)).toBeNull();
        checkKeepers(completed);
      }
      const {completedTasks,totalTasks}=world.getValleySummary();
      expect(groveChapter(world.getGroveMilestone(),completedTasks===totalTasks))
        .toBe(id===order[3]?'homecoming':'gardens');
    }
    expect(thriving).toEqual(order);
    off();
  }
});

it('keeps the Bloom Arch on the walkable rim behind the arriving gardener', () => {
  const { arch, spawn, lantern, facingYaw } = GROVE_ARRIVAL;
  const radius = Math.hypot(arch[0], arch[2]);
  expect(radius).toBeLessThan(gardenBoundary('hub', Math.atan2(arch[2], arch[0])));
  const forward = new Vector3(Math.sin(facingYaw), 0, Math.cos(facingYaw));
  const path = new Vector3(...spawn).sub(new Vector3(...arch)).setY(0);
  expect(path.dot(forward)).toBeGreaterThan(5);
  expect(path.normalize().dot(forward)).toBeCloseTo(1);
  expect(new Vector3(...lantern).sub(new Vector3(...spawn)).dot(forward)).toBeGreaterThan(0);
});

it('reserves Sable’s invitation until the arch actually opens', () => {
  const world = new WorldState(new EventBus<GameEvents>());
  world.restartJourney();
  world.advanceGroveStory('lantern');
  world.advanceGroveStory('gardens');
  for (const id of world.getOuterRegionIds()) {
    for (const task of world.getTasksForRegion(id)) world.completeTask(task.id);
  }
  const talk = () => world.pickNpcDialogue('sable', world.getNpcStage('sable'));
  expect(talk()).not.toContain('arch is open');
  world.advanceGroveStory('celebrated');
  expect(talk()).not.toContain('arch is open');
  world.advanceGroveStory('farewell');
  expect(talk()).toContain('arch is open');
  world.restartJourney();
});

it('uses the three repairs in the right garden even when a legacy save has stale counts', () => {
  const events = new EventBus<GameEvents>();
  browserStorage.setItem('bloombound-save', JSON.stringify({
    version: 7, journey: {groveMilestone: 'farewell'},
    regions: {
      sunken_garden: {vitality: 100, completedTasks: ['repair_irrigation', 'plant_lotus_seeds', 'retired', 'guide_foxes_home']},
      cinder_meadow: {completedTasks: ['clear_ash_beds', 'ring_wind_chimes', 'guide_foxes_home']},
    },
  }));
  const world = new WorldState(events);
  expect(world.getValleySummary().completedTasks).toBe(5);
  expect(world.getValleySummary().thrivingRegions).toBe(1);
  expect(world.getGroveMilestone()).toBe('gardens');
  expect(world.getRegionStage('sunken_garden')).toBe('awakening');
  expect(world.getNpcRestoration('ferrin')).toBeCloseTo(2 / 3);
  expect(world.canVisitGrove('ferrin')).toBe(false);
  expect(world.canVisitGrove('ember')).toBe(true);
  expect(world.getRegionStage('cinder_meadow')).toBe('thriving');
  expect(world.completeTask('free_pollinators')).not.toBeNull();
  expect(world.canVisitGrove('ferrin')).toBe(true);
  world.restartJourney();
  for (const keeper of ['ferrin','ember','lumen','tavi']) {
    expect(world.canVisitGrove(keeper)).toBe(false);
    expect(world.getNpcRestoration(keeper)).toBe(0);
  }
});
