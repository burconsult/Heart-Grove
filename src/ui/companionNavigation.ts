import { initializeVercelAnalytics } from '../core/Analytics';

initializeVercelAnalytics();

// The game opens its credits in a separate tab and keeps the current garden running.
if (new URLSearchParams(location.search).get('from') === 'game') {
  for (const label of document.querySelectorAll('[data-game-label]')) {
    label.textContent = 'Return to game';
  }
  for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-game-link]')) {
    link.addEventListener('click', event => {
      if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        window.close();
        // A browser can refuse to close a tab after several page visits. Never
        // silently open a second copy of the game over the companion page.
        if (!window.closed) {
          const fallback = document.createElement('dialog');
          fallback.className = 'return-help';
          fallback.setAttribute('aria-labelledby', 'return-title');
          fallback.innerHTML = `
            <h2 id="return-title">Return to game</h2>
            <p>Switch back to your Heart Grove tab. If you’ve closed it, you can play here instead.</p>
            <form method="dialog"><button>Keep reading</button><a href="/">Play in this tab</a></form>`;
          document.body.append(fallback);
          fallback.addEventListener('close', () => {
            fallback.remove();
            // A pointer click in WebKit may leave focus on the page itself.
            link.focus({ preventScroll: true });
          });
          fallback.showModal();
        }
      }
    });
  }
}
