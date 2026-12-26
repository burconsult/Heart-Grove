import { InstancedMesh, Matrix4, Mesh, Raycaster, ShaderMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { gardenWaterAt, lotusSites, padWidth, waterline } from '../../src/render/LotusPools';
import { cascadeFoot, createGardenAqueduct } from '../../src/render/SunkenWaterworks';
import { cascadingLilies, floatingPad, lilyHead, poolContacts } from '../../src/render/WaterLilies';
import { createGardenPond } from '../../src/render/GardenPond';
import { createAlderSprings } from '../../src/render/MosslightSprings';
import { ridgeBrook } from '../../src/render/RidgeBrook';
import { season } from '../../src/render/Season';

describe('Lotus pool planting', () => {
  it('keeps every rosette on the water and reserves a splash zone for the cascade', () => {
    const {initial, final} = lotusSites();
    expect(initial).toHaveLength(140);
    expect(final).toHaveLength(139);
    const sites = [...initial, ...final];
    let closest = Infinity, margin = Infinity, uncovered = 0;
    for (const [i, p] of sites.entries()) {
      const radius = padWidth * p.size;
      margin = Math.min(margin, Math.hypot(p.x-cascadeFoot.x, p.z-cascadeFoot.z) - radius);
      for (let j=0; j<16; j++) {
        const a = j*Math.PI/8;
        if (!gardenWaterAt(p.x+radius*Math.cos(a), p.z+radius*Math.sin(a))) uncovered++;
      }
      for (const q of sites.slice(0,i)) {
        closest = Math.min(closest, Math.hypot(p.x-q.x, p.z-q.z) / (radius+padWidth*q.size));
      }
    }
    expect(uncovered).toEqual(0);
    expect(margin).toBeGreaterThan(1.1);
    expect(closest).toBeGreaterThan(.95);
  });
  it('retains valid surface normals on both folded and open cups, with a lip across the waterline', () => {
    for (const shape of [floatingPad(), lilyHead(true), lilyHead(), lilyHead(false,true)]) {
      const p = shape.getAttribute('position'), n = shape.getAttribute('normal');
      let shortest=1;
      for (let i=0; i<p.count; i++) shortest = Math.min(shortest, new Vector3().fromBufferAttribute(n,i).length());
      expect(shortest).toBeCloseTo(1);
      shape.computeBoundingBox();
      expect(shape.boundingBox!.min.y).toBeLessThanOrEqual(0);
      expect(shape.boundingBox!.max.y).toBeGreaterThan(.01);
      shape.dispose();
    }
  });
  it('keeps each petal rib on the same vertex as the closed bud opens', () => {
    const folded = lilyHead(true), flower = lilyHead();
    expect(folded.index!.array).toEqual(flower.index!.array);
    const uv = flower.getAttribute('lilyUV');
    expect(uv.count).toBe(flower.getAttribute('position').count);
    expect(folded.getAttribute('lilyUV').array).toEqual(uv.array);
    const center = new Vector3(), to = new Vector3();
    let tips = 0;
    for (let i = 0; i < uv.count; i++) {
      if (uv.getX(i) !== 1) continue;
      tips++;
      center.fromBufferAttribute(folded.getAttribute('position'),i);
      to.fromBufferAttribute(flower.getAttribute('position'),i);
      expect(Math.hypot(center.x,center.z)).toBeLessThan(.055);
      expect(Math.hypot(to.x,to.z)).toBeGreaterThan(.14);
      expect(Math.hypot(to.x,to.z)).toBeLessThan(padWidth);
    }
    expect(tips).toBe(16);
    folded.dispose();
    flower.dispose();
  });
  it('matches the last bloom front and its contacts to the actual draw count of this garden', () => {
    const clock = {value: 0}, contacts = poolContacts(clock);
    expect(contacts.density.value).toBe(0);
    const flowers = cascadingLilies(clock);
    const matrix = new Matrix4();
    flowers.getMatrixAt(0,matrix);
    expect(matrix.elements[13]).toBeCloseTo(waterline);
    expect(contacts.density.value).toBe(1);
    flowers.count = Math.ceil(flowers.count*.62);
    expect(contacts.density.value).toBeCloseTo(.62, 1);
    contacts.map.dispose();
    flowers.geometry.dispose();
    flowers.material.dispose();
    flowers.dispose();
  });
  it('places the waterfall directly over its pool', () => {
    const arch = createGardenAqueduct({value:0},{value:1});
    const spray = arch.getObjectByName('Mist and falling spray')!.getWorldPosition(new Vector3());
    expect(spray.x).toBeCloseTo(cascadeFoot.x);
    expect(spray.z).toBeCloseTo(cascadeFoot.z);
    expect(spray.y).toBeCloseTo(waterline, 1);
    expect(gardenWaterAt(spray.x, spray.z)).toBe(true);
  });
  it('uses the same pad coverage on the shoal and the surface, with separate eyes and fins', () => {
    const pond = createGardenPond({value:0},null,() => false);
    const fish = pond.group.getObjectByName('Koi beneath the lilies') as InstancedMesh;
    const surface = pond.group.children.find(n => n.userData.reflectionPlane) as Mesh;
    const water = (surface.material as ShaderMaterial).uniforms;
    const shoal = (fish.material as ShaderMaterial).uniforms;
    expect(shoal.lilyInk.value).toBe(water.lilyInk.value);
    expect(shoal.density).toBe(water.density);
    const fin = fish.geometry.getAttribute('fin'), iris = fish.geometry.getAttribute('iris');
    let pupils = 0;
    for (let i=0;i<fin.count;i++) {
      if (fin.getX(i) === 2 && iris.getX(i) === 0 && iris.getY(i) === 0) pupils++;
    }
    expect(pupils).toBe(2);
    pond.dispose();
  });
  it('fills the nursery in feeder order and reveals fish only with the final tide', () => {
    const clock = {value:0}, pond = createGardenPond(clock, null, () => false);
    const heads = pond.group.getObjectByName('Opening water lilies') as InstancedMesh;
    const fish = pond.group.getObjectByName('Koi beneath the lilies') as InstancedMesh;
    const irrigation = ['repair_irrigation'];
    expect(heads.count).toBe(48);
    expect(fish.visible).toBe(false);
    pond.setRestoration(irrigation, true);
    expect(heads.count).toBe(48);
    pond.setRestoration([...irrigation, 'plant_lotus_seeds'], false);
    pond.tick(4.55, false);
    expect(heads.count).toBe(50);
    pond.tick(.033, true);
    expect(heads.count).toBe(54);
    expect(fish.visible).toBe(false);
    season(clock).tide.value = 1;
    pond.tick(.016, false);
    expect(fish.visible).toBe(true);
    expect(fish.count).toBe(8);
    pond.setRestoration([], true);
    season(clock).tide.value = 0;
    pond.tick(.016, true);
    expect(heads.count).toBe(48);
    expect(fish.visible).toBe(false);
    pond.dispose();
  });
});

describe('Springs and streams', () => {
  it('keeps unit normals on the stream banks and the closing tips of the brook', () => {
    const p = new Vector3();
    for (const stream of [createAlderSprings(new Vector3(), []).group, ridgeBrook({value:0})]) {
      stream.traverse(node => {
        if (!(node instanceof Mesh)) return;
        const normals = node.geometry.getAttribute('normal');
        let shortest = 1;
        for (let i=0; i<normals.count; i++) {
          shortest = Math.min(shortest, p.fromBufferAttribute(normals,i).lengthSq());
        }
        expect(shortest,node.name || stream.name).toBeCloseTo(1);
      });
    }
  });
  it('shows the source flowing over the ledge', () => {
    const spring = createAlderSprings(new Vector3(), []);
    const seam = spring.group.getObjectByName('Hillside spring seam')!;
    const ledge = spring.group.getObjectByName('Mossy split slate and crossing stones')!;
    for (const [x,z] of [[8.34,-10.01],[8.23,-9.98],[8.07,-9.964],[7.95,-9.94]]) {
      const ray = new Raycaster(new Vector3(x,2,z),new Vector3(0,-1,0));
      const water = ray.intersectObject(seam)[0].point.y;
      const stone = ray.intersectObject(ledge)[0].point.y;
      expect(water).toBeGreaterThan(stone);
      expect(water-stone).toBeLessThan(.099);
    }
  });
});
