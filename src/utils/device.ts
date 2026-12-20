export function prefersTouchControls(): boolean {
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const fine = window.matchMedia?.('(pointer: fine)').matches ?? false;
  return coarse || (!fine && navigator.maxTouchPoints > 0);
}
