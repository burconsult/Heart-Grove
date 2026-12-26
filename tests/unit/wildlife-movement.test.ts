import { Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createWoodlandAnimal } from '../../src/assets/AnimalFactory';
import { createHummingbird, createPerchedCrow } from '../../src/assets/GardenBirds';
import { AnimalActor } from '../../src/entities/AnimalActor';

vi.mock('../../src/assets/GroundingShadow', () => ({
  createGroundingShadow: () => new Mesh(undefined, new MeshBasicMaterial()),
}));

describe('meeting the wildlife', () => {
  it.each(['fox', 'wolf', 'deer'] as const)('lets a %s turn to the gardener, then return to its path', species => {
    const model = createWoodlandAnimal(species);
    const actor = new AnimalActor(model, 1.1);
    const start = new Vector3(0, .02, 0);
    actor.setPosition(start);
    actor.startPath([new Vector3(0,.02,5)], 0, 'direct');
    actor.update(1/60, 0);
    const resting = actor.object.position.clone();
    const visitor = new Vector3(1, 1.1, -1.5);
    actor.greet(visitor);
    let biggestTurn = 0;
    for (let i=1; i<=120; i++) {
      const prev = actor.object.rotation.y;
      if (i === 65) visitor.x += .4;
      actor.update(1/60, i/60);
      biggestTurn = Math.max(biggestTurn, Math.abs(actor.object.rotation.y-prev));
    }
    expect(biggestTurn).toBeLessThan(.22);
    expect(actor.object.rotation.y).toBeCloseTo(Math.atan2(visitor.x,visitor.z-resting.z), 2);
    expect(actor.object.position.distanceTo(resting)).toBeLessThan(.001);
    for (let i=121; i<=211; i++) actor.update(1/60, i/60);
    expect(actor.object.position.z).toBeGreaterThan(1);
    expect(actor.object.rotation.y).toBeCloseTo(0);
  });

  it.each([.82,2.2])('plants the fox’s four paws in a walk or trot at %s m/s', speed => {
    const animal = createWoodlandAnimal('fox', .76);
    const feet = animal.object.getObjectsByProperty('name', 'Paw');
    const old = feet.map(() => new Vector3());
    animal.setMoving(true, speed > 1.5, speed);
    let planted = 0, lift = 0, slip = 0;
    for (let i=0; i<300; i++) {
      animal.object.position.z = speed*i/120;
      animal.update(i/120);
      for (const [index,foot] of feet.entries()) {
        const p = foot.getWorldPosition(new Vector3());
        const previous = old[index];
        lift = Math.max(lift, p.y);
        if (i > 120 && Math.abs(p.y) < 1e-6 && Math.abs(previous.y) < 1e-6) {
          planted++;
          slip = Math.max(slip, Math.abs(p.z-previous.z));
        }
        previous.copy(p);
      }
    }
    expect(feet).toHaveLength(4);
    expect(planted).toBeGreaterThan(200);
    expect(lift).toBeGreaterThan(.032);
    expect(slip).toBeLessThan(.0001);
  });

  it.each([.18, .22])('dips a %s m hummingbird’s bill into a moving blossom without shifting the orbit', size => {
    const bird = createHummingbird('rose', size);
    const hover = bird.group.getObjectByName('Hummingbird hover')!;
    const guest = new Vector3(2.32, 1.1, -.73);
    const origin = new Vector3(1.09, 1.36, -.62);
    bird.group.position.copy(origin);
    bird.group.rotation.set(0, -2.5, .071);
    const flower = new Vector3(1.82, 1.15, -.51);
    bird.update(0);
    bird.greet(guest, () => flower);
    for (let i = 1; i <= 160; i++) {
      flower.y += .001;
      bird.update(i/100);
      const bill = hover.localToWorld(new Vector3(0, .211, .332));
      if (i === 117 || i === 149) expect(bill.distanceTo(flower)).toBeLessThan(.022);
      if (i === 133) expect(bill.distanceTo(flower)).toBeGreaterThan(.055);
    }
    const last = hover.position.clone();
    flower.x += 8;
    bird.update(1.62);
    expect(last.distanceTo(hover.position) * bird.group.scale.x).toBeLessThan(.19);
    for (let i = 82; i <= 151; i++) bird.update(i/50);
    expect(hover.position.length()).toBeLessThan(.002);
    expect(bird.group.position.equals(origin)).toBe(true);
    bird.greet(guest, () => flower.set(1.92, 1.4, -.64));
    for (let i = 152; i <= 211; i++) bird.update(i/50, true);
    expect(hover.position.length()).toBeLessThan(.08);
  });

  it('turns the birds toward a visitor without changing their flight path or perch', () => {
    const hummingbird = createHummingbird('jade', .22);
    const crow = createPerchedCrow(.4);
    const hover = hummingbird.group.getObjectByName('Hummingbird hover')!;
    const head = crow.group.getObjectByName('Crow head and bill')!;
    const guest = new Vector3(1.3, 1.1, -.6);
    const direction = Math.atan2(guest.x, guest.z);
    for (const bird of [hummingbird, crow]) {
      bird.update(0);
      bird.greet(guest);
      for (let i=1; i<=50; i++) bird.update(i/60);
      expect(bird.group.rotation.y).toBe(0);
    }
    expect(hover.rotation.y).toBeCloseTo(direction, 2);
    expect(head.parent!.rotation.y + head.rotation.y).toBeCloseTo(direction, 1);
    for (let i=51; i<=163; i++) {
      hummingbird.update(i/60);
      crow.update(i/60);
    }
    expect(hover.rotation.y).toBeCloseTo(0, 3);
    expect(hover.position.length()).toBeLessThan(.001);
    expect(head.parent!.rotation.y).toBeCloseTo(0, 3);
  });
});
