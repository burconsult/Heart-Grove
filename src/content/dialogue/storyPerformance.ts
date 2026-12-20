import { MathUtils } from 'three';
import type { GuideFocus } from '../../assets/CharacterVisual';
import type { StoryPage } from '../../world/GroveStory';

/** Seconds relative to the first word of each recording. The opening bells
 * of 'answer' play before zero. Cues settle on a still pose for slow readers. */
export function storyPerformance(page: StoryPage, age: number, still: boolean): GuideFocus {
  if (still) return { mood: page.focus };
  const ramp = (a: number, b: number) => MathUtils.smoothstep(age, a, b);
  const beat = (a: number, b: number, c: number, d: number) => ramp(a, b) * (1 - ramp(c, d));
  switch (page.line) {
    case 'quiet':
      // Smile at the old tune. Listen for Ferrin in the unfilled rest.
      return {
        mood: age < 3.96 ? 'listening' : 'memory',
        turn: .23 * beat(1.15, 1.96, 3.54, 4.29) + .36 * beat(8.22, 8.89, 9.85, 11.26),
        bow: .07 * beat(4.45, 5.52, 6.35, 7.12) - .08 * beat(8.47, 8.97, 9.78, 10.65),
        shut: beat(6.25, 6.42, 6.66, 6.98),
      };
    case 'watch':
      // The flower stops moving for a moment as the last light dims.
      return {
        mood: page.focus,
        turn: .20 * beat(4.68, 5.2, 6.05, 6.68),
        bow: .18 * beat(6.1, 6.96, 8.12, 9.03),
        dim: beat(6.28, 7.6, 7.94, 9.21),
        shut: beat(7.56, 7.77, 7.99, 8.32),
      };
    case 'spark':
      return {
        mood: page.focus, bow: .21 * beat(.12, .64, 1.72, 2.71),
        offer: beat(1.24, 2.3, 3.35, 4.25) + .66 * beat(7.14, 7.93, 8.85, 9.82),
      };
    case 'answer':
      return {
        mood: page.focus, turn: .48 * beat(-1.38, -.52, 3.85, 4.86),
        bow: -.09 * beat(-.8, -.2, .64, 1.24), shut: beat(2.72, 2.9, 3.05, 3.36),
      };
    case 'reunion':
      return {
        mood: page.focus, turn: -.45 * beat(-.72, 0, 3.7, 4.75),
        shut: beat(1.85, 2.1, 2.29, 2.57), bow: .105 * beat(1.76, 2.24, 2.47, 2.95),
      };
    case 'welcome':
      return { mood: page.focus, offer: beat(.56, 1.41, 2.44, 3.42) + .68 * beat(4.68, 5.85, 6.4, 7.42) };
    case 'farewell':
      return {
        mood: page.focus, offer: beat(.08, .89, 1.83, 2.74),
        bow: .21 * beat(3.99, 4.86, 5.15, 5.94), shut: beat(4.45, 4.75, 5.03, 5.39),
      };
  }
}
