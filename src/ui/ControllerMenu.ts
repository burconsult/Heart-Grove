import { Pad, type PadFrame } from '../core/Gamepad';

const controls = 'button:enabled, a[href], summary, select:enabled, input:enabled';

function focus(element: HTMLElement) {
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// Compare screen positions so the same navigation works on wrapped layouts,
// song staves and the three-column channel puzzles.
function neighbor(current: HTMLElement, choices: HTMLElement[], dx: number, dy: number) {
  const from = current.getBoundingClientRect();
  let best = Infinity;
  let next: HTMLElement | undefined;
  for (const item of choices) {
    const to = item.getBoundingClientRect();
    const x = (to.left + to.right - from.left - from.right) / 2;
    const y = (to.top + to.bottom - from.top - from.bottom) / 2;
    const along = dx ? x * dx : y * dy;
    if (along < 2) continue;
    const score = along + 3 * Math.abs(dx ? y : x);
    if (score < best) { best = score; next = item; }
  }
  return next;
}

export function navigateMenu(pad: PadFrame, delta: number) {
  if (!pad.changed && !pad.dx && !pad.dy && !pad.look.y) return;
  const active = document.activeElement;
  const dialog = active?.closest<HTMLDialogElement>('dialog[open]') ??
    [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
  if (!dialog) return;
  if (pad.pressed(Pad.back) || (pad.pressed(Pad.menu) && dialog.id === 'hud-guide-panel') ||
    (pad.pressed(Pad.view) && dialog.matches('.moth-song'))) {
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
    return;
  }
  if (pad.pressed(Pad.use) && dialog.matches('.grove-conversation')) {
    dialog.querySelector<HTMLButtonElement>('.grove-answer')?.click();
    return;
  }
  if (pad.look.y) {
    const page = dialog.querySelector('.hud-guide-pages') ?? dialog;
    page.scrollTop += pad.look.y * delta * 720;
  }
  if (!pad.changed && !pad.dx && !pad.dy) return;
  const choices = [...dialog.querySelectorAll<HTMLElement>(controls)]
    .filter(item => item.getClientRects().length && !item.closest('[inert]') && getComputedStyle(item).visibility !== 'hidden');
  if (!choices.length) return;
  const current = active instanceof HTMLElement && choices.includes(active) ? active : undefined;
  if (!current) {
    focus(choices.find(item => item.matches('.fieldwork-tile,.fieldwork-note')) ?? choices[0]);
    return;
  }
  const step = Number(pad.pressed(Pad.right)) - Number(pad.pressed(Pad.left));
  if (step) {
    focus(choices[(choices.indexOf(current) + step + choices.length) % choices.length]);
  } else if (current instanceof HTMLSelectElement && (pad.dx || pad.pressed(Pad.confirm))) {
    current.selectedIndex = (current.selectedIndex + (pad.dx || 1) + current.length) % current.length;
    current.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (pad.pressed(Pad.confirm)) {
    current.click();
    if (document.activeElement?.id === 'guide-settings') {
      const first = dialog.querySelector<HTMLElement>('.settings-panel input:enabled');
      if (first) focus(first);
    }
  } else if (pad.dx || pad.dy) {
    const next = neighbor(current, choices, pad.dx, pad.dy);
    if (next) focus(next);
  }
}
