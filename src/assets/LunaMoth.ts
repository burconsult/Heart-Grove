import { Group, MeshStandardMaterial } from 'three';
import { createLunaWings } from './LunaWingPlates';
import { FaunaSculpt } from './FaunaSculpt';

/** A perched or airborne moon moth. Its owner places the thorax and supplies the flight weight. */
export function createLunaMoth() {
  const group = new Group();
  group.name = 'Luna moth';
  const body = new FaunaSculpt();
  body.oval([0, 0.009, 0], [0.049, 0.087, 0.051], '#f1e8c5');
  body.oval([0, -0.079, -0.007], [0.039, 0.087, 0.039], '#c3be9d');
  body.oval([0, 0.096, 0.019], [0.037, 0.041, 0.037], '#e6dcb1');
  const eyes = '#51445a';
  for (const side of [-1, 1]) {
    body.oval([side * 0.027, 0.101, 0.036], [0.014, 0.016, 0.014], eyes);
    body.oval([side * 0.032, 0.109, 0.043], [0.005, 0.005, 0.004], '#e0e3c5');
    body.taper(
      [
        [side * 0.023, 0.125, 0.016],
        [side * 0.047, 0.216, 0.014],
        [side * 0.113, 0.267, -0.006],
      ],
      [0.005, 0.004, 0.001],
      '#ae8d68',
    );
    for (let i = 0; i < 9; i++) {
      const f = i / 9,
        x = 0.035 + f * 0.072,
        y = 0.164 + 0.103 * f,
        extent = 0.024 * Math.sin(Math.PI * (f + 0.1));
      body.taper(
        [
          [side * x, y, 0.013 - f * 0.016],
          [side * (x - extent), y + 0.017, 0.011],
          [side * (x - extent * 1.5), y + 0.025, 0.003],
        ],
        [0.002, 0.004, 0.001],
        '#c8a576',
      );
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.043 - i * 0.03;
      body.taper(
        [
          [side * 0.026, y, 0.019],
          [side * (0.07 + i * 0.003), y - 0.015, 0.031],
          [side * 0.081, y - 0.052, 0.035],
        ],
        [0.004, 0.003, 0.001],
        '#c4b895',
      );
    }
  }
  const velvet = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    emissive: '#e5c895',
    emissiveIntensity: 0.09,
  });
  group.add(body.finish('Velvet thorax, legs and feathered antennae', velvet));
  const wings = createLunaWings();
  for (const pair of wings) group.add(...pair);
  return {
    group,
    update(t: number, flight: number, reducedMotion = false) {
      const amp = (0.16 + 0.26 * flight) * (reducedMotion ? 0.3 : 1);
      for (const [i, pair] of wings.entries()) {
        const side = i === 0 ? 1 : -1;
        for (const [lobe, wing] of pair.entries()) {
          const beat = t * (2.7 + 3.6 * flight);
          const flutter = Math.sin(beat - lobe * 0.46);
          // Share the main hinge so overlapping wing roots remain in their natural order.
          wing.rotation.y = side * (0.43 + amp * Math.sin(beat));
          wing.rotation.z = side * flutter * amp * (lobe ? 0.14 : 0.055);
          wing.rotation.x = lobe * amp * flutter * 0.12;
        }
      }
    },
  };
}
