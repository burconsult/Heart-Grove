import { expect, test, type Page } from '@playwright/test';
import { openGame } from './game';

// Native pointer lock requires the regular Chromium binary.
test.use({ channel: async ({ browserName }, use) => use(browserName === 'chromium' ? 'chromium' : undefined) });

async function returningGardener(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('bloombound-settings', JSON.stringify({ quality: 'economy', muted: true }));
    localStorage.setItem('bloombound-save', JSON.stringify({
      version: 6, journey: { groveMilestone: 'gardens', firstBloomComplete: true },
    }));
  });
  await openGame(page, '/');
}

test('fullscreen keeps the title, gardener dialog and field guide usable', async ({ page }) => {
  await returningGardener(page);
  const title = page.locator('.start-tools .fullscreen-control button');
  if (!await page.evaluate(() => document.fullscreenEnabled)) {
    await expect(title).toBeHidden();
    return;
  }
  await title.click();
  await expect(title).toHaveAccessibleName('Exit fullscreen');
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(true);
  // A fullscreen root can cover a previously opened dialog in WebKit.
  await page.locator('.start-gardener').click();
  await page.locator('.start-profile[open] .start-cancel').click();
  await page.getByRole('button', { name: 'Continue journey' }).click();
  await page.locator('.hud-help-toggle').click({ timeout: 35_000 });
  const settings = page.locator('.settings-panel .fullscreen-control button');
  await expect(settings).toHaveAccessibleName('Exit fullscreen');
  await settings.click();
  await expect(settings).toHaveAccessibleName('Fullscreen');
  await settings.click();
  await expect(settings).toHaveAccessibleName('Exit fullscreen');
  await page.locator('.hud-guide-close').click();
  await expect(page.locator('#app > canvas')).toBeFocused();
  await page.evaluate(() => document.exitFullscreen());
  await page.locator('.hud-help-toggle').click();
  await expect(settings).toHaveAccessibleName('Fullscreen');
});

test('permission denial leaves native menus, drag and keyboard controls available', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = async () => { throw new Error('Capture denied'); };
    Element.prototype.requestFullscreen = async () => { throw new Error('Fullscreen denied'); };
  });
  await returningGardener(page);
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await page.locator('.start-tools .fullscreen-control button').click();
    await expect(page.locator('.start-tools .fullscreen-control [role=status]')).toContainText('unavailable');
  }
  await page.getByRole('button', { name: 'Continue journey' }).click();
  await page.mouse.move(480, 320);
  await page.mouse.down();
  await page.mouse.move(545, 301);
  await page.mouse.up();
  await page.keyboard.press('b');
  await expect(page.locator('.moth-song')).toBeVisible();
  await expect(page.locator('.panel-pointer')).toHaveCount(0);
  await page.locator('.song-close').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#hud-guide-panel')).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('captured mouse', () => {
  // The lightweight headless shell rejects real pointer lock.
  test.skip(({ browserName }) => browserName !== 'chromium', 'Requires the full Chromium binary');

  test('keeps one lock through a songbook, a gate and fieldwork, then respects Escape', async ({ page }) => {
    test.setTimeout(210_000);
    const changes: string[] = [];
    page.on('console', m => { if (m.text().startsWith('mouse:')) changes.push(m.text().slice(6)); });
    await page.addInitScript(() => {
      document.addEventListener('pointerlockchange', () => console.log('mouse:' +
        (document.pointerLockElement === document.querySelector('#app > canvas') ? 'garden' : 'free')));
    });
    await returningGardener(page);
    await page.getByRole('button', { name: 'Continue journey' }).click();
    await page.locator('#app > canvas').click({ timeout: 40_000 });
    await expect.poll(() => changes, { timeout: 25_000 }).toEqual(['garden']);
    await page.keyboard.press('b');
    await expect(page.locator('.moth-song .panel-pointer')).toBeVisible();
    await page.keyboard.press('b');
    await page.keyboard.press('f');
    await expect(page.locator('.hud-prompt')).toContainText('Step through', { timeout: 60_000 });
    await page.keyboard.press('e');
    await expect(page.locator('.portal-passage')).toBeAttached();
    await page.mouse.move(536, 275);
    await expect(page.locator('.hud-region')).toHaveText('Sunken Garden', { timeout: 35_000 });
    await expect(page.locator('.portal-passage')).toHaveCount(0, { timeout: 25_000 });
    await page.keyboard.press('f');
    await expect(page.locator('.hud-prompt')).toContainText('Turn the tiles', { timeout: 55_000 });
    await page.keyboard.press('e');
    const pointer = page.locator('.fieldwork-desk .panel-pointer');
    await expect(pointer).toBeVisible();
    const tip = (await pointer.boundingBox())!;
    const hints = page.locator('.fieldwork-help');
    const box = (await hints.boundingBox())!;
    await page.mouse.move(536 + Math.round(box.x + box.width / 2 - tip.x - 2),
      275 + Math.round(box.y + box.height / 2 - tip.y - 2));
    await page.mouse.down();
    await page.mouse.up();
    await expect(hints).toHaveText('Hide hints');
    expect(changes).toEqual(['garden']);
    await page.keyboard.press('Escape');
    await expect.poll(() => changes).toEqual(['garden', 'free']);
    await expect(pointer).toHaveCount(0);
    await page.locator('.fieldwork-desk .fieldwork-leave').click();
    await expect(page.locator('#app > canvas')).toBeFocused();
    await page.keyboard.press('b');
    await page.locator('.song-close').click();
    expect(changes).toEqual(['garden', 'free']);
  });
});
