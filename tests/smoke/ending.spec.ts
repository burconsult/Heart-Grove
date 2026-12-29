import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openGame, waitForGameBoot } from './game';
import { gardenerFarewell } from '../../src/content/dialogue/journey';

const regions = Object.fromEntries(['sunken_garden', 'cinder_meadow', 'mosslight_hollow', 'cloudmill_ridge'].map(id => {
  const tasks = JSON.parse(readFileSync(new URL(`../../src/content/tasks/${id}.json`, import.meta.url), 'utf8'));
  return [id, { vitality: 100, completedTasks: tasks.map((task: {id: string}) => task.id) }];
}));
// Movement advances by at most 50 ms per rendered frame. SwiftShader can
// need much longer than the real-time score to complete the escort.
const inCI = Boolean(process.env.CI);
const walking = { timeout: inCI ? 120_000 : 60_000 };
const reply = { timeout: inCI ? 45_000 : 20_000 };
async function festival(page: Page, milestone: string, quiet = false) {
  await page.addInitScript(({ regions, milestone, quiet }) => {
    if (localStorage.getItem('bloombound-save')) return;
    localStorage.setItem('bloombound-save', JSON.stringify({ version: 6, regions,
      journey: { groveMilestone: milestone, firstBloomComplete: true },
      collectibles: { collectedCharmIds: ['first-charm'], lifetimeBloomCharms: 1, unspentBloomCharms: 1 } }));
    localStorage.setItem('bloombound-settings', JSON.stringify({ quality: 'economy', reducedMotion: quiet, muted: quiet, subtitles: !quiet }));
  }, { regions, milestone, quiet });
  await openGame(page, '/?portal=true&ref=https%3A%2F%2Fexample.invalid');
  await page.getByRole('button', { name: 'Continue journey' }).click();
}
async function shot(page: Page, name: string) {
  if (process.env.ENDING_SHOTS) await page.screenshot({ path: `.generated/ending/${name}.png` });
}
const milestone = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('bloombound-save')!).journey.groveMilestone);

test('festival finale: waltz, gardener, walk, Stay, Exit, credits, title and Continue', async ({ page }) => {
  test.setTimeout(inCI ? 420_000 : 200_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (/Shader Error|WebGLProgram/.test(msg.text())) errors.push(msg.text()); });
  const requests: string[] = [];
  page.on('request', r => requests.push(r.url()));
  await page.route('https://**/*', route => route.abort());
  // Decode the shipped take with this browser. Retakes can change the length.
  const duration = await page.evaluate(async encoded => {
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    const decoder = new OfflineAudioContext(1, 1, 44100);
    return (await decoder.decodeAudioData(bytes.buffer)).duration;
  }, readFileSync(new URL('../../public/audio/voices/gardener-farewell.mp3', import.meta.url)).toString('base64'));
  expect(duration).toBeGreaterThan(5);
  await page.addInitScript(seconds => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (document.querySelector('.gardener-reply') && this.buffer && Math.abs(this.buffer.duration - seconds) < .025) {
        const began = this.context.currentTime;
        this.addEventListener('ended', () => {
          document.documentElement.dataset.heard = String(this.context.currentTime - began);
        }, { once: true });
      }
      start.apply(this, args);
    };
  }, duration);
  await festival(page, 'gardens');
  const url = page.url();
  await page.keyboard.press('f');
  const answer = page.locator('.grove-answer');
  await expect(answer).toHaveText('Listen together', walking);
  await answer.click();
  await expect(answer).toHaveText('Shall we dance?');
  await answer.click();
  await expect(answer).toHaveText('Join the first dance');
  await answer.click();
  await expect(page.locator('#app')).toHaveClass(/first-dance/);
  await page.waitForTimeout(4200);
  await shot(page, '01-waltz');
  await expect(page.locator('#app')).not.toHaveClass(/first-dance/, walking);
  await expect(answer).toHaveText('Carry the light', walking);
  await expect(answer).toBeVisible(walking);
  expect(await milestone(page)).toBe('celebrated');
  await expect(page.locator('.grove-occasion')).toHaveText('Under the Heart Tree');
  await shot(page, '02-sable');
  await answer.click();
  const line = page.locator('.dialogue-line');
  await expect(line).toHaveText(gardenerFarewell);
  await expect(line).toBeVisible();
  await page.waitForTimeout(1600);
  await shot(page, '03-gardener');
  await expect(page.locator('#app')).toHaveClass(/festival-walk/, reply);
  await page.waitForTimeout(1200);
  await expect(page.locator('.hud-objective-title')).toHaveText('Return to the Bloom Arch');
  await shot(page, '04-walk');
  expect(Number(await page.locator('html').getAttribute('data-heard'))).toBeGreaterThan(duration - .08);
  const stay = page.getByRole('button', { name: 'Stay and explore' });
  await expect(stay).toBeFocused(walking);
  await page.waitForTimeout(500);
  await shot(page, '05-arch');
  await page.keyboard.press('Enter');
  await expect(stay).toBeHidden();
  await expect(page.locator('.hud-prompt')).toContainText('Bloom Arch');
  await page.keyboard.press('e');
  await page.getByRole('button', { name: 'Exit', exact: true }).click();
  const skip = page.getByRole('button', { name: 'Skip credits' });
  await expect(skip).toBeFocused();
  await expect(page.locator('.ending-roll')).toContainText('OpenAI’s GPT-6.3 Astra');
  await page.waitForTimeout(1100);
  await shot(page, '06-credits');
  await page.getByRole('button', { name: 'Pause credits' }).click();
  const motion = () => page.locator('.ending-track').evaluate(node => node.getAnimations()[0]?.playState);
  await expect.poll(motion).toBe('paused');
  await expect(page.locator('.ending-controls a')).toHaveAttribute('href', '/credits.html?from=game#credits');
  await page.getByRole('button', { name: 'Resume credits' }).click();
  await expect.poll(motion).toBe('running');
  await expect(page.locator('.ending-roll')).toContainText('Sarah, ElevenLabs v4', { timeout: 10000 });
  await skip.click();
  const resume = page.getByRole('button', { name: 'Continue journey' });
  await expect(resume).toBeFocused();
  await shot(page, '07-title');
  await resume.click();
  await expect(page.locator('.hud-prompt')).toBeVisible();
  await expect(page.locator('.farewell-overlay')).toBeHidden();
  await shot(page, '08-resumed');
  expect(await milestone(page)).toBe('farewell');
  expect(requests.filter(url => url.endsWith('/voices/gardener-farewell.mp3'))).toHaveLength(1);
  expect(requests.filter(url => url.startsWith('https:'))).toEqual([]);
  expect(page.url()).toBe(url);
  expect(errors).toEqual([]);
});

test('interrupted waltz can finish via Sable; reload during the walk preserves the ending', async ({ page }) => {
  test.setTimeout(inCI ? 360_000 : 180_000);
  const voices: string[] = [];
  page.on('request', r => { if (r.url().includes('/voices/')) voices.push(r.url()); });
  await festival(page, 'gardens', true);
  await page.keyboard.press('f');
  await expect(page.locator('.grove-answer')).toBeVisible(walking);
  await page.locator('.story-skip').click();
  await page.locator('.grove-answer').click();
  await expect(page.locator('.first-dance')).toBeVisible();
  await page.keyboard.down('w');
  await expect(page.locator('.first-dance')).toHaveCount(0);
  await page.keyboard.up('w');
  await expect(page.locator('.hud-objective-title')).toHaveText('Receive Sable’s farewell');
  await page.keyboard.press('f');
  await expect(page.locator('.hud-prompt')).toContainText('Talk to Sable', walking);
  await page.keyboard.press('e');
  await page.locator('.grove-answer').click();
  await expect(page.locator('.gardener-reply')).toBeVisible();
  await expect(page.locator('.dialogue-panel')).toBeHidden();
  await expect(page.locator('.festival-walk')).toBeVisible(reply);
  await page.keyboard.press('f');
  await expect(page.locator('.festival-walk')).toHaveCount(0);
  await page.reload();
  await waitForGameBoot(page);
  await page.locator('.start-story .start-enter').click();
  expect(await milestone(page)).toBe('farewell');
  await expect(page.locator('.hud-objective-title')).toHaveText('Stay for the festival');
  await page.keyboard.press('f');
  await expect(page.locator('.hud-prompt')).toContainText('Visit the Bloom Arch', walking);
  await page.keyboard.press('e');
  await expect(page.locator('.farewell-overlay')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.farewell-overlay')).toBeHidden();
  expect(voices).toEqual([]);
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 740 } });
  test('old completed save can replay the finale and let credits finish without a redirect', async ({ page }) => {
    test.setTimeout(inCI ? 360_000 : 180_000);
    await festival(page, 'farewell', true);
    await expect(page.locator('.hud-objective-title')).toHaveText('Stay for the festival');
    await page.locator('.hud-help-toggle').tap();
    await page.locator('.hud-dance-button').tap();
    const prompt = page.locator('.hud-prompt');
    await expect(prompt).toContainText('Dance together', walking);
    await prompt.tap();
    await expect(page.locator('.first-dance')).toBeVisible();
    await expect(page.locator('.gardener-reply')).toBeVisible({ timeout: inCI ? 45_000 : 30_000 });
    await expect(page.locator('.dialogue-panel')).toBeHidden();
    await expect(page.locator('.festival-walk')).toBeVisible(reply);
    const exit = page.getByRole('button', { name: 'Exit', exact: true });
    await expect(exit).toBeVisible(walking);
    await page.waitForTimeout(500);
    await shot(page, '09-touch');
    await exit.tap();
    await expect(page.locator('.ending-roll')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Thank you for playing' })).toBeVisible({ timeout: 40000 });
    await expect(page.getByRole('button', { name: 'Continue journey' })).toBeVisible({ timeout: 10000 });
    expect(await milestone(page)).toBe('farewell');
    expect(new URL(page.url()).pathname).toBe('/');
  });
});
