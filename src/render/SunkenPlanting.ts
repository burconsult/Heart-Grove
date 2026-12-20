import { createPocketBeds, type PlantSpecies } from './PocketPlanting';
import { gardenWaterAt } from './GardenPond';
import { inSunkenChannel } from './SunkenIrrigation';
import { flagIris, floweringRush } from './SunkenBotany';

export function createSunkenBeds(nearPath: (x: number, z: number) => boolean, clock: { value: number }) {
  const planting: PlantSpecies[] = [
    {
      name: 'Blue flag iris',
      geometry: flagIris(false),
      count: 390,
      scale: [0.77, 1.22],
      drifts: [
        [-3.4, 7.8, 2.1, 0.76, 0.29],
        [-9.6, 8.8, 2.2, 0.78, -0.35],
        [-6.1, 2.2, 1.6, 0.67, -0.85],
        [1.3, -1.25, 3.1, 0.7, -0.12],
        [9.5, 2.7, 2.9, 0.79, -0.25],
        [-8, -3, 2.4, 0.68, 1.2],
        [4.4, -8.0, 2.5, 0.85, -0.32],
      ],
    },
    {
      name: 'Golden water iris',
      geometry: flagIris(true),
      count: 235,
      scale: [0.78, 1.13],
      drifts: [
        [-7.1, 7.6, 1.4, 0.56, 1.04],
        [0.6, 5.8, 1.3, 0.6, -0.65],
        [-3.4, -1.3, 1.8, 0.65, -0.32],
        [6.0, 0.2, 1.6, 0.64, -0.95],
        [9.3, -6.1, 2.2, 1.0, 0.25],
        [-12.8, -0.7, 1.7, 0.64, -0.24],
      ],
    },
    {
      name: 'Blush flowering rush',
      geometry: floweringRush(),
      count: 270,
      scale: [0.8, 1.18],
      drifts: [
        [-14.9, 8.7, 2.6, 0.6, -0.2],
        [-4.0, -7.2, 2.4, 0.7, 0.34],
        [5.0, 6.9, 1.8, 0.73, 1.25],
        [-0.4, 0.3, 1.6, 0.53, 0.56],
        [-9.5, -1.3, 2.1, 0.6, -0.35],
        [3.5, 9.5, 2.2, 0.72, -0.51],
        [-9, 10.6, 2.2, 0.62, -0.3],
      ],
    },
  ];
  return createPocketBeds(
    planting,
    nearPath,
    clock,
    8317,
    (x, z) => gardenWaterAt(x, z, 0.15) || inSunkenChannel(x, z)
      || (Math.abs(x + 14.8) < 1.22 && Math.abs(z - 9.46) < 0.64),
  );
}
