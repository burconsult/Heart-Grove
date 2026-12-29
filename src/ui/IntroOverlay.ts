import type { PlayerProfile } from '../core/ProfileStore';
import type { GroveChapter } from '../world/GroveStory';
import { prefersTouchControls } from '../utils/device';
import type { PortraitView } from '../render/GardenerPortrait';
import { blossom } from './GardenMarks';
import { meadowAir, mothCrest } from './TitleOrnaments';
import { FullscreenControl } from './FullscreenControl';
import './titleScreen.css';

interface IntroNarrationControls {
  preloadNarration(): void;
  playNarration(onEnded: () => void): Promise<boolean>;
  stopNarration(): void;
  isMuted(): boolean;
}

interface SavedJourney {
  chapter: GroveChapter;
  completedTasks: number;
}

function describeJourney(saved?: SavedJourney): string {
  if (!saved) return 'Follow a little moth, help the animals and bring four gardens into bloom. Take all the time you like.';
  switch (saved.chapter) {
    case 'trail': return 'Your little moth is waiting. Follow the flower path and light your first lantern.';
    case 'lantern': return 'Your lantern is lit. Follow its little lights to Juniper at the Heart Tree.';
    case 'homecoming': return 'All four gardens are in bloom. Juniper has saved you the first dance at the Night Bloom Festival.';
    case 'sendoff': return 'The festival lanterns are shining. Sable has a parting wish for you at the Heart Tree.';
    case 'farewell': return 'All four gardens are in bloom. Come back for the music, the keepers, and the paths you brought to life.';
    case 'gardens': return saved.completedTasks
      ? 'Welcome back, gardener. The keepers have been looking after the flowers for you.'
      : 'Juniper has opened the four gates. The keepers are waiting for you beyond them.';
  }
}

const GLOW_COLORS = [
  ['Sun honey', '#f5d48b'],
  ['Tide mint', '#8de3d0'],
  ['Petal pink', '#ff9bb7'],
  ['Sky blue', '#9dc7ff'],
  ['Fern green', '#b4ef8f'],
  ['Lilac', '#d0aff4'],
] as const;

export class IntroOverlay {
  private readonly fullscreen = new FullscreenControl();
  private readonly screen = document.createElement('dialog');
  private readonly cover = document.createElement('div');
  private readonly voice: HTMLButtonElement;
  private readonly status: HTMLElement;
  private readonly soundCue = document.createElement('span');
  private readonly profileDialog: HTMLDialogElement;
  private readonly preview = document.createElement('canvas');
  private readonly turn: HTMLButtonElement;
  private readonly restartDialog = document.createElement('dialog');
  private restartTrigger?: HTMLButtonElement;
  private readonly startButton: HTMLButtonElement;
  private readonly gardenerButton: HTMLButtonElement;
  private readonly nameInput: HTMLInputElement;
  private readonly colorInput: HTMLInputElement;
  private readonly swatches: HTMLButtonElement[] = [];
  private readonly mutedVoiceHint = prefersTouchControls()
    ? 'Sound is muted. Open the field guide during play to turn it on.'
    : 'Sound is muted. Press M or turn it on in the field guide.';
  private voiceRequest = 0;
  private playing = false;

  constructor(
    parent: HTMLElement,
    private profile: PlayerProfile,
    private readonly narration: IntroNarrationControls,
    onStart: (profile: PlayerProfile) => void,
    onNewGame: (profile: PlayerProfile) => void,
    saved?: SavedJourney,
  ) {
    this.screen.className = 'start-screen';
    this.screen.setAttribute('aria-labelledby', 'start-title');
    this.screen.innerHTML = `
      <div class="start-landscape" aria-hidden="true">${meadowAir}</div>
      <div class="start-layout">
        <header class="start-header">
          <div class="start-place"><span class="start-emblem" aria-hidden="true">${blossom}</span>
            <span>The Living Valley</span>
          </div>
          <div class="start-tools">
            <div class="start-audio">
              <button type="button" class="start-voice" aria-describedby="voice-status" aria-label="Play Voice Note">
                <span class="start-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>Voice note</span>
              </button>
              <span class="start-voice-status" id="voice-status" role="status"></span>
            </div>
          </div>
        </header>
        <main class="start-story">
          ${mothCrest}
          <h1 id="start-title">Heart Grove</h1>
          <p>${describeJourney(saved)}</p>
          <div class="start-actions">
            <button type="button" class="start-enter" autofocus>${saved ? 'Continue journey' : 'Begin journey'}
              <svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true">
                <path d="M2 12H29M21 4L29 12 21 20"/><path fill="currentColor" stroke="none" d="M14 12Q13 4 4 3Q5 12 14 12M17 12Q8 12 6 22Q15 21 17 12"/></svg>
            </button>
            <button type="button" class="start-gardener" aria-haspopup="dialog"><span class="start-glow" aria-hidden="true">${blossom}</span>Your gardener</button>
            <button type="button" class="start-new" aria-haspopup="dialog" ${saved ? '' : 'hidden'}>Start new game</button>
          </div>
        </main>
        <footer class="start-footer"><div class="start-controls" aria-label="Game controls"></div>
          <a class="start-about" href="/credits.html?from=game" target="_blank" rel="noopener noreferrer" aria-label="About &amp; credits (opens in a new tab)">About &amp; credits</a>
        </footer>
      </div>
      <dialog class="start-profile" aria-labelledby="gardener-heading">
        <form method="dialog">
          <button type="button" class="start-preview" aria-label="Turn gardener around" aria-pressed="false">
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
              <path d="M7 6C-9 11 10 20 20 13C25 10 20 6 12 6M16 2L12 6L16 10M5 20C9 22 15 22 19 20"/></svg>Turn around</span>
          </button>
          <div class="start-dyes">
          <h2 id="gardener-heading">Your gardener</h2>
          <label>Gardener name<input type="text" maxlength="24" autocomplete="off" placeholder="Gardener"></label>
          <fieldset><legend>Glow color</legend><div class="start-swatches"></div>
            <label class="start-custom">Custom color<input type="color"></label>
          </fieldset>
          <div class="start-profile-actions"><button type="button" class="start-cancel">Cancel</button><button class="start-enter" type="submit">Save gardener</button></div>
          </div>
        </form>
      </dialog>`;
    this.screen.querySelector('.start-tools')!.append(this.fullscreen.element);
    this.startButton = this.screen.querySelector('.start-enter')!;
    this.voice = this.screen.querySelector('.start-voice')!;
    this.status = this.screen.querySelector('.start-voice-status')!;
    this.gardenerButton = this.screen.querySelector('.start-gardener')!;
    const startNew = this.screen.querySelector<HTMLButtonElement>('.start-new');
    startNew?.addEventListener('click', () => this.confirmNewGame(startNew));
    this.restartDialog.className = 'start-profile start-restart-confirm';
    this.restartDialog.setAttribute('aria-labelledby', 'restart-heading');
    this.restartDialog.setAttribute('aria-describedby', 'restart-explanation');
    this.restartDialog.innerHTML = `
      <h2 id="restart-heading">Start a new game?</h2>
      <p id="restart-explanation">Start again on the lantern path. This replaces your saved story, restorations, and discoveries. You keep your gardener and settings.</p>
      <div class="start-profile-actions">
        <button type="button" class="start-cancel" autofocus>Cancel</button>
        <button type="button" class="start-enter" autofocus>Start new game</button>
      </div>`;
    const cancelRestart = () => {
      this.restartDialog.close();
      this.restartTrigger?.focus({ preventScroll: true });
      this.restartTrigger = undefined;
    };
    this.restartDialog.querySelector('.start-cancel')!.addEventListener('click', cancelRestart);
    this.restartDialog.addEventListener('cancel', event => {
      event.preventDefault();
      cancelRestart();
    });
    this.restartDialog.querySelector('.start-enter')!.addEventListener('click', () => {
      this.enterGarden();
      onNewGame(this.profile);
    });
    this.profileDialog = this.screen.querySelector('.start-profile')!;
    this.turn = this.profileDialog.querySelector('.start-preview')!;
    this.preview.width = 450;
    this.preview.height = 600;
    this.preview.setAttribute('aria-hidden', 'true');
    this.turn.addEventListener('click', () => {
      this.turn.setAttribute('aria-pressed', String(this.turn.getAttribute('aria-pressed') !== 'true'));
    });
    this.profileDialog.addEventListener('close', () => {
      if (!this.profileDialog.open) this.preview.remove();
    });
    this.nameInput = this.profileDialog.querySelector('input[type=text]')!;
    this.colorInput = this.profileDialog.querySelector('input[type=color]')!;
    const controls = this.screen.querySelector('.start-controls')!;
    const pairs = prefersTouchControls()
      ? [['Tap', 'Walk'], ['Drag', 'Look'], ['Use', 'Interact'], ['Pulse', 'Find a path']]
      : [['WASD', 'Move'], ['Click', 'Mouse look'], ['F', 'Walk there'], ['E', 'Interact'], ['Q', 'Life Pulse'], ['Esc', 'Free mouse']];
    const addControls = (mode: string, hints: string[][]) => {
      for (const [key, action] of hints) {
        const pair = document.createElement('span');
        pair.className = mode;
        const keycap = document.createElement('kbd');
        keycap.textContent = key;
        pair.append(keycap, action);
        controls.append(pair);
      }
    };
    addControls('without-gamepad', pairs);
    addControls('gamepad-only', [['D-pad', 'Navigate'], ['A / ×', 'Select'], ['B / ○', 'Back'], ['Menu', 'Guide']]);
    this.soundCue.className = 'gamepad-only start-sound-cue';
    this.soundCue.textContent = 'Click or press a key for sound.';
    controls.append(this.soundCue);
    // A controller can navigate before the browser allows audio playback.
    const checkActivation = () => {
      if (navigator.userActivation?.hasBeenActive) this.soundCue.hidden = true;
    };
    this.screen.addEventListener('pointerup', checkActivation);
    this.screen.addEventListener('keydown', checkActivation);
    const row = this.profileDialog.querySelector('.start-swatches')!;
    for (const [name, color] of GLOW_COLORS) {
      const swatch = document.createElement('button');
      swatch.type = 'button';
      swatch.style.setProperty('--swatch', color);
      swatch.setAttribute('aria-label', name);
      swatch.title = name;
      swatch.addEventListener('click', () => {
        this.colorInput.value = color;
        this.syncColors();
      });
      row.append(swatch);
      this.swatches.push(swatch);
    }
    this.colorInput.addEventListener('input', () => this.syncColors());
    this.gardenerButton.addEventListener('click', () => {
      this.nameInput.value = this.profile.username;
      this.colorInput.value = this.profile.color;
      this.turn.setAttribute('aria-pressed', 'false');
      this.turn.prepend(this.preview);
      this.syncColors();
      this.profileDialog.showModal();
      if (!prefersTouchControls() && !this.screen.closest('[data-gamepad]')) {
        this.nameInput.focus();
        this.nameInput.select();
      }
    });
    this.profileDialog.querySelector('.start-cancel')!.addEventListener('click', () => this.profileDialog.close());
    this.profileDialog.querySelector('form')!.addEventListener('submit', () => {
      this.preview.remove();
      this.profile = { username: this.nameInput.value.trim() || 'Gardener', color: this.colorInput.value };
      this.updateProfileLabel();
    });
    this.updateProfileLabel();
    this.voice.addEventListener('click', () => {
      if (this.playing) this.stopVoice('Opening voice note stopped.');
      else void this.playVoice();
    });
    this.screen.addEventListener('cancel', (event) => {
      if (event.target === this.screen) event.preventDefault();
    });
    this.startButton.addEventListener('click', () => {
      this.enterGarden();
      onStart(this.profile);
    });
    parent.append(this.screen, this.restartDialog);
  }

  get isOpen(): boolean {
    return this.screen.open || this.restartDialog.open;
  }

  get portrait(): PortraitView | undefined {
    if (this.profileDialog.open) return {
      canvas: this.preview,
      color: this.colorInput.value,
      back: this.turn.getAttribute('aria-pressed') === 'true',
    };
  }

  show(saved?: SavedJourney): void {
    if (saved) {
      this.screen.querySelector('.start-story > p')!.textContent = describeJourney(saved);
      this.startButton.firstChild!.textContent = 'Continue journey';
      this.screen.querySelector<HTMLButtonElement>('.start-new')!.hidden = false;
    }
    this.screen.showModal();
    this.startButton.focus();
    this.narration.preloadNarration();
    this.syncMuteState();
  }

  private enterGarden(): void {
    // Keep the existing landscape on screen while WebGL compiles its first
    // frame. Give the compositor a paint before lifting the cover. No timer
    // delays focus, audio, the opening shot or mouse capture.
    this.cover.className = 'start-landscape start-departure';
    this.cover.setAttribute('aria-hidden', 'true');
    this.screen.after(this.cover);
    this.hide();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!this.cover.isConnected) return;
      if (document.documentElement.classList.contains('reduced-motion') || !this.cover.animate) {
        this.cover.remove();
        return;
      }
      const fade = this.cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 210, easing: 'ease-out', fill: 'forwards' });
      fade.onfinish = () => { this.cover.remove(); fade.cancel(); };
    }));
  }

  private hide(): void {
    if (this.restartDialog.open) this.restartDialog.close();
    this.stopVoice();
    if (this.profileDialog.open) this.profileDialog.close();
    if (this.screen.open) this.screen.close();
  }

  confirmNewGame(trigger: HTMLButtonElement): void {
    if (this.restartDialog.open) return;
    if (this.playing) this.stopVoice('Opening voice note stopped.');
    this.restartTrigger = trigger;
    this.restartDialog.showModal();
  }

  syncMuteState(): void {
    if (!this.isOpen) return;
    this.soundCue.hidden = this.narration.isMuted() || navigator.userActivation?.hasBeenActive !== false;
    if (this.narration.isMuted()) {
      this.stopVoice(this.mutedVoiceHint);
    } else if (!this.playing) {
      this.status.textContent = 'Opening voice note ready.';
    }
  }

  private updateProfileLabel(): void {
    this.gardenerButton.style.setProperty('--glow-color', this.profile.color);
    this.gardenerButton.setAttribute('aria-label', `Your gardener: ${this.profile.username}. Customize gardener`);
    this.gardenerButton.title = `Customize ${this.profile.username}`;
  }

  private syncColors(): void {
    this.turn.style.setProperty('--glow-color', this.colorInput.value);
    for (const [index, swatch] of this.swatches.entries()) {
      swatch.setAttribute('aria-pressed', String(GLOW_COLORS[index][1] === this.colorInput.value));
    }
  }

  private async playVoice(): Promise<void> {
    if (this.narration.isMuted()) {
      this.status.textContent = this.mutedVoiceHint;
      return;
    }
    const request = ++this.voiceRequest;
    this.playing = true;
    this.voice.setAttribute('aria-label', 'Stop Voice Note');
    this.voice.lastElementChild!.textContent = 'Stop voice note';
    this.status.textContent = 'Playing opening voice note.';
    const started = await this.narration.playNarration(() => {
      if (request === this.voiceRequest) this.stopVoice('Opening voice note finished.');
    });
    if (!started && request === this.voiceRequest) this.stopVoice('Voice note unavailable. Try again.');
  }

  private stopVoice(message = ''): void {
    this.voiceRequest++;
    this.narration.stopNarration();
    this.playing = false;
    this.voice.setAttribute('aria-label', 'Play Voice Note');
    this.voice.lastElementChild!.textContent = 'Voice note';
    this.status.textContent = message;
  }

  dispose(): void {
    this.hide();
    this.cover.remove();
    this.fullscreen.dispose();
    this.screen.remove();
    this.restartDialog.remove();
  }
}
