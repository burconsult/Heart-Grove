import { Color, MathUtils, MeshStandardMaterial } from 'three';
import { GroveFigureSculpt, type Point } from './GroveFigureSculpt';
import type { GroveGuideId } from './GroveGuidePortraits';

const flowers = {
  juniper: ['#ef8882', 5], rowan: ['#8cd899', 4], mira: ['#df95d7', 6], sable: ['#78ced1', 6],
  ferrin: ['#87d9de', 7], ember: ['#ffa045', 5], lumen: ['#b09afa', 5], tavi: ['#9adbef', 6],
} as const;

/** The keeper's last light sits inside a folded flower. All petals share
 * one draw and one hinge pose, opening out from the brass seat. */
export function keeperBloom(id: GroveGuideId) {
  const [dye, count] = flowers[id];
  const material = new MeshStandardMaterial({
    vertexColors: true, emissive: dye, emissiveIntensity: .1, roughness: .56,
  });
  const lining = new Color(dye).lerp(new Color('#fff2c9'), .52).getStyle();
  function sculpt(open: boolean) {
    const pin = new GroveFigureSculpt();
    // Each outer petal cups a smaller petal in the next gap. Their warm
    // veins catch the light at different angles as the setting opens.
    for (const inner of [false,true]) for (let i = 0; i < count; i++) {
      const a = (i + (inner ? .5 : 0))*2*Math.PI/count;
      const rows: Point[][] = [];
      const steps = inner ? 4 : 6;
      for (let j = 0; j <= steps; j++) {
        const u = j/steps;
        rows.push((inner ? [-1,0,1] : [-1,-.55,0,.55,1]).map((side): Point => {
          const arch = Math.sin(Math.PI*u);
          const spread = (open ? .0185 : .0068)*(inner ? .64 : 1)*(arch**.74+.057)*side;
          const radius = .007 + (open ? (inner ? .023 : .042)*u : .008*arch+.006*u);
          const z = .006*arch + (open ? (inner ? .016 : .009)*u*u : .023*u)
            + .005*side*side*arch + (inner ? .005 : 0);
          return [Math.sin(a)*radius+Math.cos(a)*spread,Math.cos(a)*radius-Math.sin(a)*spread,z];
        }));
      }
      pin.fabric(rows,inner ? lining : dye);
      if (!inner) pin.fabric(rows.slice(1).map(row=>row.slice(2,4).map(([x,y,z],j):Point=>[
        x-(x-row[2][0])*.64, y-(y-row[2][1])*.64, z+.0012-j*.0007,
      ])), '#ffe393');
    }
    return pin.finish(id + '-lantern-petals', material);
  }
  const bud = sculpt(false), bloom = sculpt(true);
  for (const attribute of ['position', 'normal'] as const) {
    bud.geometry.morphAttributes[attribute] = [bloom.geometry.getAttribute(attribute)];
  }
  bloom.geometry.dispose();
  bud.updateMorphTargets();
  bud.castShadow = false;
  bud.receiveShadow = false;
  return {
    bud,
    animate(warmth: number, glow: number) {
      bud.morphTargetInfluences![0] = MathUtils.smoothstep(warmth, 0, .98);
      material.emissiveIntensity = .062 + .29*warmth + .17*glow;
    },
  };
}
