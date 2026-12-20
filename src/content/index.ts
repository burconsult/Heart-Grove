import cloudmillRidge from './regions/cloudmill_ridge.json';
import cinderMeadow from './regions/cinder_meadow.json';
import heartGrove from './regions/heart_grove.json';
import mosslightHollow from './regions/mosslight_hollow.json';
import sunkenGarden from './regions/sunken_garden.json';
import npcData from './dialogue/npcs.json';
import cinderMeadowTasks from './tasks/cinder_meadow.json';
import cloudmillRidgeTasks from './tasks/cloudmill_ridge.json';
import mosslightHollowTasks from './tasks/mosslight_hollow.json';
import sunkenGardenTasks from './tasks/sunken_garden.json';
import type {
  NpcDefinition,
  RegionDefinition,
  TaskDefinition,
} from '../world/types';

export const regionDefinitions = [
  heartGrove,
  sunkenGarden,
  cinderMeadow,
  mosslightHollow,
  cloudmillRidge,
] as RegionDefinition[];

export const taskDefinitions = [
  ...(sunkenGardenTasks as TaskDefinition[]),
  ...(cinderMeadowTasks as TaskDefinition[]),
  ...(mosslightHollowTasks as TaskDefinition[]),
  ...(cloudmillRidgeTasks as TaskDefinition[]),
];

export const npcDefinitions = npcData as NpcDefinition[];
