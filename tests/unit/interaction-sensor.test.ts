import { describe, expect, it } from 'vitest';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import type { WorldState } from '../../src/world/WorldState';
import type { Interactable } from '../../src/entities/Interactable';
import { fieldwork } from '../../src/content/fieldwork';
import { InteractionSensor, tappedSite } from '../../src/player/InteractionSensor';
import { createTaskInteractable } from '../../src/render/regions/gardenTask';

const feet = new Vector3();
const world = { isTaskComplete: (id: string) => id === 'done' } as WorldState;
function item(id: string, x: number, z: number, kind?: Interactable['kind']): Interactable {
  const object = new Group();
  object.position.set(x, 0, z);
  return {id, object, kind, isActive: () => true, getPrompt: () => id, interact() {}};
}

describe('garden intent', () => {
  it.each([...Object.keys(fieldwork), 'portal_sunken_garden', 'return_to_hub_cloudmill_ridge', 'bloom_arch'])(
    '%s is never displaced by a passing or previously selected animal', id => {
      const sensor = new InteractionSensor(3.2);
      const site = item(id, 0, -3.18, fieldwork[id] ? 'task' : 'gate');
      const bird = item('mint', 0, -.4, 'animal');
      expect(sensor.resolve(feet, [bird], world)).toBe(bird);
      for (let i=0; i<24; i++) {
        const yaw=i*Math.PI/12;
        bird.object.position.set(Math.sin(yaw), 1.2, Math.cos(yaw));
        expect(sensor.resolve(feet, [bird,site], world, yaw)).toBe(site);
      }
      expect(sensor.resolve(feet, [site,bird], world, 0, site, bird)).toBe(bird);
      bird.object.position.x=2.5;
      expect(sensor.resolve(feet, [bird,site], world, 0, site, bird)).toBe(site);
    });

  it('turns between nearby guests without flicker or ghost prompts', () => {
    const sensor=new InteractionSensor(3.2);
    const a=item('left', -1, 0), b=item('right',1,0);
    expect(sensor.resolve(feet,[a,b],world,Math.PI/2)).toBe(a);
    expect(sensor.resolve(feet,[b,a],world,-.04)).toBe(a);
    expect(sensor.resolve(feet,[a,b],world,-Math.PI/2)).toBe(b);
    b.getPrompt=()=>null;
    expect(sensor.resolve(feet,[a,b],world,-Math.PI/2,b,b)).toBe(a);
    expect(sensor.resolve(feet,[],world,0,a,a)).toBeNull();
  });

  it('uses world space, favors deliberate close pickups, and releases them on collection', () => {
    const sensor=new InteractionSensor(3.2);
    const task=item('repair',0,2.95,'task'), pickup=item('echo',0,-6,'pickup');
    const parent=new Group(); parent.position.z=5; parent.add(pickup.object);
    expect(sensor.resolve(feet,[task,pickup],world,0,task)).toBe(pickup);
    expect(sensor.resolve(feet,[task,pickup],world,Math.PI,task)).toBe(task);
    pickup.isActive=()=>false;
    expect(sensor.resolve(feet,[task,pickup],world,0,pickup,pickup)).toBe(task);
  });

  it('offers practice only after unlocking; a replay does not mask current work', () => {
    const sensor=new InteractionSensor(3.2);
    const done=createTaskInteractable('done',new Group(),'#fff','lumen',{});
    const next=createTaskInteractable('locked',new Group(),'#fff','lumen',{});
    const save={...world,areTaskPrerequisitesMet:()=>false,getTaskDefinition:()=>({displayName:'Spirit'})} as unknown as WorldState;
    done.object.position.z=-2;
    expect(next.isActive(save)).toBe(false);
    expect(next.getPrompt(save)).toBeNull();
    expect(done.getPrompt(save)).toContain('Replay');
    const nextWork=item('chimes',0,-2.9,'task');
    expect(sensor.resolve(feet,[done,nextWork],save,0)).toBe(nextWork);
    expect(sensor.resolve(feet,[done],save)).toBe(done);
  });

  it('taps a nearby friend before the far gate, and ignores a hidden animal', () => {
    const camera=new PerspectiveCamera(46,1,.1,50);
    camera.position.set(0,1.35,5); camera.updateMatrixWorld();
    const gate=item('gate',0,-8,'gate'), friend=item('bird',0,-2,'animal');
    friend.object.position.y=1.4;
    expect(tappedSite(camera,0,0,[gate,friend],world)).toBe(friend);
    friend.isActive=()=>false;
    expect(tappedSite(camera,0,0,[gate,friend],world)).toBe(gate);
    expect(tappedSite(camera,1,1,[gate,friend],world)).toBeUndefined();
  });
});
