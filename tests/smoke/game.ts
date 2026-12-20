import { expect, type Page } from '@playwright/test';

export async function waitForGameBoot(page: Page): Promise<void> {
  await page.locator('#game-boot').waitFor({ state: 'detached', timeout: 45_000 });
  await expect(page.locator('.boot-error')).toHaveCount(0);
}

export async function openGame(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await waitForGameBoot(page);
}
