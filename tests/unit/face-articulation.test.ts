import { Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3, type MeshStandardMaterial } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createGroveGuide } from '../../src/assets/GroveGuides';
import { GUIDE_PALETTES, type GroveGuideId } from '../../src/assets/GroveGuidePortraits';
import { buildPlayerAvatar } from '../../src/player/PlayerAvatar';
import { usePortraitDetail } from '../../src/render/SculptDetail';

vi.mock('../../src/assets/GroundingShadow', () => ({
  createGroundingShadow: () => new Mesh(undefined, new MeshBasicMaterial()),
}));

const keepers = Object.keys(GUIDE_PALETTES) as GroveGuideId[];

function face(id:GroveGuideId|'gardener') {
  const hero=id==='gardener';
  const actor = hero ? buildPlayerAvatar('#f5d48b') : createGroveGuide(id,'#9edfa5');
  const portrait = actor.group.getObjectByName(hero ? 'Gardener portrait' : id+'-portrait') as Mesh;
  return portrait.getObjectByName(hero ? 'Gardener eyes and mouth' : id+'-expression') as Mesh;
}

function aperture(mesh:Mesh, layer:number) {
  const samples = mesh.geometry.getAttribute('feature');
  const parts = new Map<number,Vector3[]>();
  const pt = new Vector3();
  for (let i=0;i<samples.count;i++) if (samples.getZ(i)===layer) {
    mesh.getVertexPosition(i,pt);
    const points = parts.get(pt.x) ?? [];
    points.push(pt.clone());
    parts.set(pt.x,points);
  }
  const x = [...parts.keys()];
  let gap = 0;
  for (const column of parts.values()) gap=Math.max(gap,column[0].distanceTo(column.at(-1)!));
  return { gap, width:Math.max(...x)-Math.min(...x) };
}

describe('portrait articulation', () => {
  it('seals both lids while the inner brow lifts, the eyes turn and the cheeks rise', () => {
    for (const id of ['gardener' as const,...keepers]) {
      const mesh=face(id), pose=mesh.morphTargetInfluences!;
      expect(pose.length).toBe(10);
      pose.splice(0,10,0,.39,.87,.78,-.84,.38,.2,.72,-.63,.9);
      expect(aperture(mesh,1).gap).toBeGreaterThan(.022);
      pose[0]=1;
      expect(aperture(mesh,1).gap).toBeLessThan(1e-6);
    }
  });

  it('opens and rounds a speaking mouth and keeps the two corners joined', () => {
    for (const id of ['gardener','sable'] as const) {
      const mesh=face(id), pose=mesh.morphTargetInfluences!;
      pose.fill(0);
      const resting=aperture(mesh,2);
      pose[1]=.94;
      pose[2]=.4;
      pose[6]=1;
      const vowel=aperture(mesh,2);
      expect(vowel.gap).toBeGreaterThan(resting.gap+.018);
      expect(vowel.width).toBeLessThan(resting.width*.76);
      const feature=mesh.geometry.getAttribute('feature');
      for (const side of [-1,1]) {
        const corner:Vector3[]=[];
        for(let i=0;i<feature.count;i++) if(feature.getZ(i)===2 && feature.getX(i)*side>.998) {
          corner.push(mesh.getVertexPosition(i,new Vector3()));
        }
        expect(corner[0].distanceTo(corner.at(-1)!)).toBeLessThan(.0005);
      }
    }
  });

  it('keeps Sable’s jaw, skin and whiskers synced to his own expression', () => {
    const mesh=face('sable');
    const head=mesh.parent as Mesh;
    for (const surface of [mesh,head,head.getObjectByName('sable-loose-locks') as Mesh]) {
      const shader = { uniforms:{} as Record<string,{value:unknown}>, vertexShader:'', fragmentShader:'' };
      const paint=surface.material as MeshStandardMaterial;
      Reflect.apply(paint.onBeforeCompile,paint,[shader]);
      expect(shader.uniforms.actorPose.value).toBe(mesh.morphTargetInfluences);
    }
  });

  it('keeps layers distinct in the distance, restoring the world detail after a close-up', () => {
    const mesh=face('juniper');
    const { geometry }=mesh;
    const { drawRange, index }=geometry;
    const feature=geometry.getAttribute('feature');
    const full=drawRange.count;
    const camera=new PerspectiveCamera();
    const view=(range:number)=>{
      camera.position.set(0,0,range);
      camera.updateMatrixWorld();
      Reflect.apply(mesh.onBeforeRender,mesh,[null,null,camera]);
      return drawRange.start;
    };
    expect([10,12,10,8,12].map(view)).toEqual([0,full,full,0,full]);
    expect(drawRange.count).toBeLessThan(full*.3);
    for(let i=full;i<full+drawRange.count;i+=3){
      const layer=feature.getZ(index!.getX(i));
      if (feature.getZ(index!.getX(i+1))!==layer || feature.getZ(index!.getX(i+2))!==layer) {
        throw new Error('Mixed portrait layers at index '+i);
      }
    }
    const portrait=mesh.clone();
    usePortraitDetail(portrait);
    Reflect.apply(portrait.onBeforeRender,portrait,[]);
    expect(drawRange).toEqual({start:0,count:full});
    Reflect.apply(portrait.onAfterRender,portrait,[]);
    expect(drawRange.start).toBe(full);
  });
});
