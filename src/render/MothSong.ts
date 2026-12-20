import {
  AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedMesh, MeshBasicMaterial, Object3D, Points, PointsMaterial, type Scene, type Vector3,
} from 'three';
import { createLunaMoth } from '../assets/LunaMoth';
import { echoes } from '../world/MothSong';
import { groveFlowerGeometry } from './GroveWildflowers';
import { gardenRandom } from './ValleySky';

// Both effects belong to the current scene and share its normal geometry/material disposal pass.
export function createEchoGuide(scene: Scene) {
  const moth = createLunaMoth();
  const body = moth.group;
  body.name = 'The lantern moth on the keepsake trail';
  body.scale.setScalar(0.88);
  const count = 36;
  const geometry = new BufferGeometry();
  const positions = new Float32BufferAttribute(new Float32Array((count + 1) * 3), 3);
  geometry.setAttribute('position', positions);
  const dust = new Points(geometry, new PointsMaterial({
    size: 0.16, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  }));
  dust.material.onBeforeCompile = shader => {
    // The last point travels with the thorax and casts a soft halo behind the wings.
    shader.vertexShader = 'varying float halo;\n' + shader.vertexShader.replace('gl_PointSize = size;', `
      halo = gl_VertexID == ${count} ? 1. : 0.;
      gl_PointSize = size * (1. + 10. * halo);
    `);
    shader.fragmentShader = 'varying float halo;\n' + shader.fragmentShader.replace('#include <map_particle_fragment>', `
      #include <map_particle_fragment>
      vec2 p = abs(gl_PointCoord - 0.5) * 2.;
      float star = 1. - smoothstep(.3, 1.15, pow(p.x, .65) + pow(p.y, .65));
      diffuseColor.a *= mix(star, .5 * exp(-5. * dot(p, p)), halo);
    `);
  };
  dust.frustumCulled = false;
  body.visible = dust.visible = false;
  scene.add(body, dust);

  return {
    hide() { body.visible = dust.visible = false; },
    update(from: Vector3, to: Vector3, bearing: number, elapsed: number, reduced: boolean, accent: string) {
      const t = reduced ? 0 : elapsed;
      const dx = to.x - from.x, dz = to.z - from.z;
      const distance = Math.hypot(dx, dz);
      const x = Math.sin(bearing), z = -Math.cos(bearing);
      // Lead the gardener by a few steps, then hover over the find.
      const lead = Math.min(distance, 3.3 + 0.56 * Math.sin(t * 1.9));
      const sway = 0.52 * Math.sin(t * 2.2);
      const height = Math.max(1.78, from.y + 0.62) + Math.cos(t * 2.7) * 0.17;
      body.position.set(from.x + x * lead + z * sway, height, from.z + z * lead - x * sway);
      body.rotation.set(-0.38, Math.atan2(x, z) + 0.44 * Math.sin(t * 2.4), 0.17 * Math.cos(t * 2.2));
      body.visible = dust.visible = true;
      moth.update(t * 1.5, 1, reduced);
      dust.material.color.set(accent);
      dust.position.copy(from);
      for (let i = 0; i < count; i++) {
        const f = (i / count + t * 0.52) % 1;
        const along = f * lead;
        const across = sway * f + (0.1 + 0.15 * (1 - f)) * Math.sin(17 * f + i * 2.4);
        positions.setXYZ(i, x * along + z * across,
          (height - from.y) * f - 0.57 * (1 - f) + Math.cos(i * 4.3 + t) * 0.14,
          z * along - x * across);
      }
      positions.setXYZ(count, body.position.x - from.x, height - from.y, body.position.z - from.z);
      positions.needsUpdate = true;
      return distance;
    },
  };
}

/** Five interleaved drifts of flowers open in one instanced draw, then fold back into the soil. */
export function createMoonflowers(scene: Scene) {
  const geometry = groveFlowerGeometry('daisy', true);
  const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false });
  const age = { value: 0 };
  material.onBeforeCompile = shader => {
    shader.uniforms.songAge = age;
    shader.vertexShader = 'uniform float songAge; attribute float delay; attribute vec3 budPosition;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float t = songAge - delay;
        float growth = smoothstep(0., .46, t) * (1. - smoothstep(4.7, 6., t));
        float openPetals = smoothstep(.16, .85, t) * (1. - smoothstep(4.4, 5.3, t));
        transformed = mix(budPosition, position, openPetals) * growth;
      `);
  };
  const flowers = new InstancedMesh(geometry, material, 155);
  const delays = new Float32Array(flowers.count);
  const stem = new Object3D(), random = gardenRandom(752);
  for (let i = 0; i < flowers.count; i++) {
    const r = .73 + (i / flowers.count) * 4.5;
    const angle = (i % echoes.length) * Math.PI * 2 / echoes.length + r * 1.42 + (random() - .5) * .53;
    stem.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    stem.rotation.y = angle + random() * 3;
    stem.scale.setScalar(.88 + random() * .85);
    stem.updateMatrix();
    flowers.setMatrixAt(i, stem.matrix);
    flowers.setColorAt(i, new Color(echoes[i % echoes.length].accent).multiplyScalar(1.4));
    delays[i] = r * .29;
  }
  geometry.setAttribute('delay', new InstancedBufferAttribute(delays, 1));
  flowers.name = 'The five verses';
  flowers.visible = false;
  scene.add(flowers);
  return {
    hide() { flowers.visible = false; },
    bloom(at: Vector3, reduced: boolean) {
      flowers.position.set(at.x, 0.025, at.z);
      flowers.visible = true;
      age.value = reduced ? 2.6 : 0;
    },
    update(delta: number, reduced: boolean) {
      if (!flowers.visible) return;
      age.value += delta;
      if (age.value > (reduced ? 4.4 : 7.6)) flowers.visible = false;
    },
  };
}
