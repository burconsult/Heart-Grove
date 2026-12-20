// A fresh browser plays the visible objectives on a local preview. No save
// fixture, game hooks or shortcuts into the puzzle or restoration logic.
import { chromium, expect as check } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const url = 'http://127.0.0.1:' + Number(process.argv[2] || 4173);
const captured = process.argv.includes('--captured');
const folder = captured ? '.generated/captured-journey' : '.generated/play-journey';
await mkdir(folder, {recursive: true});
const browser = await chromium.launch({channel: captured ? 'chromium' : undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const page = await browser.newPage({viewport: {width: 960, height: 600}});
const expect = check.configure({timeout: 90_000});
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => {
  if (message.type() === 'error' || /INVALID_OPERATION|Shader Error/.test(message.text())) errors.push(message.text());
});
const objective = page.locator('.hud-objective-title');
const prompt = page.locator('.hud-prompt');
const desk = page.locator('.fieldwork-desk');
const trail = page.locator('.fieldwork-tracker');
const shot = name => page.screenshot({path: folder + '/' + name + '.png'});
const button = name => page.getByRole('button', {name, exact: true});
// Use the normal Chromium binary for native fullscreen and pointer lock.
// Exercise the actual on-screen buttons with relative movements, never
// synthesize a lock, invoke a game method or programmatically click a tile.
let x = 480, y = 300;
const changes = [];
const checkCapture = async () => {
  if (!captured) return;
  expect(await page.evaluate(() => document.pointerLockElement === document.querySelector('#app > canvas')
    && document.fullscreenElement === document.documentElement)).toBe(true);
  expect(changes).toEqual(['locked']);
};
async function select(control) {
  if (!captured) return control.click();
  await checkCapture();
  await expect(control).toBeVisible();
  const target = await control.boundingBox();
  const arrow = await page.locator('.panel-pointer').boundingBox();
  x += Math.round(target.x + target.width / 2 - arrow.x - 2);
  y += Math.round(target.y + target.height / 2 - arrow.y - 2);
  await page.mouse.move(x, y);
  await expect(control).toHaveClass(/pointer-over/, {timeout: 4000});
  await page.mouse.down();
  await page.mouse.up();
}
const settled = async () => {
  await expect(page.locator('.portal-passage, .garden-shot, #app.watching-repair')).toHaveCount(0);
  expect(errors).toEqual([]);
  await checkCapture();
};
async function reach(action) {
  await settled();
  await page.keyboard.press('f');
  await expect(prompt).toHaveText(action);
  await expect(page.locator('.garden-walk.walking')).toHaveCount(0);
  await page.keyboard.press('e');
}
async function reply(lines) {
  await settled();
  await page.keyboard.press('f');
  for (const line of lines) {
    const answer = page.locator('.grove-answer');
    await expect(answer).toHaveText(line);
    await select(answer);
  }
}
async function cross(action, region) {
  await reach(action);
  if (captured) {
    await expect(page.locator('.portal-passage')).toBeAttached();
    await checkCapture();
    await page.mouse.move(x += 59, y -= 42);
  }
  await expect(page.locator('.hud-region')).toHaveText(region);
  await settled();
  console.log('Arrived in', region);
}
async function restore(number) {
  const name = await objective.textContent();
  console.log('Walking to', name);
  await reach(/Turn the tiles|Play the notes|Follow the lights/);
  await expect(page.locator('.fieldwork-desk[open], .fieldwork-tracker:not([hidden])')).toBeVisible();
  if (await trail.isVisible()) {
    // Each step can already be reached when approaching from another side.
    const progress = trail.locator('.fieldwork-label');
    for (let i = 0; i < 3 && await trail.isVisible(); i++) {
      await expect(progress).toContainText('/');
      const current = await progress.textContent();
      if (captured) await page.keyboard.press('f');
      else await trail.getByRole('button', {name: 'Walk there'}).click();
      await expect.poll(async () => (await trail.isVisible()) && await progress.textContent() === current).toBe(false);
    }
  } else if (await desk.getAttribute('data-kind') === 'channels') {
    await select(button('Show hints'));
    for (let i = 0; i < 27 && await desk.locator('.is-hint').count(); i++) {
      await select(desk.locator('.fieldwork-tile.is-hint'));
    }
  } else {
    const notes = await desk.locator('.fieldwork-phrase li').evaluateAll(marks => marks.map(mark => mark.dataset.pitch));
    expect(notes.length).toBeGreaterThan(2);
    for (const note of notes) await select(desk.locator('.fieldwork-note[data-pitch="' + note + '"]'));
  }
  await expect(desk).toBeHidden();
  await expect(trail).toBeHidden();
  await expect(objective).not.toHaveText(name);
  await shot('repair-' + String(number).padStart(2, '0'));
  await settled();
  console.log('Finished', number, name);
}

try {
  await page.addInitScript(() => localStorage.setItem('bloombound-settings', JSON.stringify({quality: 'economy', muted: true})));
  if (captured) {
    page.on('console', message => {
      if (message.text().startsWith('capture:')) changes.push(message.text().slice(8));
    });
    await page.addInitScript(() => {
      document.addEventListener('pointerlockchange', () => console.log('capture:' + (document.pointerLockElement ? 'locked' : 'free')));
      document.addEventListener('pointerlockerror', () => console.log('capture:error'));
    });
  }
  await page.goto(url);
  if (captured) await button('Fullscreen').click({timeout: 90_000});
  await button('Begin journey').click({timeout: 90_000});
  await page.locator('.garden-shot button').click({timeout: 60_000});
  if (captured) {
    await page.mouse.click(x, y);
    await expect.poll(() => changes).toEqual(['locked']);
    await page.keyboard.press('b');
    await select(page.locator('.song-close'));
    await expect(page.locator('.moth-song')).toBeHidden();
    await shot('mouse-look');
  }
  await reach(/Kindle the path lantern/);
  await expect(objective).toHaveText('Find Juniper at the Heart Tree');
  await reply(['What happened?', 'Can I help?', 'I’ll tend the gardens']);
  const visited = new Set();
  for (let i = 0; i < 4; i++) {
    await expect(objective).toHaveText(/^Enter /);
    const garden = (await objective.textContent()).slice(6);
    await cross(/Step through/, garden);
    visited.add(garden);
    for (let n = 1; n <= 3; n++) await restore(i * 3 + n);
    await cross(/Return to Heart Grove/, 'Heart Grove');
  }
  expect(visited.size).toBe(4);
  await reply(['Listen together', 'Shall we dance?', 'Join the first dance']);
  await expect(page.locator('.first-dance')).toBeVisible();
  if (captured) {
    await page.mouse.move(x -= 91, y += 31);
    await checkCapture();
    await shot('dance');
  }
  await expect(page.locator('.grove-answer')).toHaveText('Carry the light');
  await select(page.locator('.grove-answer'));
  await expect(page.locator('.gardener-reply')).toBeVisible();
  await expect(button('Stay and explore')).toBeFocused();
  if (captured) {
    await select(button('Stay and explore'));
    await checkCapture();
    await expect(prompt).toContainText('Bloom Arch');
    await page.keyboard.press('e');
  }
  await select(button('Exit'));
  if (captured) {
    await expect.poll(() => changes).toEqual(['locked', 'free']);
    console.log('One capture through the entire journey. Released at Exit.');
  }
  await expect(button('Skip credits')).toBeVisible();
  await expect(button('Continue journey')).toBeFocused();
  await button('Continue journey').click();
  await expect(objective).toHaveText('Stay for the festival');
  await expect(page.locator('.start-departure')).toHaveCount(0);
  await shot('back-at-the-festival');
  expect(errors).toEqual([]);
  console.log('Twelve repairs, festival, credits and Continue passed.');
} catch (error) {
  await shot('failed');
  console.error('Last objective', await objective.textContent({timeout: 1500}).catch(() => 'unavailable'), errors);
  throw error;
} finally {
  await browser.close();
}
