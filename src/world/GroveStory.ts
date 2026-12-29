import type { GroveMilestone } from './types';

export type GroveChapter = 'trail' | 'lantern' | 'gardens' | 'homecoming' | 'sendoff' | 'farewell';
export type GroveEncounter = 'mission' | 'welcome' | 'farewell';

export function groveChapter(milestone: GroveMilestone, restored: boolean): GroveChapter {
  if (restored) {
    if (milestone === 'farewell') return 'farewell';
    return milestone === 'celebrated' ? 'sendoff' : 'homecoming';
  }
  return milestone === 'trail' || milestone === 'lantern' ? milestone : 'gardens';
}

export function storyTarget(chapter: GroveChapter, inHub: boolean, regionId: string): string | null {
  if (!inHub) return chapter === 'homecoming' || chapter === 'sendoff' ? `return_to_hub_${regionId}` : null;
  switch (chapter) {
    case 'trail': return 'wick_lantern';
    case 'lantern':
    case 'homecoming': return 'juniper';
    case 'sendoff': return 'sable';
    default: return null;
  }
}

/** An encounter only advances the save once, after its last reply. */
export const storyPages = {
  mission: [
    { line: 'quiet', focus: 'memory', answer: 'What happened?' },
    { line: 'watch', focus: 'memory', answer: 'Can I help?' },
    { line: 'spark', focus: 'wonder', answer: 'I’ll tend the gardens' },
  ],
  welcome: [
    { line: 'answer', focus: 'reunion', answer: 'Listen together' },
    { line: 'reunion', focus: 'reunion', answer: 'Shall we dance?' },
    { line: 'welcome', focus: 'reunion', answer: 'Join the first dance' },
  ],
  farewell: [
    { line: 'farewell', focus: 'listening', answer: 'Carry the light' },
  ],
} as const;
export type StoryPage = typeof storyPages[GroveEncounter][number];

export const groveEncounters = {
  mission: { occasion: 'A song across the gate', next: 'gardens' },
  welcome: { occasion: 'The Night Bloom Festival', next: 'celebrated' },
  farewell: { occasion: 'Under the Heart Tree', next: 'farewell' },
} as const;

export function groveObjective(chapter: GroveChapter, inHub: boolean, touch: boolean, pad = false) {
  const use = pad ? 'press X' : touch ? 'tap Use' : 'press E';
  const pulse = pad ? 'press LB' : touch ? 'tap Pulse' : 'press Q';
  if (inHub && (chapter === 'trail' || chapter === 'lantern')) {
    const lit = chapter === 'lantern';
    return {
      kicker: 'The lantern path',
      title: lit ? 'Find Juniper at the Heart Tree' : 'Wake the path lantern',
      description: lit ? 'The wick caught. Follow its warm lights into the grove.' : 'A voice is calling from the grove. One wick still glimmers on the misty path.',
      hint: lit ? `Follow the lights, or ${pulse} to find the way.` : `${pad ? 'Move with the left stick or press Y' : touch ? 'Tap the path or choose Walk there' : 'Walk with WASD or press F'}, then ${use} beside the lantern.`,
      progressLabel: lit ? 'Lantern kindled' : 'On the south path',
      ratio: lit ? 0.5 : 0,
    };
  }
  if (chapter === 'homecoming') return {
    kicker: 'The Night Bloom Festival',
    title: inHub ? 'Meet Juniper under the Heart Tree' : 'Come home to Heart Grove',
    description: inHub ? 'Your friends have gathered. Juniper has saved a place for you.' : 'All four gardens are blooming. The keepers are lighting the festival lanterns for you.',
    hint: inHub ? `Follow the lanterns, or ${pulse} to find Juniper.` : `Follow the return arch and ${use} to cross.`,
    progressLabel: 'Four gardens in bloom', ratio: 1,
  };
  if (chapter === 'sendoff') return {
    kicker: 'The Night Bloom Festival', title: inHub ? 'Receive Sable’s farewell' : 'Come home to Sable',
    description: inHub ? 'The warden has a parting wish for you. Look for the gold stave on the far side of the Heart Tree.' : 'Sable has a parting wish for you at the festival in Heart Grove.',
    hint: inHub ? `Approach Sable and ${use}. You can stay afterward.` : `Find the return arch and ${use} to cross.`,
    progressLabel: 'The first dance', ratio: 1,
  };
  return null;
}
