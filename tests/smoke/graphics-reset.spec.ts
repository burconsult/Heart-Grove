import { expect, test } from '@playwright/test';
import { openGame } from './game';

test('a graphics reset preserves the canvas and leaves the replacement targets safe to release', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({width: 736, height: 480});
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', line => {
    if (line.type() === 'error' || /INVALID_OPERATION|INVALID_FRAMEBUFFER|Shader Error/.test(line.text())) {
      errors.push(line.text());
    }
  });
  await page.addInitScript(() => {
    localStorage.setItem('bloombound-settings', JSON.stringify({quality:'high', reducedMotion:true, muted:true}));
    localStorage.setItem('bloombound-save', JSON.stringify({version:6,
      journey:{groveMilestone:'gardens', firstBloomComplete:true}}));
  });
  await openGame(page,'/');
  const loaded = page.waitForResponse(r => r.url().endsWith('/high/hub-floor.webp'));
  await page.getByRole('button', {name:'Continue journey'}).click();
  await loaded;
  const canvas = page.locator('canvas[aria-label="Heart Grove garden"]');
  const handle = await canvas.elementHandle();
  expect(handle).toBeTruthy();
  const extension = await canvas.evaluateHandle(node =>
    (node as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context'));
  const check = async () => {
    const result = await canvas.evaluate(async (node, original) => {
      await new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
      const gl = (node as HTMLCanvasElement).getContext('webgl2')!;
      return [node === original,!gl.isContextLost(),gl.getError()];
    },handle);
    expect(result).toEqual([true,true,0]);
    expect(errors).toEqual([]);
  };
  await check();
  await extension.evaluate(api => api!.loseContext());
  const notice = page.getByText(/Graphics context lost/);
  await expect(notice).toBeVisible();
  await extension.evaluate(api => api!.restoreContext());
  await expect(notice).toHaveCount(0,{timeout:30_000});
  await check();
  // A new frame alone would miss stale targets. Dispose the HDR pipeline
  // by switching quality and then build it again on the restored device.
  await page.locator('.hud-help-toggle').click();
  await page.getByRole('button', {name:'Settings', exact:true}).click();
  const quality = page.locator('[data-setting="quality"]');
  await expect(quality).toHaveValue('high');
  for (const value of ['economy','high']) {
    await quality.selectOption(value);
    await check();
  }
  await extension.dispose();
  await handle?.dispose();
});
