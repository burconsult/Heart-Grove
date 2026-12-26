import { Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createGroveGuide } from '../../src/assets/GroveGuides';
import { GUIDE_PALETTES, type GroveGuideId } from '../../src/assets/GroveGuidePortraits';
import { buildPlayerAvatar } from '../../src/player/PlayerAvatar';

vi.mock('../../src/assets/GroundingShadow', () => ({
  createGroundingShadow: () => new Mesh(undefined, new MeshBasicMaterial()),
}));

describe('portrait surfaces', () => {
  it('provides a usable normal even for pinched tips selected by the distance mesh', () => {
    const invalid: string[] = [];
    const cast = ['gardener', ...Object.keys(GUIDE_PALETTES)] as (GroveGuideId | 'gardener')[];
    for (const id of cast) {
      const actor = id === 'gardener' ? buildPlayerAvatar('#f5d48b') : createGroveGuide(id, '#9edfa5');
      actor.group.traverse(mesh => {
        if (!(mesh instanceof Mesh)) return;
        const n = mesh.geometry.getAttribute('normal');
        if (!n) return;
        // Check both detail levels. A corner hidden in a zero-area triangle in the
        // full set can become the representative for Lumen's hood at a distance.
        for (let i = 0; i < n.count; i++) {
          const length = n.getX(i)**2 + n.getY(i)**2 + n.getZ(i)**2;
          if (!(length > .99 && length < 1.01)) {
            invalid.push(mesh.name + ' at vertex ' + i);
            break;
          }
        }
      });
    }
    expect(invalid).toEqual([]);
  });

  it('keeps the hood in the chosen colour and restores the original weave after previews', () => {
    const hero = buildPlayerAvatar('#f5d48b');
    const cowl = hero.group.getObjectByName('Folded travel hood') as Mesh;
    const pigment = cowl.geometry.getAttribute('color');
    const original = pigment.array.slice();
    hero.setAccent('#9dc7ff');
    expect(pigment.array.some((value, i) => i % 3 === 2 && value > original[i] + .08)).toBe(true);
    hero.setAccent('#ff9bb7');
    hero.setAccent('#f5d48b');
    expect(pigment.array).toEqual(original);
  });

  it('lifts alternate apron panels as each knee rises and settles both when stopping', () => {
    const hero = buildPlayerAvatar('#f5d48b');
    const coat = hero.group.getObjectByName('Gardener field coat and sling') as Mesh;
    const hem = coat.geometry.getAttribute('position');
    const point = new Vector3();
    const open = new Set<string>();
    for (let step = 1; step <= 43; step++) {
      hero.updateMotion(step/30, step < 23 ? 1 : 0, true, true);
      let left = 0, right = 0;
      for (let i = 0; i < hem.count; i++) {
        if (hem.getY(i) > 0 || hem.getZ(i) <= 0) continue;
        const lift = coat.getVertexPosition(i,point).z - hem.getZ(i);
        if (hem.getX(i) < 0) left = Math.max(left,lift);
        else right = Math.max(right,lift);
      }
      if (left > .08 && right < .02) open.add('left');
      if (right > .08 && left < .02) open.add('right');
      if (step === 43) expect(Math.max(left,right)).toBeLessThan(.001);
    }
    expect(open).toEqual(new Set(['left','right']));
  });

  it('keeps each ribbon pinned and lets the two ends flutter independently of the knot', () => {
    const hero = buildPlayerAvatar('#f5d48b');
    const hair = hero.group.getObjectByName('Windblown locks') as Mesh;
    const { geometry } = hair;
    const curl = geometry.getAttribute('combFlow');
    const wave = geometry.morphAttributes.position[1];
    expect(curl.count).toBe(geometry.getAttribute('position').count);
    expect(wave.count).toBe(curl.count);
    let maximum = 0;
    for (let i = 0; i < curl.count; i++) {
      const curlLength = curl.getX(i)**2 + curl.getY(i)**2 + curl.getZ(i)**2;
      const offset = wave.getX(i)**2 + wave.getY(i)**2 + wave.getZ(i)**2;
      if (curlLength > 0 && offset > 0) throw new Error('Ribbon wave reached the hair');
      maximum = Math.max(maximum, offset);
    }
    expect(Math.sqrt(maximum)).toBeGreaterThan(.03);
    hero.setReducedMotion(true);
    hero.updateMotion(3, 0, true, false);
    const still = hair.morphTargetInfluences!.slice();
    hero.updateMotion(4, 0, true, false);
    expect(hair.morphTargetInfluences).toEqual(still);
  });
});
