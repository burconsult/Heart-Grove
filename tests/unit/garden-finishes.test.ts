import { InstancedMesh, Matrix4, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createAwakening } from '../../src/render/Awakening';
import { gateStars } from '../../src/render/GateStars';
import { createGroveWaygate } from '../../src/render/GroveWaygate';
import { overlapsSpring } from '../../src/render/MosslightSprings';
import { inRidgeBrook } from '../../src/render/RidgeBrook';
import { season } from '../../src/render/Season';
import { skyLanterns } from '../../src/render/SkyLanterns';
import { planting } from '../../src/render/VisiblePlants';

function checkSurface(mesh: Mesh) {
  const geometry = mesh.geometry;
  for (const attr of Object.values(geometry.attributes)) expect(attr.array.every(Number.isFinite)).toBe(true);
  const normal = geometry.getAttribute('normal');
  const n = new Vector3();
  let collapsed = 0;
  for (let i=0;i<normal.count;i++) {
    if (n.fromBufferAttribute(normal,i).lengthSq()<.01) collapsed++;
  }
  expect(collapsed, mesh.name).toBe(0);
}

it.each(['mosslight_hollow','cloudmill_ridge','cinder_meadow'] as const)(
  'keeps returning plants out of water and off the trail in %s, including after a turn',id=>{
    const clock={value:17};
    season(clock).tide.value=1;
    const wet = id==='mosslight_hollow' ? overlapsSpring : id==='cloudmill_ridge' ? inRidgeBrook : ()=>false;
    const path = (x:number,z:number) => Math.abs(x+z*.2)<.8;
    const garden=createAwakening(id,clock,path,[]);
    const roots=planting(garden.flush);
    expect(roots.count).toBeGreaterThan(320);
    checkSurface(garden.flush);
    const camera = new PerspectiveCamera(62,1.65,.1,160);
    garden.update(true,true);
    garden.cull(camera,60);
    expect(garden.flush.count).toBeLessThan(roots.count);
    camera.rotation.y=Math.PI;
    garden.update(false,false);
    garden.cull(camera,60);
    const p=new Matrix4();
    let misplaced=0;
    for(let i=0;i<roots.count;i++) {
      roots.getMatrixAt(i,p);
      const x=p.elements[12], z=p.elements[14];
      if(wet(x,z)||path(x,z)) misplaced++;
    }
    expect(misplaced).toBe(0);
    expect(planting(garden.flush).count).toBe(roots.count);
  });

it('keeps the lantern spirits distinct from moths and hides their flight under reduced motion',()=>{
  const clock = {value:1.12};
  season(clock).tide.value=.02;
  const hollow=createAwakening('mosslight_hollow',clock,()=>false,[]);
  const flock=hollow.group.getObjectByName('Lantern spirits') as InstancedMesh;
  hollow.update(false,false);
  expect(flock.visible).toBe(false);
  season(clock).tide.value=1;
  hollow.update(false,false);
  expect(flock.visible).toBe(true);
  expect(flock.instanceMatrix.array.every(Number.isFinite)).toBe(true);
  expect(flock.geometry.getAttribute('wing')).toBeUndefined();
  hollow.update(false,true);
  expect(flock.visible).toBe(false);
});

it('keeps both faces of the arch inset outside the walkable opening',()=>{
  const gate = createGroveWaygate('#ffd98e',3.16);
  const trim = gate.getObjectByName('Gilt sprigs and enamel heart') as Mesh;
  checkSurface(trim);
  const pos=trim.geometry.getAttribute('position');
  const p=new Vector3();
  let front=0,back=0,clearance=Infinity;
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i);
    if (p.z>0) front++;
    else back++;
    clearance=Math.min(clearance,Math.hypot(p.x,Math.max(0,p.y-1.63)));
  }
  expect(front).toBeGreaterThan(0);
  expect(front).toBe(back);
  expect(clearance).toBeGreaterThan(.86);
});

it('leaves the center of the doorway clear and keeps the glimmers beside the arch', () => {
  const make = () => gateStars('#94bbfd', 28, [2.4, 3.25, 2.4]);
  const stars = make();
  const positions = stars.geometry.getAttribute('position');
  expect(positions.array).toEqual(make().geometry.getAttribute('position').array);
  for (let i = 0; i < positions.count; i++) {
    const x = Math.abs(positions.getX(i)), y = positions.getY(i) + stars.position.y;
    if (y < 2.05) expect(x).toBeGreaterThan(.65);
    expect(x).toBeLessThan(1.21);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(3.4);
  }
});

it('keeps festival lanterns overhead in one reproducible batch',()=>{
  const make = () => skyLanterns({value:0},{value:1});
  const lanterns = make();
  expect(lanterns.instanceMatrix.array).toEqual(make().instanceMatrix.array);
  const at = new Matrix4();
  for(let i=0;i<lanterns.count;i++){
    lanterns.getMatrixAt(i,at);
    expect(at.elements[13]).toBeGreaterThan(4.5);
  }
});

it('seats the luminous caps at the active density, independent of camera culling', () => {
  const footprints: number[] = [];
  const garden = createAwakening('mosslight_hollow', {value:1}, () => false, [],
    caps => footprints.push(caps.count));
  const roots = planting(garden.flush), total = roots.count;
  expect(total).toBeGreaterThan(0);
  const camera = new PerspectiveCamera(45,1,.1,50);
  garden.update(false,false);
  garden.cull(camera,20);
  garden.update(false,true);
  expect(garden.flush.count).toBeLessThan(total);
  garden.update(true,true);
  garden.cull(camera,20);
  garden.update(true,false);
  garden.update(false,false);
  expect(footprints).toEqual([total,Math.ceil(total*.62),total]);
  expect(planting(garden.flush).count).toBe(total);
});
