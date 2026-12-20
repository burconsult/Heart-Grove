/**
 * The OS cursor stays captured by the scene. On a puzzle or a story card,
 * use its relative motion to point at the actual buttons in the top layer.
 * Keyboard and touch still use those same buttons directly.
 */
export class PanelPointer {
  private readonly arrow = document.createElement('span');
  private hovered?: HTMLButtonElement;
  private pressed?: HTMLButtonElement;
  private x = 0;
  private y = 0;

  constructor() {
    this.arrow.className = 'panel-pointer';
    this.arrow.setAttribute('aria-hidden', 'true');
    this.arrow.innerHTML = `<svg viewBox="0 0 26 32" width="26" height="32" fill="none"
      stroke-linecap="round" stroke-linejoin="round">
      <path d="M2 2L22 16L13 17L18.5 27L13.5 30L8 19L2 26Z" fill="#fff4c7" stroke="#092f2c" stroke-width="2"/>
      <path d="M5 8L13 14L8 15L5 18Z" fill="#b5792f"/>
    </svg>`;
  }

  open(panel: HTMLElement) {
    this.close();
    const focus = document.activeElement;
    const start = focus instanceof HTMLButtonElement && panel.contains(focus) ? focus : panel;
    const box = start.getBoundingClientRect();
    this.x = box.left + box.width * (start === panel ? .5 : .73);
    this.y = box.top + box.height * (start === panel ? .5 : .67);
    // Children of a modal dialog draw above its backdrop.
    // Keep a hands-off cinematic clear until the player reaches for Skip.
    this.arrow.hidden = !(panel instanceof HTMLDialogElement);
    panel.append(this.arrow);
    this.move(0, 0);
    window.addEventListener('resize', this.resize);
    panel.addEventListener('scroll', this.resize);
  }

  close() {
    this.arrow.parentElement?.removeEventListener('scroll', this.resize);
    window.removeEventListener('resize', this.resize);
    this.hovered?.classList.remove('pointer-over');
    this.pressed = this.hovered = undefined;
    this.arrow.remove();
  }

  private readonly resize = () => this.move(0, 0);

  move(dx: number, dy: number) {
    if (dx || dy) this.arrow.hidden = false;
    this.x = Math.max(0, Math.min(window.innerWidth - 1, this.x + dx));
    this.y = Math.max(0, Math.min(window.innerHeight - 1, this.y + dy));
    this.arrow.style.transform = `translate3d(${this.x - 2}px, ${this.y - 2}px, 0)`;
    if (this.arrow.hidden) return;
    const next = this.hit();
    if (this.hovered === next) return;
    this.hovered?.classList.remove('pointer-over');
    this.hovered = next;
    next?.classList.add('pointer-over');
  }

  scroll(delta: number) {
    const panel = this.arrow.parentElement;
    if (panel) panel.scrollTop += delta;
  }

  down() {
    this.pressed = this.hit();
  }

  click() {
    const pressed = this.pressed;
    this.pressed = undefined;
    if (pressed && pressed === this.hit()) {
      pressed.focus({ preventScroll: true });
      pressed.click();
    }
  }

  private hit() {
    const button = document.elementFromPoint(this.x, this.y)?.closest('button');
    if (button && !button.disabled && this.arrow.parentElement?.contains(button)) return button;
  }
}
