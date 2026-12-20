/** Keep the HUD and native dialogs in the same fullscreen surface as the world.
 * Neither saved settings nor a route change should initiate fullscreen. */
export class FullscreenControl {
  readonly element = document.createElement('div');
  private readonly button = document.createElement('button');
  private readonly label = document.createElement('span');
  private readonly message = document.createElement('span');

  constructor() {
    this.element.className = 'fullscreen-control';
    if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) {
      this.element.hidden = true;
      return;
    }
    this.button.type = 'button';
    this.button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"
      fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/>
      <path d="M9 3V9H3M21 9H15V3M15 21V15H21M3 15H9V21"/></svg>`;
    this.message.setAttribute('role', 'status');
    this.button.append(this.label);
    this.element.append(this.button, this.message);
    this.button.addEventListener('click', this.toggle);
    document.addEventListener('fullscreenchange', this.sync);
    this.sync();
  }

  dispose() {
    document.removeEventListener('fullscreenchange', this.sync);
    this.element.remove();
  }

  private readonly sync = () => {
    const full = Boolean(document.fullscreenElement);
    const action = full ? 'Exit fullscreen' : 'Fullscreen';
    this.button.classList.toggle('is-fullscreen', full);
    this.button.title = action;
    this.button.setAttribute('aria-label', action);
    this.label.textContent = action;
    this.message.textContent = '';
    // WebKit can stack the newly fullscreen document above a dialog that
    // was already open. Re-present it in the same frame to keep it usable.
    const dialog = this.button.closest('dialog');
    if (full && dialog?.open) {
      const top = dialog.scrollTop;
      dialog.close();
      dialog.showModal();
      dialog.scrollTop = top;
      this.button.focus({ preventScroll: true });
    }
  };

  private readonly toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      this.message.textContent = 'Fullscreen is unavailable in this window.';
    }
  };
}
