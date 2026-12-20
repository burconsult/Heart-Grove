export class DialoguePanel {
  private readonly panel = document.createElement('section');
  private readonly speaker = document.createElement('div');
  private readonly subtitle = document.createElement('div');
  readonly portrait = document.createElement('canvas');
  private readonly line = document.createElement('div');
  private hideTimer = 0;
  private activeSpeakerId: string | null = null;

  constructor(parent: HTMLElement, private readonly holdingVoice = () => false) {
    this.panel.className = 'hud-card dialogue-panel is-hidden';
    this.panel.setAttribute('role', 'status');
    this.panel.setAttribute('aria-live', 'polite');
    this.panel.setAttribute('aria-atomic', 'true');
    this.speaker.className = 'dialogue-speaker';
    this.subtitle.className = 'dialogue-subtitle';
    this.line.className = 'dialogue-line';
    this.portrait.className = 'guide-portrait';
    this.portrait.width = this.portrait.height = 160;
    this.portrait.setAttribute('aria-hidden', 'true');
    const copy = document.createElement('div');
    copy.append(this.speaker, this.subtitle, this.line);
    this.panel.append(copy);
    parent.appendChild(this.panel);
  }

  show(
    speaker: string,
    line: string,
    options?: { speakerId?: string; accent?: string; subtitle?: string; fieldCaption?: boolean; hold?: boolean },
  ): void {
    this.activeSpeakerId = options?.speakerId ?? null;
    this.portrait.remove();
    this.panel.style.setProperty('--dialogue-accent', options?.accent ?? '#f3d08b');
    this.speaker.textContent = speaker;
    this.subtitle.textContent = options?.subtitle ?? '';
    this.line.textContent = line;
    this.panel.classList.toggle('field-caption', !!options?.fieldCaption);
    this.panel.classList.remove('is-hidden');
    window.clearTimeout(this.hideTimer);
    if (options?.hold) return;
    const holdTime = Math.min(Math.max(4600, 2750 + line.length * 49), 9200);
    const finish = () => {
      if (this.holdingVoice()) this.hideTimer = window.setTimeout(finish, 250);
      else this.clear();
    };
    this.hideTimer = window.setTimeout(finish, holdTime);
  }

  get frame() {
    const { top } = this.panel.getBoundingClientRect();
    return { left: 0, top: top ? top + 16 : window.innerHeight * .87, width: window.innerWidth };
  }

  getActiveSpeakerId(): string | null {
    return this.activeSpeakerId;
  }

  showPortrait(): void {
    if (!this.portrait.parentNode) this.panel.prepend(this.portrait);
  }

  getFocusSpeakerId(): string | null {
    return this.panel.classList.contains('field-caption') ? null : this.activeSpeakerId;
  }

  clear(): void {
    window.clearTimeout(this.hideTimer);
    this.activeSpeakerId = null;
    this.portrait.remove();
    this.panel.classList.add('is-hidden');
  }

  dispose(): void {
    window.clearTimeout(this.hideTimer);
    this.panel.remove();
  }
}
