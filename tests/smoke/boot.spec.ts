import { expect, test, type Page } from '@playwright/test';
import { openGame, waitForGameBoot } from './game';

function trackModels(page: Page) {
  const models: string[] = [];
  page.on('request', request => {
    if (/\.gl(?:tf|b)(?:[?#]|$)/i.test(request.url())) models.push(request.url());
  });
  return models;
}

test('old inbound links start at the title without overriding the local profile', async ({ page }) => {
  await page.route('https://**/*', (route) => route.abort());
  const models = trackModels(page);
  await page.addInitScript(() => localStorage.setItem('bloombound-profile', JSON.stringify({ username: 'Clover', color: '#f5d48b' })));
  await openGame(page, '/?world=retired&portal=true&ref=https%3A%2F%2Fexample.invalid&speed=5&username=SmokeTester&color=%238de3d0');
  expect(new URL(page.url()).search).toBe('');
  await page.getByRole('button', { name: 'Begin journey' }).click();
  await page.locator('.garden-shot button').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bloombound-profile')!)))
    .toEqual({ username: 'Clover', color: '#f5d48b' });

  expect(models).toEqual([]);
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.locator('.hud-help-toggle')).toBeVisible();
});

test('a browser that blocks local storage can still play', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage unavailable', 'SecurityError'); },
    });
  });
  await openGame(page, '/');
  await page.getByRole('button', { name: 'Begin journey' }).click();
  await page.locator('.garden-shot button').click();
  await page.locator('.hud-help-toggle').click();
  await expect(page.getByText('This browser can only keep progress while this tab is open.')).toBeVisible();
  await page.locator('[data-setting="reduced-motion"]').check();
  await expect(page.locator('html')).toHaveClass(/reduced-motion/);
});

test('a browser without WebGL sees recovery instructions', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (kind.includes('webgl')) return null;
      return original.apply(this, [kind, ...args]);
    } as typeof original;
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'The grove needs 3D graphics' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});

test('the opening waits for player input before narration', async ({ page }) => {
  const autoplayWarnings: string[] = [];
  const shaderErrors: string[] = [];
  page.on('console', (message) => {
    if (/THREE.WebGLProgram|Shader Error|VALIDATE_STATUS false/.test(message.text())) shaderErrors.push(message.text());
    if (message.text().includes("play() failed because the user didn't interact")) {
      autoplayWarnings.push(message.text());
    }
  });

  await openGame(page, '/');
  await expect(page.getByRole('button', { name: 'Play Voice Note' })).toBeVisible();
  await expect(page.getByText('Opening voice note ready.')).toBeVisible();
  await expect(page).toHaveTitle('Heart Grove');
  await expect(page.getByRole('heading', { name: 'Heart Grove', exact: true })).toBeVisible();
  await expect(page.locator('canvas[aria-label="Heart Grove garden"]')).toHaveCount(1);
  await page.setViewportSize({width: 375, height: 740});
  await page.evaluate(() => document.fonts.ready);
  const title = page.locator('#start-title');
  expect(await title.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  expect(autoplayWarnings).toEqual([]);
  expect(shaderErrors).toEqual([]);
});

test('a named gardener can walk through a portal from the title screen', async ({ page }) => {
  test.setTimeout(process.env.CI ? 210_000 : 90_000);
  const importedModels = trackModels(page);
  await page.addInitScript(() => {
    localStorage.setItem('bloombound-save', JSON.stringify({version: 5, regions: {}, journey: {firstBloomComplete: true}}));
    localStorage.setItem('bloombound-settings', JSON.stringify({quality: 'economy'}));
  });
  await openGame(page, '/');
  await page.getByRole('button', { name: /Customize gardener/ }).click();
  await page.getByLabel('Gardener name').fill('Marlow');
  await page.getByRole('button', { name: 'Tide mint' }).click();
  await page.getByRole('button', { name: 'Save gardener' }).click();
  await page.getByRole('button', { name: 'Continue journey' }).click();
  await expect(page.locator('.hud-region')).toHaveText('Heart Grove');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bloombound-profile')!)))
    .toEqual({ username: 'Marlow', color: '#8de3d0' });

  // The moss portal is forward and right from the western path where this save resumes.
  await page.keyboard.down('w');
  await page.keyboard.down('d');
  try {
    await expect(page.locator('.hud-prompt')).toContainText('Enter Mosslight Hollow', { timeout: process.env.CI ? 90_000 : 30_000 });
  } finally {
    await page.keyboard.up('d');
    await page.keyboard.up('w');
  }
  await page.keyboard.press('e');
  // On software WebGL the first draw can outlast a normal UI assertion.
  // Wait for the region and confirm the crossing releases the controls.
  await expect(page.locator('.hud-region')).toHaveText('Mosslight Hollow', { timeout: process.env.CI ? 45_000 : 25_000 });
  await expect(page.locator('.portal-passage')).toHaveCount(0, { timeout: process.env.CI ? 35_000 : 20_000 });
  await expect(page.locator('.hud-actions .garden-walk')).toBeEnabled();
  expect(importedModels).toEqual([]);
});

test('accessibility settings persist and apply immediately', async ({ page }) => {
  await openGame(page, '/');
  await page.locator('.start-story .start-enter').click();
  await page.locator('.garden-shot button').click();
  const guide = page.locator('.hud-help-toggle');
  await guide.click();

  const reducedMotion = page.locator('[data-setting="reduced-motion"]');
  await reducedMotion.check();
  await expect(page.locator('html')).toHaveClass(/reduced-motion/);

  const contrast = page.locator('[data-setting="high-contrast"]');
  await contrast.check();
  await expect(page.locator('html')).toHaveClass(/high-contrast/);

  await page.reload();
  await waitForGameBoot(page);
  await expect(page.locator('html')).toHaveClass(/reduced-motion/);
  await expect(page.locator('html')).toHaveClass(/high-contrast/);
});

test('a new gardener can walk up the lantern path, kindle the wick, and resume there', async ({ page }) => {
  await openGame(page, '/');
  await page.locator('.start-story .start-enter').click();
  await expect(page.locator('.hud-objective-title')).toHaveText('Wake the path lantern');
  await page.keyboard.press('Escape');
  await expect(page.locator('.garden-shot')).toHaveCount(0);
  await page.keyboard.down('w');
  try {
    await expect(page.locator('.hud-prompt')).toContainText('Kindle the path lantern', { timeout: process.env.CI ? 90_000 : 30_000 });
  } finally {
    await page.keyboard.up('w');
  }
  await page.keyboard.press('e');
  await expect(page.locator('.hud-objective-title')).toHaveText('Find Juniper at the Heart Tree');
  await page.reload();
  await waitForGameBoot(page);
  await page.getByRole('button', { name: 'Continue journey' }).click();
  await expect(page.locator('.hud-objective-title')).toHaveText('Find Juniper at the Heart Tree');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('bloombound-save')!).journey.groveMilestone)).toBe('lantern');
});

test('returning progress resumes with a restoration objective', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'bloombound-save',
      JSON.stringify({
        version: 5,
        regions: {
          sunken_garden: {
            vitality: 30,
            completedTasks: ['repair_irrigation'],
          },
        },
        npcState: {},
        collectibles: {
          collectedCharmIds: [],
          unspentBloomCharms: 0,
          lifetimeBloomCharms: 0,
          unlockFlags: [],
        },
        journey: {
          talkedNpcIds: [],
          interactedCreatureIds: [],
          firstBloomComplete: true,
        },
      }),
    );
  });
  await openGame(page, '/');
  await page.locator('.start-story .start-enter').click();

  await expect(page.getByText('Next restoration')).toBeVisible();
  await expect(page.getByText('Enter Sunken Garden')).toBeVisible();
  await expect(page.getByText('First bloom')).toHaveCount(0);
});
