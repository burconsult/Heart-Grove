import { blossom } from './GardenMarks';
import './ending.css';

const cards = [
  ['Heart Grove', 'The Night Bloom Festival', 'Created by Burconsult'],
  ['The Heart Tree', 'At home in the grove', 'Juniper · Rowan · Mira · Sable'],
  ['Across the gates', 'The returning keepers', 'Ferrin of Sunken Garden', 'Ember of Cinder Meadow', 'Lumen of Mosslight Hollow', 'Tavi of Cloudmill Ridge'],
  ['The Night Bloom Waltz', 'Voices, sound & music', 'Performed with ElevenLabs', 'The gardener’s farewell · Sarah, ElevenLabs v4'],
  ['The living valley', 'Art & development', 'Illustrations by OpenAI ImageGen', 'This edition was almost entirely reworked using OpenAI’s GPT-6.3 Astra.'],
  ['Under the canopy', 'Built with', 'Three.js · TypeScript · Vite', '@pmndrs/vanilla · postprocessing'],
  ['Thank you for playing', 'Until next time', '“Whenever you come back, this gate will know your step.”', '— Sable'],
];

const credits = cards.map(([title, role, ...lines], index) => `
  <article>
    ${index === 0 || index === cards.length - 1 ? `<div class="ending-flower" aria-hidden="true">${blossom}</div>` : ''}
    <p class="farewell-kicker">${role}</p>
    <h2>${title}</h2>
    ${lines.map(line => `<p>${line}</p>`).join('')}
  </article>`).join('');

/** Both views share a modal so focus never falls through to gameplay between them. */
export class PortalFarewellOverlay {
  readonly dialog = document.createElement('dialog');
  private readonly track: HTMLElement;
  private readonly window: HTMLElement;
  private observer?: ResizeObserver;
  private reel?: Animation;
  private page = 0;
  private quiet = false;
  private readonly pause: HTMLButtonElement;

  constructor(parent: HTMLElement, private readonly stay: () => void, private readonly done: () => void,
    private readonly save: () => boolean, onExit: () => void) {
    this.dialog.className = 'farewell-overlay';
    this.dialog.innerHTML = `
      <section class="farewell-panel">
        <p class="farewell-kicker">The Bloom Arch</p>
        <h2 class="farewell-title" id="farewell-title">One last look?</h2>
        <p class="farewell-copy" id="farewell-copy">Stay as long as you like. Exit to see the credits and return to the title. Choose “Continue journey” to visit again.</p>
        <button class="farewell-keepsake">Save a keepsake</button>
        <p class="farewell-status" role="status"></p>
        <div class="farewell-actions"><button>Stay and explore</button><button>Exit</button></div>
      </section>
      <section class="ending-roll" aria-label="Credits">
        <div class="ending-grove" aria-hidden="true"></div>
        <div class="ending-lights" aria-hidden="true"></div>
        <div class="ending-window"><div class="ending-track">${credits}</div></div>
        <div class="ending-controls">
          <button class="ending-skip">Skip credits</button>
          <button class="ending-pause">Pause credits</button>
          <a href="/credits.html?from=game#credits" target="_blank" rel="noopener noreferrer" aria-label="About &amp; credits (opens in a new tab)">About &amp; credits</a>
        </div>
      </section>`;
    this.window = this.dialog.querySelector('.ending-window')!;
    this.track = this.dialog.querySelector('.ending-track')!;
    const lights = this.dialog.querySelector('.ending-lights')!;
    for (let i = 0; i < 24; i++) {
      const mote = document.createElement('i');
      mote.style.left = (i * 38.2 % 100) + '%';
      mote.style.top = (24 + i * 17.77 % 71) + '%';
      mote.style.animationDelay = (-i * 1.4) + 's';
      mote.style.animationDuration = (7 + i % 6) + 's';
      lights.append(mote);
    }
    this.dialog.querySelector('.farewell-keepsake')!.addEventListener('click', () => {
      this.dialog.querySelector('.farewell-status')!.textContent = this.save()
        ? 'Keepsake download started.' : 'The image could not be saved. Try again.';
    });
    this.dialog.querySelector('.farewell-actions button')!.addEventListener('click', () => this.close());
    this.dialog.querySelector('.farewell-actions button:last-child')!.addEventListener('click', () => {
      if (!this.isOpen || this.rolling) return;
      onExit();
      this.dialog.classList.add('rolling');
      this.dialog.removeAttribute('aria-labelledby');
      this.dialog.removeAttribute('aria-describedby');
      this.dialog.setAttribute('aria-label', 'Heart Grove credits');
      this.beginCredits();
      this.dialog.querySelector<HTMLButtonElement>('.ending-skip')!.focus();
    });
    this.dialog.querySelector('.ending-skip')!.addEventListener('click', () => this.close());
    this.pause = this.dialog.querySelector('.ending-pause')!;
    this.pause.addEventListener('click', () => this.setPaused(!this.dialog.classList.contains('paused')));
    this.dialog.querySelector('.ending-controls a')!.addEventListener('click', () => this.setPaused(true));
    this.dialog.addEventListener('cancel', event => { event.preventDefault(); this.close(); });
    parent.append(this.dialog);
  }

  get rolling(): boolean { return this.dialog.classList.contains('rolling'); }
  get isOpen(): boolean { return this.dialog.open; }

  show(): void {
    if (this.isOpen) return;
    this.dialog.classList.remove('rolling', 'paused');
    this.pause.textContent = 'Pause credits';
    this.dialog.removeAttribute('aria-label');
    this.dialog.setAttribute('aria-labelledby', 'farewell-title');
    this.dialog.setAttribute('aria-describedby', 'farewell-copy');
    this.dialog.querySelector('.farewell-status')!.textContent = '';
    this.dialog.showModal();
    this.dialog.querySelector<HTMLButtonElement>('.farewell-actions button')!.focus({ preventScroll: true });
  }

  private beginCredits() {
    this.quiet = document.documentElement.classList.contains('reduced-motion') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.dialog.classList.toggle('quiet-credits', this.quiet);
    this.page = 0;
    if (this.quiet) {
      this.track.setAttribute('aria-live', 'polite');
      this.showPage();
      return;
    }
    this.track.removeAttribute('aria-live');
    for (const card of this.track.children) card.removeAttribute('hidden');
    // Keep the opening and closing titles at eye level. Measure the type
    // again after a phone turns, preserving the playhead and pause state.
    const frame = () => {
      const first = this.track.firstElementChild as HTMLElement;
      const last = this.track.lastElementChild as HTMLElement;
      const middle = this.window.clientHeight * .49;
      const at = (card: HTMLElement) => middle - card.offsetTop - card.offsetHeight / 2;
      const from = `translateY(${at(first)}px)`;
      const to = `translateY(${at(last)}px)`;
      const frames = [{transform: from}, {transform: from, offset: .065},
        {transform: to, offset: .89}, {transform: to}];
      if (this.reel) {
        (this.reel.effect as KeyframeEffect).setKeyframes(frames);
      } else {
        const duration = Math.max(34500, Math.min(53000, (at(first) - at(last)) * 24));
        this.reel = this.track.animate(frames, {duration, fill: 'both'});
        this.reel.onfinish = () => this.close();
      }
    };
    frame();
    this.observer = new ResizeObserver(frame);
    this.observer.observe(this.window);
    this.observer.observe(this.track);
  }

  /** Reduced motion reads one still title at a time. An animation with no
   * visual change gives the same exact pause/resume behavior as the roll. */
  private showPage() {
    for (const [i, card] of Array.from(this.track.children).entries()) {
      card.toggleAttribute('hidden', i !== this.page);
    }
    this.window.scrollTop = 0;
    this.reel = this.track.animate([], {duration: 5100});
    this.reel.onfinish = () => {
      if (++this.page === cards.length) this.close();
      else this.showPage();
    };
  }

  private setPaused(paused: boolean): void {
    this.dialog.classList.toggle('paused', paused);
    this.pause.textContent = paused ? 'Resume credits' : 'Pause credits';
    if (paused) this.reel?.pause();
    else this.reel?.play();
  }

  private stopCredits() {
    this.observer?.disconnect();
    this.observer = undefined;
    if (this.reel) {
      this.reel.onfinish = null;
      this.reel.cancel();
      this.reel = undefined;
    }
  }

  private close(): void {
    if (!this.isOpen) return;
    const exit = this.rolling;
    this.stopCredits();
    this.dialog.close();
    this.dialog.classList.remove('rolling', 'paused', 'quiet-credits');
    if (exit) this.done();
    else this.stay();
  }

  dispose(): void {
    this.stopCredits();
    this.dialog.remove();
  }
}
