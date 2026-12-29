import { expect, test, type Page } from '@playwright/test';
import { openGame } from './game';
import { installPad } from './gamepad';

const walking = { timeout: process.env.CI ? 90_000 : 55_000 };
test.setTimeout(process.env.CI ? 240_000 : 150_000);

async function launch(page: Page, returning = false) {
  const pad = await installPad(page);
  await page.addInitScript(saved => {
    localStorage.setItem('bloombound-settings', JSON.stringify({ quality: 'economy', muted: true, reducedMotion: saved }));
    if (saved) localStorage.setItem('bloombound-save', JSON.stringify({
      version: 6, journey: { groveMilestone: 'gardens', firstBloomComplete: true },
    }));
  }, returning);
  await openGame(page, '/');
  await pad.connect();
  const start = page.locator('.start-story .start-enter');
  await expect(start).toBeFocused();
  if (!returning) {
    await pad.press('right');
    await expect(page.locator('.start-gardener')).toBeFocused();
    await pad.press('left');
    await expect(start).toBeFocused();
  }
  await pad.press('a');
  await expect(page.locator('.start-screen')).toBeHidden(walking);
  return pad;
}

test('controller starts a journey, uses the lantern, navigates menus and reconnects', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  const pad = await launch(page);
  await expect(page.locator('.garden-shot')).toBeAttached();
  await pad.press('x');
  await expect(page.locator('.garden-shot')).toHaveCount(0);

  // The pulse compass shows the camera's heading relative to a fixed target.
  await pad.press('lb');
  const needle = page.locator('.hud-bearing i');
  await expect(needle).toBeVisible();
  const heading = () => needle.evaluate(el => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    return Math.atan2(matrix.b, matrix.a);
  });
  const start = await heading();
  const turn = async () => Math.abs(await heading() - start);
  await pad.sticks(0, 0, .8, 0);
  await expect.poll(turn).toBeGreaterThan(.15);
  await pad.press('r3');
  await expect.poll(turn).toBeLessThan(.04);

  await pad.press('y');
  await expect(page.locator('.hud-prompt')).toContainText('Kindle the path lantern', walking);
  await expect(page.locator('.garden-walk.walking')).toHaveCount(0, walking);
  await pad.press('x');
  await expect(page.locator('.hud-objective-title')).toHaveText('Find Juniper at the Heart Tree');

  await pad.press('menu');
  await expect(page.locator('#hud-guide-panel')).toBeVisible();
  await pad.press('b');
  await expect(page.locator('#hud-guide-panel')).toBeHidden();
  await pad.press('view');
  await expect(page.locator('.moth-song')).toBeVisible();
  await pad.press('b');
  await expect(page.locator('.moth-song')).toBeHidden();

  // Steering must cancel automatic walking. Unplug with the stick still
  // deflected, then reconnect at rest and walk through the small idle drift.
  await pad.press('y');
  const walkingButton = page.locator('.hud-actions .garden-walk');
  await expect(walkingButton).toHaveClass(/walking/);
  await pad.sticks(.8, 0);
  await expect(walkingButton).not.toHaveClass(/walking/);
  await pad.disconnect();
  await pad.connect();
  await pad.press('y');
  await expect(page.locator('.grove-answer')).toHaveText('What happened?', walking);
  await pad.press('x');
  await expect(page.locator('.grove-answer')).toHaveText('Can I help?');
  expect(errors).toEqual([]);
});

test('controller crosses a portal and solves the Iris Gate with the D-pad', async ({ page }) => {
  const pad = await launch(page, true);
  const prompt = page.locator('.hud-prompt');
  await pad.press('y');
  await expect(prompt).toContainText('Step through', walking);
  await pad.press('x');
  await expect(page.locator('.hud-region')).toHaveText('Sunken Garden', walking);
  await expect(page.locator('.portal-passage')).toHaveCount(0, walking);
  await pad.press('y');
  await expect(prompt).toContainText('Turn the tiles', walking);
  await pad.press('x');
  const desk = page.locator('.fieldwork-desk');
  const tile = (number: number) => desk.locator(`[aria-keyshortcuts="${number}"]`);
  await expect(desk).toContainText('Repair the Iris Gate');
  await expect(tile(1)).toBeFocused();
  await pad.press('right');
  await expect(tile(2)).toBeFocused();
  await pad.press('a');
  await expect(desk.locator('.fieldwork-status')).toContainText('3 of 4');
  await pad.press('down');
  await expect(tile(5)).toBeFocused();
  await pad.press('right');
  await expect(tile(6)).toBeFocused();
  await pad.press('a');
  await expect(desk).toBeHidden();
  await expect(page.locator('.hud-objective-title')).toHaveText('Plant Lotus Seeds', walking);
});
