function showBootError(root: HTMLElement, error: Error): void {
  const panel = document.createElement('section');
  panel.className = 'boot-screen boot-error';
  panel.setAttribute('role', 'alert');
  const heading = document.createElement('h1');
  const detail = document.createElement('p');
  const graphicsUnavailable = /webgl|graphics context/i.test(error.message);
  heading.textContent = graphicsUnavailable ? 'The grove needs 3D graphics' : 'The grove could not open';
  detail.textContent = graphicsUnavailable
    ? 'Enable hardware acceleration or open Heart Grove in a browser with WebGL 2, then try again.'
    : 'Reload to try opening the valley again.';
  const retry = document.createElement('button');
  retry.textContent = 'Try again';
  retry.addEventListener('click', () => window.location.reload());
  panel.append(heading, detail, retry);
  root.replaceChildren(panel);
}

export async function bootstrap(): Promise<void> {
  const root = document.querySelector<HTMLDivElement>('#app');

  if (!root) {
    throw new Error('Missing #app root');
  }

  // Retire old link parameters before diagnostics or analytics see the URL.
  const url = new URL(location.href);
  const retired = ['world', 'portal', 'ref', 'username', 'color', 'speed', 'avatar_url', 'team', 'hp',
    'speed_x', 'speed_y', 'speed_z', 'rotation_x', 'rotation_y', 'rotation_z'];
  if (retired.some(key => url.searchParams.has(key))) {
    for (const key of retired) url.searchParams.delete(key);
    history.replaceState(history.state, '', url);
  }
  installRuntimeDiagnostics();

  try {
    const { initializeVercelAnalytics } = await import('./core/Analytics');
    initializeVercelAnalytics();
    const { Game } = await import('./core/Game');
    const { createValleySceneRuntime } = await import('./render/SceneFactory');
    const game = new Game(root, { sceneRuntimeFactory: createValleySceneRuntime });
    game.start();
    document.getElementById('game-boot')?.remove();
  } catch (error) {
    const bootError = describeError(error);
    reportDiagnostic({
      kind: 'boot_error',
      message: bootError.message,
      stack: bootError.stack,
    });
    showBootError(root, bootError);
  }
}
import {
  describeError,
  installRuntimeDiagnostics,
  reportDiagnostic,
} from './core/Diagnostics';
