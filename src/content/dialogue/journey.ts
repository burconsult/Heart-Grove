/** These captions are the scripts for the in-world story recordings. */
export const journeyLines = {
  path: {
    speakerId: 'juniper',
    text: 'Hello? A little light would be lovely. Can you wake the lantern beside the path?',
  },
  quiet: {
    speakerId: 'juniper',
    text: 'I’m Juniper. Ferrin and I used to sing across the garden gate. One night, a cold mist crept in. I sang my half of our song… and waited.',
  },
  watch: {
    speakerId: 'juniper',
    text: 'The mist swallowed the roads. Each of us stayed to tend one last light. I tried to go to Ferrin. My flame nearly went out.',
  },
  spark: {
    speakerId: 'juniper',
    text: 'Oh, look! Your cape caught a spark from the path lantern! You can carry our light through the gates while we keep the fires lit. Will you take it to Ferrin?',
  },
  answer: {
    speakerId: 'juniper',
    text: 'Oh! Ferrin! There’s the other half of our song. You remembered.',
  },
  reunion: {
    speakerId: 'ferrin',
    text: 'I heard Juniper laugh in the middle of our song. I missed that bit most of all.',
  },
  welcome: {
    speakerId: 'juniper',
    text: 'There you are! We saved you the first dance. Four gardens are blooming, and every lantern here is lit for you.',
  },
  farewell: {
    speakerId: 'sable',
    text: 'Take a little of this light with you, gardener. Whenever you come back, this gate will know your step.',
  },
} as const;

export const gardenerFarewell = 'I’m so glad I could help you all! Listen — the whole valley’s singing again!';

/** A guest at the Heart Tree is a long way from their work site. */
export const festivalLines: Readonly<Record<string, string>> = {
  ferrin: 'That last note? I sing it twice. The bees like an encore.',
  ember: 'Mira kept my ribbon. Even the wonky bow I tied!',
  lumen: 'Our little moth fell asleep. Shall we save it the last dance?',
  tavi: 'Grandad used to stand on my feet to dance. No… other way round!',
};

/** Index of the guide's immediate response within the resulting stage. */
export const restorationReplies: Readonly<Record<string, number>> = {
  repair_irrigation: 0, plant_lotus_seeds: 1, free_pollinators: 0,
  clear_ash_beds: 1, ring_wind_chimes: 0, guide_foxes_home: 0,
  awaken_fungi_lanterns: 0, free_forest_spirit: 1, listen_to_whisper_tree: 0,
  restart_windmill: 0, mend_rope_route: 1, guide_birds_skyward: 0,
};
