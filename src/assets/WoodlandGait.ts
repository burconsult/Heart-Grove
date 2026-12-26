import { Color, Group, MathUtils, type MeshStandardMaterial } from 'three';
import { FaunaSculpt } from './FaunaSculpt';
import type { WoodlandCoat, WoodlandSpecies } from './WoodlandPortrait';

/** The foot follows a planted stance and a raised swing. Hock and elbow angles follow that target. */
export function woodlandLeg(
  species: WoodlandSpecies,
  pelt: WoodlandCoat,
  hind: boolean,
  side: number,
  hip: number,
  material: MeshStandardMaterial,
) {
  const deer = species === 'deer',
    paw = new FaunaSculpt();
  const upper = new FaunaSculpt(),
    lower = new FaunaSculpt();
  const upperLength = hip * (hind ? 0.68 : 0.52),
    lowerLength = hip - upperLength;
  const jointZ = hind ? -0.115 : -0.045;
  const ankleZ = hind ? -0.055 : 0.016;
  const ankle = deer ? 0.019 : 0.027,
    wrist = ankle * (hind ? 1.4 : 1.3);
  upper.shell(
    [
      [-upperLength - 0.013, wrist * 0.68, wrist * 0.84, jointZ],
      [-upperLength, wrist, wrist * 1.16, jointZ],
      [-upperLength * 0.94, wrist * 1.1, wrist * 1.24, jointZ],
      [-upperLength * 0.63, hind ? 0.052 : 0.042, hind ? 0.067 : 0.052, hind ? 0.047 : -0.031],
      [-upperLength * 0.44, hind ? 0.074 : 0.046, hind ? 0.102 : 0.06, hind ? 0.044 : -0.017],
      [-upperLength * 0.16, hind ? 0.089 : 0.057, hind ? 0.125 : 0.067, hind ? -0.009 : -0.016],
      [0.028, hind ? 0.086 : 0.059, hind ? 0.092 : 0.063, 0],
      [0.077, 0.042, 0.043, 0],
    ],
    pelt.side,
    [0, 0, 0],
    0,
    16,
  );
  const dz = ankleZ - jointZ;
  lower.shell(
    [
      [-lowerLength + 0.025, ankle * 0.78, ankle * 0.86, dz],
      [-lowerLength + 0.045, ankle * 0.84, ankle * 1.13, dz - 0.003],
      [-lowerLength * 0.58, ankle * 0.84, ankle * 0.98, dz * 0.58],
      [-0.027, wrist * 0.89, wrist * 1.04, 0.004],
      [0.012, wrist, wrist * 1.12, 0],
      [0.024, wrist * 0.56, wrist * 0.68, 0],
    ],
    pelt.socks,
    [0, 0, 0],
    0,
    14,
  );
  const hoof = deer ? '#514039' : pelt.socks;
  if (deer) {
    for (const toe of [-1, 1])
      paw.oval([toe * 0.012, 0.015, 0.012], [0.014, 0.022, 0.047], hoof, [0.18, -toe * 0.055, 0]);
  } else {
    paw.oval([0, 0.025, 0.006], [0.038, 0.027, 0.054], hoof);
    for (const toe of [-1, 0, 1])
      paw.oval([toe * 0.019, 0.015, 0.042], [0.016, 0.014, 0.027], hoof, [0, toe * 0.12, 0]);
  }
  const thigh = upper.finish(hind ? 'Haunch' : 'Shoulder', material),
    shin = lower.finish(hind ? 'Hock' : 'Forearm', material);
  // The stocking climbs into the upper leg and follows its bend through the stride.
  const position = thigh.geometry.getAttribute('position');
  const colors = thigh.geometry.getAttribute('color');
  const stocking = new Color(pelt.socks), tint = new Color();
  for (let i = 0; i < position.count; i++) {
    const height = -position.getY(i) / upperLength;
    const ankleLine = (hind ? 0.68 : 0.55) - 0.07 * Math.cos(position.getZ(i) * 20);
    tint.fromBufferAttribute(colors, i).lerp(stocking, MathUtils.smoothstep(height, ankleLine, 0.98));
    colors.setXYZ(i, tint.r, tint.g, tint.b);
  }
  const pad = paw.finish(deer ? 'Cloven hoof' : 'Paw', material);
  const heel = new Group();
  heel.position.set(0, -upperLength, jointZ);
  thigh.position.set(side * (deer ? 0.112 : 0.133), hip, hind ? -0.307 : 0.259);
  pad.position.set(0, -lowerLength, dz);
  heel.add(shin, pad);
  thigh.add(heel);
  const a = Math.hypot(upperLength, jointZ),
    b = Math.hypot(lowerLength, dz);
  const bindUpper = Math.atan2(jointZ, upperLength),
    bindLower = Math.atan2(dz, lowerLength);
  return {
    root: thigh,
    /** Maximum rise of the shoulder or haunch that still reaches the paw. */
    reach(stride: number, lift: number) {
      return Math.sqrt(Math.max(0, (a + b - .0015) ** 2 - (ankleZ + stride) ** 2)) - hip + lift;
    },
    pose(stride: number, lift: number, heave: number) {
      const z = ankleZ + stride,
        down = hip + heave - lift;
      const reach = MathUtils.clamp(Math.hypot(z, down), Math.abs(a - b) + 0.0001, a + b - 0.0001);
      const bend = Math.acos(MathUtils.clamp((a * a + reach * reach - b * b) / (2 * a * reach), -1, 1));
      const upperAngle = Math.atan2(z, down) - bend;
      const lowerAngle = Math.atan2(z - a * Math.sin(upperAngle), down - a * Math.cos(upperAngle));
      thigh.position.y = hip + heave;
      thigh.rotation.x = bindUpper - upperAngle;
      heel.rotation.x = bindLower - lowerAngle - thigh.rotation.x;
      pad.rotation.x = -thigh.rotation.x - heel.rotation.x + lift * 2.3;
    },
  };
}

/** A four-beat walk changes to a diagonal trot when the animal moves quickly. */
export function footfall(phase: number, travel: number, lift: number, stance = .6, target = { z: 0, y: 0 }) {
  const f = phase - Math.floor(phase);
  if (f < stance) {
    target.z = (.5 - f / stance)*travel;
    target.y = 0;
  } else {
    const t = (f - stance) / (1 - stance);
    const throwBack = t*(1-t)*(1-2*t)*(1-stance)/stance;
    target.z = (t*t*(3-2*t) - .5 - throwBack)*travel;
    target.y = Math.sin(t*Math.PI) ** 2 * lift;
  }
  return target;
}
