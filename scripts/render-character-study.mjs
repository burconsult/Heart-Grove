import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  cacheDir: '.generated/vite-character-study',
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  optimizeDeps: { include: ['three'] },
});
let browser;
try {
  await server.listen();
  const { port } = server.httpServer.address();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', line => { if (line.type() === 'error') errors.push(line.text()); });
  await page.route('**/character-study', route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><html lang="en"><head><link rel="icon" href="data:,"></head><body></body></html>',
  }));
  await page.goto(`http://127.0.0.1:${port}/character-study`);
  const sheets = await page.evaluate(async () => {
    const { renderCharacterStudy } = await import('/scripts/lib/character-study.mjs');
    return renderCharacterStudy();
  });
  if (errors.length) throw new Error(errors.join('\n'));
  await mkdir('.generated', { recursive: true });
  for (const [name, data] of Object.entries(sheets)) {
    const path = `.generated/${name}.png`;
    await writeFile(path, Buffer.from(data.split(',')[1], 'base64'));
    console.log(path);
  }
} finally {
  await browser?.close();
  await server.close();
}
