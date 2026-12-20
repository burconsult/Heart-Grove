import { Vector2, Vector3 } from 'three';

// Materials are built before their scene exists, sometimes compiled much later.
// Key by the garden's own clock so a sleeping grove can't inherit a pocket's wave.
export class Season {
  readonly tide = { value: 0 };
  readonly visitor = { value: new Vector2(999,999) };
  readonly waterStep = new Vector3(0, 0, 2); // World x, z and seconds since contact.
  readonly ridge = { value: 0 };
}
const seasons = new WeakMap<object, Season>();
export function season(clock: object) {
  let state = seasons.get(clock);
  if (!state) seasons.set(clock, state = new Season());
  return state;
}
