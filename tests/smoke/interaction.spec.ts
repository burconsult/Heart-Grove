import { expect, test } from '@playwright/test';
import { openGame } from './game';

for (const touch of [false, true]) test.describe(touch ? 'touch' : 'keyboard', () => {
  test.use({ hasTouch: touch });
  test('Walk there keeps Iris Gate selected and cancellation reopens the same work', async ({ page }) => {
    test.setTimeout(process.env.CI ? 240_000 : 150_000);
    await page.addInitScript(() => {
      localStorage.setItem('bloombound-save', JSON.stringify({version: 6, journey: {groveMilestone: 'gardens', firstBloomComplete: true}}));
      localStorage.setItem('bloombound-settings', JSON.stringify({quality: 'economy', muted: true, reducedMotion: true}));
    });
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await openGame(page, '/');
    await page.getByRole('button', {name: 'Continue journey'}).click();
    const prompt = page.locator('.hud-prompt');
    const walk = () => touch ? page.getByRole('button', {name: 'Walk there'}).tap() : page.keyboard.press('f');
    const use = () => touch ? page.locator('.mobile-control-button', {hasText: 'Use'}).tap() : page.keyboard.press('e');
    await walk();
    await expect(prompt).toContainText('Step through', {timeout: process.env.CI ? 90_000 : 60_000});
    await use();
    await expect(page.locator('.hud-region')).toHaveText('Sunken Garden', {timeout: 25000});
    await expect(page.locator('.portal-passage')).toHaveCount(0, {timeout: 20000});
    await walk();
    await expect(prompt).toContainText('Turn the tiles', {timeout: process.env.CI ? 75_000 : 40_000});
    await use();
    const desk = page.locator('.fieldwork-desk');
    await expect(desk).toBeVisible();
    await expect(desk).toContainText('Repair the Iris Gate');
    await expect(desk.getByRole('heading')).toBeFocused();
    const hints = desk.getByRole('button', {name: 'Show hints'});
    await hints.click();
    await expect(desk.locator('.fieldwork-tile.is-hint')).toHaveAccessibleName(/turn this one next/);
    await expect(desk.locator('.fieldwork-tile.is-hint')).toHaveAttribute('aria-keyshortcuts', /^[1-9]$/);
    if (touch) await desk.locator('.fieldwork-leave').tap();
    else await page.keyboard.press('Escape');
    await expect(desk).toBeHidden();
    await expect(prompt).toContainText('Turn the tiles');
    await prompt.click();
    await expect(desk).toBeVisible();
    expect(errors).toEqual([]);
  });
});
