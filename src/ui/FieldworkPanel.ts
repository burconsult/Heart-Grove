import type { Fieldwork } from '../content/fieldwork';
import { ChannelBoard, DIRECTIONS, EchoPhrase } from '../world/Fieldwork';
import { prefersTouchControls } from '../utils/device';
import { noteFlower, portSign, waterway } from './FieldworkArt';
import { blossom, keycap, showWalking, walkButton } from './GardenMarks';
import './fieldwork.css';

type DeskActivity = Exclude<Fieldwork, { kind: 'trail' }>;

export class FieldworkPanel {
  readonly dialog = document.createElement('dialog');
  private readonly title = document.createElement('h2');
  private readonly instruction = document.createElement('p');
  private readonly nameplate = document.createElement('div');
  private readonly playArea = document.createElement('div');
  private readonly status = document.createElement('div');
  private readonly tracker = document.createElement('aside');
  private readonly walk = walkButton(prefersTouchControls());
  private readonly trackerTitle = document.createElement('strong');
  private readonly trackerCopy = document.createElement('p');
  private readonly bearing = document.createElement('span');
  private readonly distance = document.createElement('span');
  private readonly trackerProgress = document.createElement('span');
  private readonly timers: number[] = [];
  private shortcuts: HTMLButtonElement[] = [];
  private finished = false;
  private readonly boards = new Map<DeskActivity, ChannelBoard>();
  private readonly songs = new Map<DeskActivity, EchoPhrase>();

  constructor(parent: HTMLElement, private readonly onLeave: () => void, private readonly onWin: () => void, private readonly playNote: (note: number) => void, onWalk: () => void) {
    this.dialog.className = 'fieldwork-desk';
    this.title.id = 'fieldwork-title';
    this.title.tabIndex = -1;
    this.instruction.id = 'fieldwork-instruction';
    this.dialog.setAttribute('aria-labelledby', this.title.id);
    this.dialog.setAttribute('aria-describedby', this.instruction.id);
    this.nameplate.className = 'fieldwork-label';
    this.playArea.className = 'fieldwork-play';
    this.status.className = 'fieldwork-status';
    this.status.setAttribute('role', 'status');
    const close = this.leaveButton();
    this.dialog.append(this.nameplate, this.title, this.instruction, this.playArea, this.status, close);
    this.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      if (!this.finished) this.onLeave();
    });
    this.dialog.addEventListener('keydown', (event) => {
      const index = Number(event.key) - 1;
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || !this.shortcuts[index]) return;
      event.preventDefault();
      this.shortcuts[index].click();
    });

    this.tracker.className = 'fieldwork-tracker';
    this.tracker.hidden = true;
    this.tracker.setAttribute('aria-label', 'Trail objective');
    this.trackerProgress.className = 'fieldwork-label';
    this.trackerProgress.setAttribute('role', 'status');
    const direction = document.createElement('div');
    direction.className = 'fieldwork-bearing';
    this.bearing.textContent = '↑';
    this.bearing.setAttribute('aria-hidden', 'true');
    direction.append(this.bearing, this.distance);
    this.walk.addEventListener('click', onWalk);
    direction.prepend(this.walk);
    this.tracker.append(this.trackerProgress, this.trackerTitle, this.trackerCopy, direction, this.leaveButton());
    parent.append(this.dialog, this.tracker);
  }

  get isModal(): boolean { return this.dialog.open; }

  setWalking(moving: boolean): void { showWalking(this.walk, moving); }

  openDesk(activity: DeskActivity, title: string, region: string, accent: string): void {
    this.finished = false;
    this.dialog.classList.remove('is-complete');
    this.dialog.dataset.kind = activity.kind;
    this.dialog.style.setProperty('--field-accent', accent);
    this.nameplate.textContent = region;
    this.title.textContent = title;
    this.instruction.textContent = activity.instruction;
    this.playArea.replaceChildren();
    this.status.textContent = '';
    this.shortcuts = [];
    if (activity.kind === 'channels') this.buildBoard(activity);
    else this.buildEcho(activity);
    this.dialog.showModal();
    this.dialog.scrollTop = 0;
    // Start a controller on a playable tile. For other inputs the title
    // keeps an initial focus ring from looking like a puzzle hint.
    const first = this.dialog.closest('[data-gamepad]') && this.shortcuts.find(button => !button.disabled);
    (first || this.title).focus({ preventScroll: true });
  }

  openTrail(title: string, copy: string, accent: string): void {
    this.tracker.style.setProperty('--field-accent', accent);
    this.trackerTitle.textContent = title;
    this.trackerCopy.textContent = copy;
    this.tracker.hidden = false;
  }

  updateTrail(label: string, step: number, total: number, meters: number, angle: number): void {
    const progress = `${label} · ${step + 1} / ${total}`;
    if (this.trackerProgress.textContent !== progress) this.trackerProgress.textContent = progress;
    const range = `${meters} m`;
    if (this.distance.textContent !== range) this.distance.textContent = range;
    this.bearing.style.transform = `rotate(${angle}rad)`;
  }

  close(): void {
    this.clearTimers();
    this.dialog.close();
    this.tracker.hidden = true;
    this.shortcuts = [];
    this.finished = false;
  }

  resetJourney(): void {
    this.boards.clear();
    this.songs.clear();
  }

  dispose(): void {
    this.close();
    this.dialog.remove();
    this.tracker.remove();
  }

  private leaveButton(): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'fieldwork-leave';
    button.textContent = 'Back to garden';
    button.append(keycap('B'));
    button.addEventListener('click', () => { if (!this.finished) this.onLeave(); });
    return button;
  }

  private buildBoard(recipe: Extract<Fieldwork, { kind: 'channels' }>): void {
    const board = this.boards.get(recipe) ?? new ChannelBoard(recipe);
    this.boards.set(recipe, board);
    const layout = document.createElement('div');
    layout.className = 'fieldwork-channels';
    const makePort = (name: string, cell: number, side: 'inlet' | 'outlet') => {
      const port = document.createElement('div');
      port.className = `fieldwork-port ${side}`;
      port.style.gridRow = String(Math.floor(cell / 3) + 1);
      port.innerHTML = portSign(name);
      port.append(name);
      layout.append(port);
    };
    makePort(recipe.source, board.inlet, 'inlet');
    makePort(recipe.destination, board.outlet, 'outlet');

    const help = document.createElement('button');
    help.type = 'button';
    help.className = 'fieldwork-help';
    let helping = false;
    const sync = () => {
      const { lit, reversed, complete } = board.trace();
      const turn = helping ? board.hint() : undefined;
      this.shortcuts.forEach((button, cell) => {
        const arms = board.tiles[cell];
        if (!arms) return;
        button.classList.toggle('is-lit', lit.has(cell));
        button.classList.toggle('is-reversed', reversed.has(cell));
        button.classList.toggle('is-hint', turn === cell);
        button.setAttribute('aria-label', `Turn tile ${cell + 1}, ${arms.map((arm) => DIRECTIONS[arm]).join(' and ')}${lit.has(cell) ? ', connected' : ''}${turn === cell ? ', turn this one next' : ''}`);
      });
      help.setAttribute('aria-pressed', String(helping));
      help.textContent = helping ? 'Hide hints' : 'Show hints';
      if (complete) {
        this.boards.delete(recipe);
        this.finish('Path connected!');
      } else if (turn !== undefined) {
        this.status.textContent = `Turn tile ${turn + 1} in the gold ring.`;
      } else {
        this.status.textContent = `${lit.size} of ${recipe.path.length} tiles connected`;
      }
    };
    help.addEventListener('click', () => {
      if (this.finished) return;
      helping = !helping;
      sync();
    });
    board.tiles.forEach((arms, cell) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'fieldwork-tile';
      tile.style.gridColumn = String(cell % 3 + 2);
      tile.style.gridRow = String(Math.floor(cell / 3) + 1);
      tile.disabled = !arms;
      this.shortcuts[cell] = tile;
      if (arms) {
        tile.setAttribute('aria-keyshortcuts', String(cell + 1));
        tile.innerHTML = waterway(arms);
        const channel = tile.querySelector('svg')!;
        const number = document.createElement('small');
        number.textContent = String(cell + 1);
        tile.append(number);
        let turns = 0;
        tile.addEventListener('click', () => {
          if (this.finished) return;
          board.rotate(cell);
          channel.style.transform = `rotate(${++turns * 90}deg)`;
          this.playNote(Math.min(2, Math.floor(board.trace().lit.size * 3 / recipe.path.length)));
          sync();
        });
      } else {
        tile.classList.add('is-stone');
        tile.setAttribute('aria-label', 'Garden flowers');
        tile.innerHTML = blossom;
      }
      layout.append(tile);
    });
    this.playArea.append(layout, this.controlsHint(
      prefersTouchControls() ? 'Tap a tile to turn it.' : 'Click a tile or press its number to turn it.',
      'Choose a tile with the D-pad. Press A (×) to turn it.',
    ), help);
    sync();
  }

  private buildEcho(recipe: Extract<Fieldwork, { kind: 'echo' }>): void {
    const echo = this.songs.get(recipe) ?? new EchoPhrase(recipe.phrase);
    this.songs.set(recipe, echo);
    const notes = document.createElement('div');
    notes.className = 'fieldwork-notes';
    const sequence = document.createElement('ol');
    sequence.className = 'fieldwork-phrase';
    sequence.setAttribute('aria-label', 'Notes to play');
    const marks = recipe.phrase.map((pitch, index) => {
      const mark = document.createElement('li');
      mark.dataset.pitch = String(pitch);
      mark.innerHTML = noteFlower(pitch);
      mark.setAttribute('aria-label', recipe.notes[pitch]);
      mark.classList.toggle('is-lit', index < echo.matched);
      sequence.append(mark);
      return mark;
    });
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.className = 'fieldwork-replay';
    replay.textContent = 'Replay the call';
    const hint = this.controlsHint(
      prefersTouchControls() ? 'Tap the flowers in the order above.' : 'Match the flowers. Click or use keys 1–3.',
      'Choose a flower with the D-pad. Press A (×) to play it.',
    );
    const clearCall = () => {
      this.clearTimers();
      for (const element of [...this.shortcuts, ...marks]) element.classList.remove('is-sounding', 'is-hint');
    };
    const turn = () => {
      marks[echo.matched]?.classList.add('is-hint');
      this.status.textContent = echo.matched === 0 ? 'Your turn!' : `${echo.matched} of ${marks.length} notes sung`;
    };
    const playback = () => {
      if (this.finished) return;
      clearCall();
      this.status.textContent = 'Here comes the song…';
      recipe.phrase.forEach((note, index) => {
        this.later(() => {
          this.playNote(note);
          this.shortcuts[note].classList.add('is-sounding');
          marks[index].classList.add('is-sounding');
          this.status.textContent = `${index + 1} · ${recipe.notes[note]}`;
        }, 280 + index * 650);
        this.later(() => {
          this.shortcuts[note].classList.remove('is-sounding');
          marks[index].classList.remove('is-sounding');
        }, 740 + index * 650);
      });
      this.later(turn, 240 + recipe.phrase.length * 650);
    };
    recipe.notes.forEach((label, note) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'fieldwork-note';
      button.dataset.pitch = String(note);
      button.innerHTML = noteFlower(note);
      button.append(label);
      if (!prefersTouchControls()) button.append(keycap(String(note + 1), false));
      button.setAttribute('aria-keyshortcuts', String(note + 1));
      button.setAttribute('aria-label', `${label}, ${note + 1}`);
      button.addEventListener('click', () => {
        if (this.finished) return;
        // A player who has recognised the song can join in at any time.
        clearCall();
        this.playNote(note);
        const result = echo.answer(note);
        if (result === 'again') {
          const next = recipe.phrase[echo.matched];
          this.shortcuts[next].classList.add('is-hint');
          marks[echo.matched].classList.add('is-hint');
          this.status.textContent = `Try the ${recipe.notes[next].toLowerCase()} flower (${next + 1}).`;
          return;
        }
        button.classList.add('is-sounding');
        this.later(() => button.classList.remove('is-sounding'), 350);
        marks[echo.matched - 1].classList.add('is-lit');
        if (result === 'complete') {
          this.songs.delete(recipe);
          this.finish('Song matched!');
        } else turn();
      });
      this.shortcuts.push(button);
      notes.append(button);
    });
    replay.addEventListener('click', playback);
    this.playArea.append(sequence, notes, hint, replay);
    playback();
  }

  private controlsHint(text: string, controllerText: string): HTMLElement {
    const hint = document.createElement('p');
    hint.className = 'fieldwork-hint';
    const standard = document.createElement('span');
    standard.className = 'without-gamepad';
    standard.textContent = text;
    const controller = document.createElement('span');
    controller.className = 'gamepad-only';
    controller.textContent = controllerText;
    hint.append(standard, controller);
    return hint;
  }

  private finish(message: string): void {
    this.finished = true;
    this.dialog.classList.add('is-complete');
    this.status.textContent = message;
    this.later(this.onWin, 800);
  }

  private later(fn: () => void, delay: number): void {
    this.timers.push(window.setTimeout(fn, delay));
  }

  private clearTimers(): void {
    this.timers.forEach((timer) => window.clearTimeout(timer));
    this.timers.length = 0;
  }
}
