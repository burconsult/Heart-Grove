export const CREATURE_CARE_TASK_IDS = [
  'free_pollinators',
  'guide_foxes_home',
  'free_forest_spirit',
  'guide_birds_skyward',
] as const;

export const WILDLIFE_INTERACTION_IDS = [
  'sunken_hummingbird_mint',
  'sunken_hummingbird_gold',
  'sunken_hummingbird_rose',
  'sunken_garden_deer',
  'sunken_garden_fox',
  'cinder_hummingbird_ember',
  'cinder_perched_crow',
  'cinder_meadow_fox_1',
  'cinder_meadow_fox_2',
  'cinder_meadow_deer_1',
  'cinder_meadow_deer_2',
  'hollow_hummingbird_rose',
  'hollow_hummingbird_mint',
  'hollow_perched_crow',
  'mosslight_hollow_wolf',
  'mosslight_hollow_fox',
  'mosslight_hollow_deer',
  'cloud_hummingbird_gold',
  'cloud_hummingbird_blue',
  'cloud_perched_crow',
  'cloudmill_ridge_deer',
  'cloudmill_ridge_fox',
  'hub_sunken_hummingbird',
  'hub_cinder_hummingbird',
  'hub_cloudmill_hummingbird',
  'hub_sunken_deer',
  'hub_cinder_fox',
  'hub_mosslight_wolf',
  'hub_cloudmill_deer',
] as const;

export const WILDLIFE_INTERACTION_GOAL = WILDLIFE_INTERACTION_IDS.length;
export const CREATURE_CARE_GOAL =
  CREATURE_CARE_TASK_IDS.length + WILDLIFE_INTERACTION_GOAL;
