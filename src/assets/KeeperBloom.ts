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
    for (let i = 0; i < count; i++) {
      const a = i * 2*Math.PI/count;
      const rows: Point[][] = [];
      for (let j = 0; j <= 6; j++) {
        const u = j / 6;
        rows.push([-1,-.55,0,.55,1].map((side): Point => {
          const arch = Math.sin(Math.PI * u);
          const spread = (open ? .014 : .007) * (arch**.73 + .04) * side;
          const radius = .008 + (open ? .034*u : .007*arch+.006*u);
          const z = .006*arch + (open ? .007*u*u : .023*u) + .004*side*side;
          return [Math.sin(a)*radius+Math.cos(a)*spread, Math.cos(a)*radius-Math.sin(a)*spread,z];
        }));
      }
      pin.fabric(rows, i%2 ? lining : dye);
      pin.stroke(rows.slice(1).map(row => row[2]), .0011, '#fff2b3');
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
      material.emissiveIntensity = .10 + .36*warmth + .19*glow;
    },
  };
}
