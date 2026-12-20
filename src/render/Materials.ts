import { Color } from 'three';

export const Palette = {
  skyTop: '#20345d',
  skyBottom: '#081120',
  fog: '#102033',
  heartGlow: '#ffdb92',
  heartLeaf: '#f8afbe',
  groveGround: '#355b3a',
  groveGroundAwake: '#48774a',
  gardenGround: '#5c6657',
  gardenBloom: '#6e9a68',
  gardenThrive: '#8fc18f',
  waterDormant: '#3a4957',
  waterAwake: '#6ea5b6',
  waterThrive: '#9deaf2',
  accentWarm: '#ffd68d',
  accentCool: '#8de3d0',
  text: '#fef6dc',
};

export function makeColor(value: string): Color {
  return new Color(value);
}
