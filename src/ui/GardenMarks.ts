/** Small painted signs shared by the map, touch controls and trail tracker. */
const sign = (shapes: string) =>
  `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`;

export const marks = {
  book: sign(`<path d="M16 9Q12 5 3 6V24Q12 23 16 27Q20 23 29 24V6Q20 5 16 9V27" fill="#a8debd" fill-opacity=".24"/>
    <path d="M7 12Q9 12 12 13M7 17Q9 17 12 18M21 7V17L23 15L25 16V6" stroke-width="1.6"/>`),
  walk: sign(`<g transform="rotate(25 16 16)" stroke="none" fill="currentColor">
    <path d="M6 22C5 20 3 15 6 11C10 7 14 12 13 16L12 21ZM6 24L12 23V26C12 30 6 30 6 26Z
      M20 14L19 9C18 5 22 0 26 4C29 7 28 12 26 15ZM20 16L26 17V19C26 23 20 23 20 19Z"/></g>`),
  stop: sign('<rect fill="currentColor" x="8" y="8" width="16" height="16" rx="3"/>'),
  Dash: sign('<path d="M5 12H12M3 17H9M5 22H6M14 23C28 25 27 12 29 6C24 10 10 6 14 23ZM10 27L22 15"/>'),
  Jump: sign('<path d="M9 12L16 5L23 12M16 5V21M8 21Q4 22 4 24C4 29 28 29 28 24Q28 22 24 21"/>'),
  Use: sign('<path d="M16 27C12 24 3 18 3 11C3 4 12 2 16 10C20 2 29 4 29 11C29 18 20 24 16 27Z" fill="currentColor" fill-opacity=".2"/>'),
  Pulse: sign('<path d="M16 3Q17 12 25 13Q17 14 16 23Q15 14 7 13Q15 12 16 3Z" fill="currentColor"/><path d="M8 19C-10 30 42 30 24 19"/>'),
};

export const pathLantern = `<svg viewBox="0 0 64 64" fill="none" stroke="#ffe0a2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M32 16C19 14 31 1 36 9Q39 16 32 16M32 51V59" stroke-width="2"/>
  <path d="M18 23Q17 40 25 49H39Q47 40 46 23Z" fill="#71dcb8" stroke-width="2"/>
  <path d="M23 48Q16 33 22 24H42Q48 33 41 48" fill="#285f54" stroke-width="1.5"/>
  <path d="M32 13C29 20 17 16 15 24H49C46 17 36 19 32 13ZM21 47H43L37 53H27Z" fill="#c58442" stroke-width="2"/>
  <path d="M32 25Q33 34 41 35Q33 36 32 45Q31 36 23 35Q31 34 32 25Z" fill="#ffffce"/>
  <path d="M9 28V38M5 33H13M52 12V20M49 16H55M51 41V47M49 44H53" stroke-width="2"/>
</svg>`;

export const blossom = `<svg viewBox="0 0 64 64" aria-hidden="true">
  <path fill="#83c7a1" d="M30 43Q8 27 4 40Q13 57 30 43M34 42Q44 19 60 27Q57 43 34 42"/>
  ${Array.from({ length: 5 }, (_, i) => `<path transform="rotate(${72 * i} 32 32)" d="M32 34C10 19 25 4 32 12C39 4 54 19 32 34Z" fill="#f6a39d" stroke="#ffe5af" stroke-width="2"/>`).join('')}
  <circle cx="32" cy="32" r="8" fill="#ffc458" stroke="#fff6ce" stroke-width="3"/>
</svg>`;

/** Keep shortcuts out of the button's accessible name as input devices change. */
export function keycap(key: string, controller = true): HTMLElement {
  const cap = document.createElement('kbd');
  cap.className = controller ? 'gamepad-only' : 'without-gamepad';
  cap.textContent = key;
  cap.setAttribute('aria-hidden', 'true');
  return cap;
}

export function walkButton(touch: boolean) {
  const button = document.createElement('button');
  button.className = 'garden-walk';
  button.type = 'button';
  button.setAttribute('aria-keyshortcuts', 'F');
  button.innerHTML = marks.walk + '<span>Walk there</span>';
  if (!touch) button.append(keycap('F', false));
  button.append(keycap('Y'));
  return button;
}

export function showWalking(button: HTMLButtonElement, moving: boolean) {
  button.classList.toggle('walking', moving);
  button.querySelector('span')!.textContent = moving ? 'Stop walking' : 'Walk there';
  button.querySelector('.gamepad-only')!.textContent = moving ? 'B' : 'Y';
  button.querySelector('svg')!.outerHTML = moving ? marks.stop : marks.walk;
}
