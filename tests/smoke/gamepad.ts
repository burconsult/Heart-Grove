import type { Page } from '@playwright/test';

const button = {
  a: 0, b: 1, x: 2, y: 3, lb: 4, view: 8, menu: 9, r3: 11,
  up: 12, down: 13, left: 14, right: 15,
};

type State = { connected?: boolean, held?: number, axes?: number[] };

// Only substitute the browser's hardware samples. Menus, focus, movement and
// puzzle input all go through the same polling loop as a physical controller.
export async function installPad(page: Page) {
  await page.addInitScript(() => {
    // Leave slot zero empty, as when another controller was unplugged.
    const device = {
      id: 'Test controller', mapping: 'standard', index: 1, connected: false,
      axes: [0, 0, 0, 0], timestamp: 0,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [null, device.connected ? device : null, null, null],
    });
    window.addEventListener('test-pad', event => {
      const { connected = true, held, axes = [.04, -.03, -.05, .01] } = (event as CustomEvent<State>).detail;
      const changed = device.connected !== connected;
      device.connected = connected;
      device.axes = axes;
      device.timestamp = performance.now();
      device.buttons.forEach((b, i) => {
        b.pressed = b.touched = i === held;
        b.value = Number(b.pressed);
      });
      if (changed) {
        const connection = new Event(connected ? 'gamepadconnected' : 'gamepaddisconnected');
        Object.defineProperty(connection, 'gamepad', { value: device });
        window.dispatchEvent(connection);
      }
    });
  });

  // Sample presses and releases on separate animation frames even when a
  // software-rendered frame takes longer than a normal button press.
  const sample = (...states: State[]) => page.evaluate(async values => {
    const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    await frame();
    for (const detail of values) {
      window.dispatchEvent(new CustomEvent('test-pad', { detail }));
      await frame();
    }
  }, states);

  return {
    connect: () => sample({}, { held: button.r3 }, {}),
    disconnect: () => sample({ connected: false }),
    sticks: (x: number, y: number, rx = 0, ry = 0) => sample({ axes: [x, y, rx, ry] }),
    press: (name: keyof typeof button) => sample({ held: button[name] }, {}),
  };
}
