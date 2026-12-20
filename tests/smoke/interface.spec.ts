import { expect, test } from '@playwright/test';
import { openGame } from './game';

test('companion browsing retains the game tab and navigates to edition history', async ({ page }) => {
  await openGame(page, '/');
  const [about] = await Promise.all([page.waitForEvent('popup'), page.locator('.start-about').click()]);
  await expect(about.locator('.game-link')).toContainText('Return to game');
  await about.getByRole('link', { name: 'Credits', exact: true }).click();
  await about.getByRole('link', { name: 'Earlier editions' }).click();
  await expect(about.locator('#history')).toContainText('Bloombound');
  // Simulate browsers that do not allow a script to close a navigated tab.
  await about.evaluate(() => { window.close = () => {}; });
  await about.locator('.game-link').click();
  await expect(about.getByRole('button', { name: 'Keep reading' })).toBeFocused();
  await about.keyboard.press('Escape');
  await expect(about.locator('.game-link')).toBeFocused();
  await about.close();
  await expect(page.locator('.start-screen')).toBeVisible();
});

test('narrow companion pages wrap and preserve direct play links', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  for (const path of ['/credits.html']) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('.game-link')).toContainText('Play Heart Grove');
    await expect(page.locator('.game-link')).toHaveAttribute('href', '/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
});
