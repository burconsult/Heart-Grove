import { createSouvenirCard, downloadSouvenirCard, prepareSouvenirCard, type SouvenirCardData } from './SouvenirCard';
import { storyWindow } from './StoryWindow';
import type { StoryPage } from '../world/GroveStory';
import './groveConversation.css';

export class GroveConversation {
  readonly dialog = document.createElement('dialog');
  private readonly occasion = document.createElement('p');
  private readonly speaker = document.createElement('h2');
  private readonly words = document.createElement('p');
  private readonly accept = document.createElement('button');
  private readonly keepsake = document.createElement('button');
  private readonly print = document.createElement('div');
  private readonly feedback = document.createElement('p');
  private readonly illustration = document.createElement('div');
  private readonly progress = document.createElement('div');
  private readonly replay = document.createElement('button');
  private readonly skip = document.createElement('button');
  private card?: SouvenirCardData;

  constructor(parent: HTMLElement, onAccept: () => void, onDismiss: () => void,
    onReplay: () => void, onSkip: () => void) {
    this.dialog.className = 'grove-conversation';
    this.dialog.setAttribute('aria-labelledby', 'grove-speaker');
    this.dialog.setAttribute('aria-describedby', 'grove-words');
    this.occasion.className = 'grove-occasion';
    this.speaker.id = 'grove-speaker';
    this.words.id = 'grove-words';
    this.words.setAttribute('aria-live', 'polite');
    this.words.setAttribute('aria-atomic', 'true');
    this.illustration.className = 'story-window';
    this.progress.className = 'story-progress';
    this.progress.setAttribute('role', 'img');
    this.replay.type = this.skip.type = 'button';
    this.replay.className = 'story-replay';
    this.replay.title = 'Hear this part again';
    this.replay.setAttribute('aria-label', this.replay.title);
    this.replay.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 8V3M4 8H9M4 8Q7 2 14 4A8.5 8.5 0 1 1 4 16"/><path fill="currentColor" d="M10 9L15 12L10 15Z"/></svg>';
    this.replay.addEventListener('click', onReplay);
    this.skip.className = 'story-skip';
    this.skip.textContent = 'Skip';
    this.skip.setAttribute('aria-label', 'Skip to the last part');
    this.skip.addEventListener('click', onSkip);
    this.print.className = 'grove-print';
    this.feedback.className = 'grove-download-status';
    this.feedback.setAttribute('role', 'status');
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'grove-dismiss';
    dismiss.textContent = '×';
    dismiss.setAttribute('aria-label', 'Close conversation');
    dismiss.addEventListener('click', onDismiss);
    this.accept.type = this.keepsake.type = 'button';
    this.accept.className = 'grove-answer';
    this.accept.setAttribute('aria-keyshortcuts', 'E');
    this.keepsake.className = 'grove-keepsake';
    this.accept.addEventListener('click', onAccept);
    this.keepsake.addEventListener('click', () => {
      if (!this.card) return;
      this.feedback.textContent = downloadSouvenirCard(this.card)
        ? 'Keepsake download started.'
        : 'The image could not be saved. Try again.';
    });
    this.dialog.addEventListener('cancel', event => { event.preventDefault(); onDismiss(); });
    const actions = document.createElement('div');
    actions.className = 'grove-answers';
    actions.append(this.accept, this.keepsake, this.progress, this.skip);
    const heading = document.createElement('div');
    heading.className = 'story-heading';
    heading.append(this.speaker, this.replay);
    this.dialog.append(dismiss, this.illustration, this.occasion, heading, this.words, this.print, actions, this.feedback);
    parent.append(this.dialog);
  }

  get isOpen(): boolean { return this.dialog.open; }

  get frame() { return this.dialog.getBoundingClientRect(); }

  show(occasion: string, speaker: string, line: string, page: Pick<StoryPage, 'line'> & { answer: string }, index: number, count: number,
    accent: string, muted: boolean, card?: SouvenirCardData): void {
    this.replay.hidden = muted;
    this.dialog.dataset.beat = page.line;
    this.illustration.hidden = !!card;
    this.illustration.innerHTML = storyWindow(page.line, accent);
    this.skip.hidden = index === count - 1;
    this.progress.hidden = count < 2;
    this.progress.setAttribute('aria-label', `Part ${index + 1} of ${count}`);
    this.progress.innerHTML = Array.from({ length: count }, (_, j) => j === index ? '<b></b>' : '<i></i>').join('');
    this.occasion.textContent = occasion;
    this.speaker.textContent = speaker;
    this.words.textContent = line;
    this.accept.textContent = page.answer;
    this.card = card;
    this.print.hidden = this.keepsake.hidden = !card;
    this.keepsake.textContent = 'Save a keepsake';
    this.feedback.textContent = '';
    this.dialog.classList.toggle('with-keepsake', !!card);
    if (!this.isOpen) this.dialog.showModal();
    this.dialog.scrollTop = 0;
    this.accept.focus({ preventScroll: true });
    if (this.dialog.closest('[data-gamepad]')) this.accept.scrollIntoView({ block: 'nearest' });
    if (card) {
      void prepareSouvenirCard().then(() => {
        if (!this.dialog.open || this.card !== card) return;
        const canvas = createSouvenirCard(card);
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `Festival keepsake for ${card.playerName}, ${card.achievement}`);
        this.print.replaceChildren(canvas);
      }).catch(() => {
        if (this.card === card) this.print.hidden = true;
      });
    }
  }

  setMuted(muted: boolean) {
    if (muted && document.activeElement === this.replay) this.accept.focus({ preventScroll: true });
    this.replay.hidden = muted;
  }

  hide(): void {
    this.dialog.close();
    this.card = undefined;
    this.illustration.replaceChildren();
    this.print.replaceChildren();
  }

  dispose(): void { this.hide(); this.dialog.remove(); }
}
