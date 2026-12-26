import { expect, test, type Page } from '@playwright/test';
import { openGame } from './game';

const MiB = 1024 ** 2;
const optional = /^\/(high\/|assets\/HighArt-)/;
// The canopy mask is procedural. Only water reflections need the painted leaf plate.
const hubArt = ['hub-floor', 'hub-vista', 'shale', 'silk', 'twill'].map(name => `/high/${name}.webp`);

// Cold browser context against the production preview. Count decoded HTTP
// bodies (not image pixels, transfer compression, or every file in dist).
function instrument(page: Page) {
  const files = new Map<string, Promise<number>>();
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || /INVALID_OPERATION|Shader Error|program not valid/.test(m.text())) errors.push(m.text());
  });
  // Wait for a fresh quiet period after each milestone, not just the first
  // networkidle event on this document (the journey is a single-page app).
  let lastChange = Date.now();
  const pending = new Set<object>();
  page.on('request', request => {
    if (!request.url().startsWith('http:')) return;
    lastChange = Date.now();
    pending.add(request);
  });
  const finish = (request: object) => {
    if (pending.delete(request)) lastChange = Date.now();
  };
  page.on('requestfinished', finish);
  page.on('requestfailed', finish);
  page.on('response', response => {
    const url = new URL(response.url());
    if (url.protocol !== 'http:' || response.request().method() !== 'GET') return;
    const path = url.pathname + url.search;
    if (!files.has(path)) files.set(path, response.body().then(data => data.length, () => -1));
  });
  return async (stage: string, limit: number, high = false) => {
    lastChange = Date.now();
    await expect.poll(() => pending.size === 0 && Date.now()-lastChange >= 500, {timeout: 25_000}).toBe(true);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    let base = 0, art = 0;
    const names = [...files.keys()];
    expect(names.filter(name => name.startsWith('/crossings/'))).toEqual([]);
    expect(names).not.toContain('/ui/heart-grove-share.jpg');
    for (const name of names) {
      const bytes = await files.get(name)!;
      expect(bytes, `Unable to read ${name}`).toBeGreaterThan(0);
      if (optional.test(name)) art += bytes;
      else base += bytes;
    }
    console.log(`${stage}: ${names.length} distinct requests, ${(base/MiB).toFixed(3)} MiB base, ${(art/MiB).toFixed(3)} MiB optional High`);
    expect(base).toBeLessThanOrEqual(limit*MiB);
    if (!high) expect(art).toBe(0);
    else expect(names.filter(name => name.startsWith('/high/')).sort()).toEqual(hubArt);
    expect(errors).toEqual([]);
  };
}

test('cold title and playable Grove stay within their own download budgets', async ({ page }) => {
  const measure = instrument(page);
  await openGame(page, '/');
  await expect(page.getByRole('button', {name: 'Begin journey'})).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/ui\/heart-grove-share\.jpg$/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  await measure('Title', 3);
  await page.getByRole('button', {name: 'Begin journey'}).click();
  await page.locator('.garden-shot button').click({timeout: 35_000});
  await expect(page.locator('.hud-objective-title')).toHaveText('Wake the path lantern');
  await measure('Grove', 4.5);
});

test('saved High is deferred past the title and survives a live downgrade and return', async ({ page }) => {
  test.setTimeout(150_000);
  const measure = instrument(page);
  await page.addInitScript(() => localStorage.setItem('bloombound-settings', JSON.stringify({quality:'high', reducedMotion:true, muted:true})));
  await openGame(page, '/');
  await measure('High title', 3);
  await page.getByRole('button', {name: 'Begin journey'}).click();
  await page.locator('.garden-shot button').click({timeout: 45_000});
  await page.locator('.hud-help-toggle').click();
  await page.getByRole('button', {name:'Settings', exact:true}).click();
  const quality = page.locator('[data-setting="quality"]');
  await expect(quality).toHaveValue('high');
  await measure('High Grove', 4.5, true);
  for (const value of ['economy', 'high']) {
    await quality.selectOption(value);
    await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  }
  await measure('High return', 4.5, true);
});

test('a pocket gate only streams its own High art; a broken plate stays playable', async ({page}) => {
  test.setTimeout(180_000);
  const downloads: string[] = [];
  const crossings = new Set<string>();
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' || /INVALID_OPERATION|Shader Error/.test(m.text())) errors.push(m.text()); });
  page.on('request', r => {
    const path = new URL(r.url()).pathname;
    if (optional.test(path)) downloads.push(path);
    if (path.startsWith('/crossings/')) crossings.add(path);
  });
  // A valid HTTP response with an undecodable body must not block arrival.
  await page.route('**/high/sunken_garden-floor.webp', route => route.fulfill({body:'not a painting',contentType:'image/webp'}));
  await page.addInitScript(() => {
    localStorage.setItem('bloombound-settings', JSON.stringify({quality:'economy', reducedMotion:true, muted:true}));
    localStorage.setItem('bloombound-save', JSON.stringify({version:6, journey:{groveMilestone:'gardens', firstBloomComplete:true}}));
  });
  await openGame(page, '/');
  await page.getByRole('button',{name:'Continue journey'}).click();
  await page.keyboard.press('f');
  await expect(page.locator('.hud-prompt')).toContainText('Step through',{timeout:60_000});
  await page.locator('.hud-help-toggle').click();
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  const quality = page.locator('[data-setting="quality"]');
  expect([...crossings]).toEqual(['/crossings/sunken_garden.webp']);
  await quality.selectOption('low');
  await expect(quality).toHaveValue('low');
  expect(downloads).toEqual([]);
  await quality.selectOption('high');
  await expect.poll(() => downloads.filter(d => d.endsWith('.webp')).sort(), {timeout:25_000}).toEqual(hubArt);
  await page.locator('.hud-guide-close').click();
  await page.keyboard.press('e');
  await expect(page.locator('.hud-region')).toHaveText('Sunken Garden',{timeout:40_000});
  await expect(page.locator('.portal-passage')).toHaveCount(0,{timeout:30_000});
  expect(downloads.filter(d => d.endsWith('.webp')).sort()).toEqual([...hubArt,
    '/high/sunken_garden-vista.webp','/high/sunken_garden-floor.webp','/high/leaves.webp','/high/riverbed.webp','/high/ripple.webp'].sort());
  await page.locator('.hud-help-toggle').click();
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  await quality.selectOption('auto');
  await expect(quality).toHaveValue('auto');
  expect(errors).toEqual([]);
});
