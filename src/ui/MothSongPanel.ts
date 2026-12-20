import { beatSeconds, echoes, type Echo } from '../world/MothSong';
import { inlay, mothMark } from './EchoInlays';
import './mothSong.css';

export class MothSongPanel {
  readonly dialog = document.createElement('dialog');
  private readonly tabs: HTMLButtonElement[];
  private readonly action = document.createElement('button');
  private readonly listen = document.createElement('button');
  private readonly detail = document.createElement('div');
  private readonly summary = document.createElement('p');
  private readonly progress = document.createElement('span');
  private found: Echo[] = [];
  private tracked: Echo | null = null;
  private selected = echoes[0];
  private ready = false;
  private timers: number[] = [];

  constructor(parent: HTMLElement, private readonly onTrack: (target: Echo | null) => void,
    onClose: () => void, private readonly play: (song: Echo[]) => void) {
    this.dialog.className = 'moth-song';
    this.dialog.setAttribute('aria-labelledby', 'song-title');
    const close = document.createElement('button');
    close.className = 'song-close';
    close.setAttribute('aria-label', 'Close songbook');
    close.textContent = '×';
    close.addEventListener('click', onClose);
    this.dialog.addEventListener('cancel', event => {
      event.preventDefault();
      onClose();
    });
    this.dialog.addEventListener('keydown', event => {
      const tab = this.tabs[Number(event.key) - 1];
      if (!event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && tab) {
        tab.focus();
        tab.click();
      }
    });
    const head = document.createElement('header');
    head.innerHTML = `<div class="song-emblem">${mothMark}</div><h2 id="song-title">The Moth’s Song</h2>`;
    head.append(this.summary);
    const windows = document.createElement('div');
    windows.className = 'song-windows';
    this.tabs = echoes.map((echo, index) => {
      const button = document.createElement('button');
      button.style.setProperty('--echo', echo.accent);
      button.dataset.region = echo.regionId;
      button.setAttribute('aria-keyshortcuts', String(index + 1));
      button.innerHTML = `<span class="song-window"><i></i><span>${inlay(echo.symbol)}</span></span>
        <span class="song-name">${echo.name}</span>
        <span class="song-notes" aria-hidden="true">${echo.notes.map(note => `<i style="--pitch:${note}"></i>`).join('')}</span>`;
      button.addEventListener('click', () => {
        this.select(echo);
        if (this.found.includes(echo)) this.perform([echo]);
        else this.stop();
      });
      windows.append(button);
      return button;
    });
    this.detail.className = 'song-detail';
    this.detail.setAttribute('aria-live', 'polite');
    this.action.className = 'song-action';
    this.action.addEventListener('click', () => {
      if (this.found.includes(this.selected)) this.perform([this.selected]);
      else this.onTrack(this.tracked === this.selected ? null : this.selected);
    });
    this.listen.className = 'song-listen';
    this.listen.addEventListener('click', () => {
      if (this.timers.length) this.stop();
      else this.perform(this.found);
    });
    const footer = document.createElement('footer');
    footer.append(this.progress, this.listen);
    this.dialog.append(close, head, windows, this.detail, this.action, footer);
    parent.append(this.dialog);
  }

  get isOpen(): boolean { return this.dialog.open; }

  open(region: string, found: Echo[], tracked: Echo | null, ready: boolean): void {
    this.found = found;
    this.tracked = tracked;
    this.ready = ready;
    this.summary.textContent = found.length === echoes.length
      ? 'The song is whole. Use Life Pulse to grow a ring of moonflowers.'
      : 'Find five keepsakes to bring back the melody and grow moonflowers with Life Pulse.';
    this.progress.textContent = `${found.length} of ${echoes.length} verses found`;
    this.listen.disabled = !found.length;
    this.listen.textContent = 'Play song';
    this.tabs.forEach((button, i) => {
      const echo = echoes[i];
      const collected = found.includes(echo);
      button.classList.toggle('found', collected);
      button.classList.toggle('tracked', tracked === echo);
      button.setAttribute('aria-label', `${echo.name}, ${echo.region}, ${collected ? 'found' : tracked === echo ? 'tracking' : 'missing'}`);
    });
    this.select(tracked ?? echoes.find(echo => echo.regionId === region) ?? echoes[0]);
    this.dialog.showModal();
    this.tabs[echoes.indexOf(this.selected)].focus({ preventScroll: true });
    this.dialog.scrollTop = 0;
  }

  close(): void {
    this.stop();
    this.dialog.close();
  }

  dispose(): void {
    this.close();
    this.dialog.remove();
  }

  private select(echo: Echo): void {
    this.selected = echo;
    const found = this.found.includes(echo);
    this.tabs.forEach((button, index) => button.setAttribute('aria-pressed', String(echo === echoes[index])));
    const title = document.createElement('strong');
    title.textContent = echo.name + ' · ' + echo.region + (found ? ' · Found' : this.tracked === echo ? ' · Tracking' : '');
    const copy = document.createElement('p');
    copy.textContent = found ? echo.discoveryText! : echo.clue;
    this.detail.replaceChildren(title, copy);
    this.action.disabled = !found && !this.ready;
    this.action.textContent = found ? 'Play verse' : !this.ready ? 'Meet Juniper to start tracking'
      : this.tracked === echo ? 'Stop tracking' : 'Track ' + echo.name;
  }

  private stop(): void {
    this.timers.forEach(id => window.clearTimeout(id));
    this.timers = [];
    this.play([]);
    this.listen.textContent = 'Play song';
    this.dialog.querySelectorAll('.sounding').forEach(note => note.classList.remove('sounding'));
  }

  private perform(song: Echo[]): void {
    this.stop();
    this.play(song);
    this.listen.textContent = 'Stop song';
    let beat = 0;
    for (const echo of song) {
      const notes = this.tabs[echoes.indexOf(echo)].querySelectorAll('.song-notes i');
      for (const note of notes) {
        const start = beat++ * beatSeconds * 1000;
        this.timers.push(window.setTimeout(() => note.classList.add('sounding'), start));
        this.timers.push(window.setTimeout(() => note.classList.remove('sounding'), start + beatSeconds * 950));
      }
    }
    this.timers.push(window.setTimeout(() => this.stop(), beat * beatSeconds * 1000 + 800));
  }
}
