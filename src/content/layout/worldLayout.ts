export interface TerrainMoundLayout {
  position: [number, number, number];
  scale: [number, number, number];
  color: string;
}

export interface BloomCharmDefinition {
  id: string;
  regionId: string;
  position: [number, number, number];
  accent: string;
  unlock?: 'always' | 'all_regions_thriving';
  displayName?: string;
  discoveryText?: string;
}

export const WORLD_HALF_EXTENT = 68;
export const ACTION_AREA_SCALE = 1.24;

type LayoutPoint = [number, number, number];
type LayoutRoute = [number, number][];

export const GROVE_ARRIVAL = {
  arch: [0.1, -0.06, 26.45] as LayoutPoint,
  spawn: [0.1, 1.1, 20.5] as LayoutPoint,
  lantern: [-1.33, 0, 15.1] as LayoutPoint,
  facingYaw: Math.PI,
};

const HEART_CENTER: LayoutPoint = [0, 0, 0];
const SUNKEN_CENTER: LayoutPoint = [28, 0, -16];
const CINDER_CENTER: LayoutPoint = [-29, 0, -16];
const MOSSLIGHT_CENTER: LayoutPoint = [-24, 0, 26];
const CLOUDMILL_CENTER: LayoutPoint = [28, 0, 25];

function scalePointAround(
  center: LayoutPoint,
  point: LayoutPoint,
  scale = ACTION_AREA_SCALE,
): LayoutPoint {
  return [
    center[0] + (point[0] - center[0]) * scale,
    point[1],
    center[2] + (point[2] - center[2]) * scale,
  ];
}

function scaleRouteAround(
  center: LayoutPoint,
  route: LayoutRoute,
  scale = ACTION_AREA_SCALE,
): LayoutRoute {
  return route.map(([x, z]) => [
    center[0] + (x - center[0]) * scale,
    center[2] + (z - center[2]) * scale,
  ]);
}

function scaleMoundAround(
  center: LayoutPoint,
  mound: TerrainMoundLayout,
  scale = ACTION_AREA_SCALE,
): TerrainMoundLayout {
  const position = scalePointAround(center, mound.position, scale);
  return {
    ...mound,
    position,
    scale: [mound.scale[0] * scale, mound.scale[1], mound.scale[2] * scale],
  };
}

function offsetPoint(center: LayoutPoint, offset: LayoutPoint): LayoutPoint {
  return [center[0] + offset[0], offset[1], center[2] + offset[2]];
}

export const REGION_LAYOUTS = {
  heart_grove: {
    center: HEART_CENTER,
    legacyCenter: [0, 0, 0],
    travelRoute: [] as [number, number][],
    futureGate: scalePointAround(HEART_CENTER, [0, 0, 9.4]),
    reliefMounds: [
      scaleMoundAround(HEART_CENTER, { position: [-7, -0.38, -2.6], scale: [5.2, 1.3, 3.4], color: '#3f5f46' }),
      scaleMoundAround(HEART_CENTER, { position: [7.6, -0.4, 2.1], scale: [4.6, 1.2, 3.2], color: '#41674b' }),
      scaleMoundAround(HEART_CENTER, { position: [0, -0.42, -7.9], scale: [7.8, 1.2, 2.8], color: '#37563e' }),
    ] satisfies TerrainMoundLayout[],
  },
  sunken_garden: {
    center: SUNKEN_CENTER,
    legacyCenter: [23, 0, -14],
    travelRoute: scaleRouteAround(SUNKEN_CENTER, [
      [5.4, -1.8],
      [10.2, -5.5],
      [15.4, -9.2],
      [21.2, -12.3],
      [26.2, -15.2],
    ]),
    reliefMounds: [
      scaleMoundAround(SUNKEN_CENTER, { position: [25.6, -0.38, -20.2], scale: [4.2, 1.1, 2.8], color: '#526056' }),
      scaleMoundAround(SUNKEN_CENTER, { position: [31.4, -0.34, -11.5], scale: [3.6, 0.9, 2.3], color: '#61715f' }),
    ] satisfies TerrainMoundLayout[],
  },
  cinder_meadow: {
    center: CINDER_CENTER,
    legacyCenter: [-22, 0, -12],
    travelRoute: scaleRouteAround(CINDER_CENTER, [
      [-4.8, -1.6],
      [-10.1, -5.2],
      [-15.7, -8.8],
      [-21.3, -12.6],
      [-27.2, -15.5],
    ]),
    landmarks: {
      ashAnchor: scalePointAround(CINDER_CENTER, [-31.2, 0, -17.8]),
      chimeAnchor: scalePointAround(CINDER_CENTER, [-26.8, 0, -19.6]),
      foxCage: scalePointAround(CINDER_CENTER, [-33.6, 0, -14.9]),
      burrow: scalePointAround(CINDER_CENTER, [-25.6, 0, -11.9]),
      foxPath: scaleRouteAround(CINDER_CENTER, [
        [-32.5, -15.2],
        [-30.3, -15.0],
        [-28.4, -14.1],
        [-26.8, -13.1],
        [-25.8, -12.0],
      ]),
    },
    reliefMounds: [
      scaleMoundAround(CINDER_CENTER, { position: [-35.6, -0.44, -17.6], scale: [4.4, 1.1, 2.8], color: '#54423d' }),
      scaleMoundAround(CINDER_CENTER, { position: [-28.1, -0.42, -21.4], scale: [5.6, 1.2, 3.2], color: '#584540' }),
      scaleMoundAround(CINDER_CENTER, { position: [-24.6, -0.4, -12.8], scale: [3.8, 0.95, 2.4], color: '#675146' }),
    ] satisfies TerrainMoundLayout[],
  },
  mosslight_hollow: {
    center: MOSSLIGHT_CENTER,
    legacyCenter: [-18, 0, 18],
    travelRoute: scaleRouteAround(MOSSLIGHT_CENTER, [
      [-3.4, 4.2],
      [-7.8, 9.4],
      [-12.6, 14.5],
      [-17.6, 19.8],
      [-22.1, 24.2],
    ]),
    reliefMounds: [
      scaleMoundAround(MOSSLIGHT_CENTER, { position: [-26.4, -0.38, 21.8], scale: [4.6, 1.15, 3.4], color: '#3d5347' }),
      scaleMoundAround(MOSSLIGHT_CENTER, { position: [-20.1, -0.44, 29.8], scale: [4.1, 1.05, 2.6], color: '#324c41' }),
    ] satisfies TerrainMoundLayout[],
  },
  cloudmill_ridge: {
    center: CLOUDMILL_CENTER,
    legacyCenter: [20, 0, 18],
    travelRoute: scaleRouteAround(CLOUDMILL_CENTER, [
      [4.1, 4.6],
      [9.2, 9.1],
      [14.6, 13.1],
      [19.8, 17.5],
      [25.2, 22.4],
    ]),
    reliefMounds: [
      scaleMoundAround(CLOUDMILL_CENTER, { position: [22.8, -0.36, 22.4], scale: [4.2, 1, 2.4], color: '#617b90' }),
      scaleMoundAround(CLOUDMILL_CENTER, { position: [31.1, -0.32, 28.7], scale: [4.9, 1.18, 2.7], color: '#71879d' }),
    ] satisfies TerrainMoundLayout[],
  },
} as const;

export const BLOOM_CHARMS: readonly BloomCharmDefinition[] = [
  { id: 'charm-sunken-overlook', regionId: 'sunken_garden', position: scalePointAround(SUNKEN_CENTER, [20.8, 0.88, -18.7]), accent: '#8de3d0' },
  { id: 'charm-sunken-lotus', regionId: 'sunken_garden', position: scalePointAround(SUNKEN_CENTER, [30.2, 0.96, -11.8]), accent: '#8de3d0' },
  { id: 'charm-sunken-ruin', regionId: 'sunken_garden', position: scalePointAround(SUNKEN_CENTER, [34.1, 1.02, -21.8]), accent: '#8de3d0' },
  { id: 'charm-cinder-berm', regionId: 'cinder_meadow', position: scalePointAround(CINDER_CENTER, [-35.1, 1.02, -19.8]), accent: '#f3aa63' },
  { id: 'charm-cinder-burrow', regionId: 'cinder_meadow', position: scalePointAround(CINDER_CENTER, [-24.1, 0.92, -8.0]), accent: '#f3aa63' },
  { id: 'charm-cinder-trail', regionId: 'cinder_meadow', position: scalePointAround(CINDER_CENTER, [-28.4, 0.84, -13.6]), accent: '#f3aa63' },
  { id: 'charm-hollow-root', regionId: 'mosslight_hollow', position: scalePointAround(MOSSLIGHT_CENTER, [-27.8, 0.92, 23.8]), accent: '#8ff0b2' },
  { id: 'charm-hollow-cap', regionId: 'mosslight_hollow', position: scalePointAround(MOSSLIGHT_CENTER, [-20.8, 1.06, 30.2]), accent: '#8ff0b2' },
  { id: 'charm-hollow-ring', regionId: 'mosslight_hollow', position: scalePointAround(MOSSLIGHT_CENTER, [-24.1, 1.12, 26.9]), accent: '#8ff0b2' },
  { id: 'charm-cloudmill-ridge', regionId: 'cloudmill_ridge', position: scalePointAround(CLOUDMILL_CENTER, [23.4, 0.96, 23.2]), accent: '#b0d6ff' },
  { id: 'charm-cloudmill-sky', regionId: 'cloudmill_ridge', position: scalePointAround(CLOUDMILL_CENTER, [31.8, 1.02, 29.4]), accent: '#b0d6ff' },
  { id: 'charm-cloudmill-rope', regionId: 'cloudmill_ridge', position: scalePointAround(CLOUDMILL_CENTER, [28.7, 1.16, 18.9]), accent: '#b0d6ff' },
  { id: 'charm-heart-finale', regionId: 'heart_grove', position: scalePointAround(HEART_CENTER, [0, 1.1, 8.2]), accent: '#ffdb92', unlock: 'all_regions_thriving' },
  {
    id: 'echo-heart-lost-ribbon',
    regionId: 'heart_grove',
    position: offsetPoint(HEART_CENTER, [-18.3, 1.06, 17.1]),
    accent: '#ffd98e',
    displayName: 'Echo Keepsake: Lost Ribbon',
    discoveryText: 'A festival ribbon was tucked into the outer roots, still warm with Mira\'s last rehearsal song.',
  },
  {
    id: 'echo-sunken-brass-key',
    regionId: 'sunken_garden',
    position: offsetPoint(SUNKEN_CENTER, [-17.8, 1.02, 13.2]),
    accent: '#8de3d0',
    displayName: 'Echo Keepsake: Silt Key',
    discoveryText: 'Ferrin must have hidden this brass key where the old water maps end.',
  },
  {
    id: 'echo-cinder-fox-bell',
    regionId: 'cinder_meadow',
    position: offsetPoint(CINDER_CENTER, [16.6, 1.02, 14.6]),
    accent: '#f3aa63',
    displayName: 'Echo Keepsake: Fox Bell',
    discoveryText: 'The tiny bell gives one brave chime, like a fox testing whether the meadow is safe.',
  },
  {
    id: 'echo-hollow-mooncap-vial',
    regionId: 'mosslight_hollow',
    position: offsetPoint(MOSSLIGHT_CENTER, [-18.4, 1.04, -5.2]),
    accent: '#8ff0b2',
    displayName: 'Echo Keepsake: Mooncap Vial',
    discoveryText: 'Sleeping spores swirl inside the vial, brightening only when no one rushes them.',
  },
  {
    id: 'echo-cloudmill-blue-pennant',
    regionId: 'cloudmill_ridge',
    position: offsetPoint(CLOUDMILL_CENTER, [16.8, 1.18, 13.8]),
    accent: '#b0d6ff',
    displayName: 'Echo Keepsake: Blue Pennant',
    discoveryText: 'A torn skyroute pennant snaps once in a private gust, pointing beyond the ridge.',
  },
] as const;

export const TOTAL_BLOOM_CHARMS = BLOOM_CHARMS.length;
