interface Channels {
  kind: 'channels';
  instruction: string;
  source: string;
  destination: string;
  /** Row-major indices on a three-column board, from the west inlet to the east outlet. */
  path: number[];
  turns: number[];
}

interface Echo {
  kind: 'echo';
  instruction: string;
  notes: string[];
  phrase: number[];
}

interface Trail {
  kind: 'trail';
  instruction: string;
  waypoint: string;
  /** Walkable spots relative to the interaction site's origin. */
  stops: [number, number][];
}

export type Fieldwork = (Channels | Echo | Trail) & { outcome: string };

export const fieldActions: Record<Fieldwork['kind'], string> = {
  channels: 'E Turn the tiles',
  echo: 'E Play the notes',
  trail: 'E Follow the lights',
};

export const fieldwork: Record<string, Fieldwork | undefined> = {
  repair_irrigation: {
    outcome: 'The water is flowing!',
    kind: 'channels', instruction: 'Link the spring to the basin to turn the wheel and lift the gate.',
    source: 'Spring', destination: 'Basin', path: [0, 1, 4, 5], turns: [0, 3, 0, 1],
  },
  plant_lotus_seeds: {
    outcome: 'The lotuses are opening!',
    kind: 'trail', instruction: 'Carry a lotus seed through each glowing planting bed.',
    waypoint: 'Planting bed', stops: [[-3.81, 2.64], [1.73, 4.13], [4.29, 1.5]],
  },
  free_pollinators: {
    outcome: 'Here come the bees!',
    kind: 'echo', instruction: 'Sing the three notes that unlock the hive’s little golden padlock.',
    notes: ['Low', 'Middle', 'High'], phrase: [0, 2, 1],
  },
  clear_ash_beds: {
    outcome: 'The seeds have sprouted!',
    kind: 'channels', instruction: 'Join the root to the shoot so it can break through the ash.',
    source: 'Root', destination: 'Shoot', path: [3, 0, 1, 4, 5], turns: [0, 1, 2, 0, 3],
  },
  ring_wind_chimes: {
    outcome: 'The meadow is singing!',
    kind: 'echo', instruction: 'Listen to the wind, then strike the meadow chimes in the same order.',
    notes: ['Low', 'Middle', 'High'], phrase: [1, 0, 2, 1],
  },
  guide_foxes_home: {
    outcome: 'The foxes are home!',
    kind: 'trail', instruction: 'Light the paw prints to open the pen and lead the cubs home.',
    waypoint: 'Scent mark', stops: [[3.85, .45], [6.45, 1.45], [9.18, 3.17]],
  },
  awaken_fungi_lanterns: {
    outcome: 'The path is glowing!',
    kind: 'channels', instruction: 'Join the threads to light up the mushroom lantern.',
    source: 'Spore', destination: 'Lantern', path: [3, 4, 1, 2], turns: [1, 2, 3, 0],
  },
  free_forest_spirit: {
    outcome: 'The spirit is free!',
    kind: 'trail', instruction: 'Gather three lights to unfurl the woven cocoon.',
    waypoint: 'Spirit light', stops: [[-2.8, -2.1], [-5.5, 1.6], [-1.7, 3.8]],
  },
  listen_to_whisper_tree: {
    outcome: 'The tree sang back!',
    kind: 'echo', instruction: 'Echo the four notes hidden in the rustling branches.',
    notes: ['Low', 'Middle', 'High'], phrase: [2, 0, 1, 0],
  },
  restart_windmill: {
    outcome: 'The windmill is turning!',
    kind: 'channels', instruction: 'Turn the air channels to feed the ridge wind into the mill.',
    source: 'Wind', destination: 'Mill', path: [0, 3, 4, 1, 2, 5], turns: [0, 3, 1, 0, 2, 3],
  },
  mend_rope_route: {
    outcome: 'The bridge is ready!',
    kind: 'trail', instruction: 'Carry the rope along the bank. Tie all three posts to pull the boards level.',
    waypoint: 'Rope peg', stops: [[-.32, 1.24], [2.22, 1.24], [4.76, 1.24]],
  },
  guide_birds_skyward: {
    outcome: 'Up they go!',
    kind: 'echo', instruction: 'Play the little bird’s song to help the flock take flight.',
    notes: ['Low', 'Middle', 'High'], phrase: [0, 1, 2, 1, 2],
  },
};
