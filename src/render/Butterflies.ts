import {
  DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, MathUtils, Matrix4,
  MeshBasicMaterial, Object3D, Vector3, type Group,
} from 'three';
import { gardenGeometry } from './BotanicalGeometry';
import { gardenRandom } from './ValleySky';
import type { GameSceneId } from './regions/types';

const colors = {
  hub: ['#ff9961', '#fff4a1', '#993f50'],
  sunken_garden: ['#4bcfea', '#fffccb', '#384da4'],
  cinder_meadow: ['#ff766a', '#ffec8d', '#8b354b'],
  mosslight_hollow: ['#8e81ff', '#abfff6', '#493a9e'],
  cloudmill_ridge: ['#ffc435', '#fffccc', '#aa592f'],
};

// Keep foreground wings, petals and spirits from filling the lens on close-ups.
// Use the centre of each instance so both wings taper together in every camera,
// including the optional water reflection. The opening guide flies independently.
export const softenNearFlight = `
  float flightDepth = -(modelViewMatrix * instanceMatrix[3]).z;
  transformed *= smoothstep(.9, 4.8, flightDepth);
`;

/** Two scalloped lobes per side. Each membrane pivots at the thorax, keeping
 * the body, feelers and head steady through the downstroke. */
export function wings(id: GameSceneId) {
  const [base, light, edge] = colors[id];
  const g = gardenGeometry();
  const sides: number[] = [];
  for (const side of [-1, 1]) {
    const panels = [
      [[.04,-.14],[.35,-.56],[.88,-.76],[1,-.63],[.98,-.31],[.77,-.04],[.54,.11],[.04,.09]],
      [[.04,.04],[.65,-.01],[.77,.18],[.69,.44],[.46,.52],[.3,.69],[.08,.29]],
    ];
    for (const rim of panels) {
      const z = rim[0][1] < 0 ? -.19 : .23;
      const mid = g.vertex(side * .31, .048, z, light);
      const inner = rim.map(([x,y]) => g.vertex(side * (x * .79 + .065), .02, y * .79 + z * .21, base));
      const outer = rim.map(([x,y],i) => g.vertex(side * x, 0, y, i === 2 ? light : edge));
      for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length;
        g.tri(mid, inner[i], inner[j]);
        g.tri(inner[i], outer[i], outer[j]);
        g.tri(inner[i], outer[j], inner[j]);
      }
    }
    while (sides.length < g.vertexCount) sides.push(side);
    const body = g.vertex(side * .062, .01, 0, edge);
    const head = g.vertex(0, .078, -.24, light);
    const tail = g.vertex(0, 0, .37, edge);
    const keel = g.vertex(0, -.054, 0, edge);
    g.tri(head, body, tail);
    g.tri(body, keel, tail);
    g.tri(body, head, keel);
    g.tri(head, g.vertex(side * .028,.08,-.24,edge), g.vertex(side * .19,.21,-.46,light));
    while (sides.length < g.vertexCount) sides.push(0);
  }
  const geometry = g.finish();
  geometry.setAttribute('wing', new Float32BufferAttribute(sides, 1));
  return geometry;
}

export function createButterflies(id: GameSceneId, clock: { value: number }, beds: Group) {
  const random = gardenRandom(857 + id.length);
  const pose = new Object3D();
  const material = new MeshBasicMaterial({ side: DoubleSide, vertexColors: true, toneMapped: false });
  material.onBeforeCompile = shader => {
    shader.uniforms.uFlight = clock;
    shader.vertexShader = 'attribute float wing; uniform float uFlight;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        float i = float(gl_InstanceID);
        float flutter = sin(uFlight * (19. + 4.*cos(i)) + 4.2*i);
        float glide = .66 + .34 * sin(uFlight * 2.38 + i * 8.5);
        float stop = mod(uFlight+i*1.49,8.4);
        float perch=smoothstep(3.6,4.,stop)*(1.-smoothstep(5.45,5.8,stop));
        float angle = wing * mix(.51 + glide * flutter * .96,1.07+.16*sin(uFlight*4.),perch);
        vec3 transformed = vec3(position.x*cos(angle) - position.y*sin(angle),
                                position.x*sin(angle) + position.y*cos(angle), position.z);
        ${softenNearFlight}
        vColor.rgb *= .84 + .2*cos(angle);
      `);
  };

  // Take perches from the actual planting before visibility culling moves instances.
  const planting = beds.children.filter((child): child is InstancedMesh => child instanceof InstancedMesh && child.count > 0);
  const matrix = new Matrix4();
  const homes = Array.from({ length: 22 }, (_, i) => {
    const bed = planting[i % planting.length];
    if (!bed.geometry.boundingBox) bed.geometry.computeBoundingBox();
    bed.getMatrixAt(Math.floor(random() * bed.count * .2), matrix);
    return new Vector3(0, bed.geometry.boundingBox!.max.y, 0).applyMatrix4(matrix);
  });
  const friends = 5;
  const cloud = new InstancedMesh(wings(id), material, homes.length + friends);
  cloud.instanceMatrix.setUsage(DynamicDrawUsage);
  cloud.name = 'Garden butterflies';
  cloud.frustumCulled = false;
  cloud.count = 0;
  const call = new Vector3(), feet = new Vector3();
  let start = -10;
  const life = 4.8;
  return {
    cloud,
    pulse(at: Vector3) {
      // Repeating a Pulse leaves the butterflies already in flight undisturbed.
      if (clock.value - start < life) return;
      call.copy(at).sub(cloud.position);
      start = clock.value;
    },
    tick(delta: number, low: boolean, warmth: number, gardener?: Vector3) {
      const t = clock.value, age = t - start;
      if (gardener) feet.copy(gardener).sub(cloud.position);
      else start = -10;
      const count = Math.round((low ? 12 : homes.length)*(.15+.85*warmth));
      for (let i = 0; i < count; i++) {
        const home = homes[i];
        const a = t * (.72 + (i % 5) * .12) + i * 4.2;
        const lift = gardener ? 1 - MathUtils.smoothstep(feet.distanceTo(home), .55, 2.06) : 0;
        const visit = (t + i*1.49) % 8.4;
        const land = MathUtils.smoothstep(visit,2.3,3.9)*(1-MathUtils.smoothstep(visit,5.7,6.9))*(1-lift);
        const turn = Math.sin(a) * .75, reach = .27 + .53 * (1 + Math.sin(a * .61));
        pose.position.set(home.x + reach * Math.cos(a),
          home.y + .27 + reach * .37 + .16 * Math.sin(3.1 * a) + lift * .65,
          home.z + reach * turn);
        pose.position.lerp(home,land);
        pose.position.y += .027*land;
        pose.rotation.set(-.19 + .15 * Math.cos(a * 3.1), Math.PI - a, .34 * Math.cos(a * 2), 'YXZ');
        pose.rotation.y += land*visit*.8;
        pose.rotation.z *= 1-land;
        pose.scale.setScalar(.092 + .08 * (i % 4) / 3);
        pose.updateMatrix();
        cloud.setMatrixAt(i, pose.matrix);
      }
      cloud.count = count;
      if (gardener && age < life) {
        // Follow with a little lag, then settle where the flight started to slow.
        call.lerp(feet, 1 - Math.exp(-delta * 3.1 * (1 - MathUtils.smoothstep(age, 2.1, 3.9))));
        const n = low ? 3 : friends;
        for (let i = 0; i < n; i++) {
          const s = Math.max(0, age - i * .104);
          const a = i * (Math.PI * 2 / n) + s * (1.84 - i * .09);
          const size = MathUtils.smoothstep(s, 0, .45) * (1 - MathUtils.smoothstep(s, 3.44, life - .42));
          const r = .75 + .48 * Math.sin(.85 * s) + .25 * i + MathUtils.smoothstep(s, 2.5, 4.5);
          pose.position.set(call.x + r * Math.cos(a),
            .17 + size * (1.36 + .32 * Math.sin(3.9 * s + i) + i * .1),
            call.z + r * Math.sin(a));
          pose.rotation.set(-.34 + .24 * Math.sin(s * 5), Math.PI - a, .33 * Math.cos(s * 3.3 + i), 'YXZ');
          pose.scale.setScalar(size * (.162 + .021 * (i % 3)));
          pose.updateMatrix();
          cloud.setMatrixAt(cloud.count++, pose.matrix);
        }
      }
      cloud.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      cloud.removeFromParent();
      cloud.geometry.dispose();
      material.dispose();
      cloud.dispose();
    },
  };
}
