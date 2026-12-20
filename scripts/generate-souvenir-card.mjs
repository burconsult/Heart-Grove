import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const { values } = parseArgs({
  options: {
    name: { type: 'string', default: 'Gardener' },
    achievement: { type: 'string', default: 'Gardener of the four gates' },
    phrase: { type: 'string', default: 'Whenever you come back, this gate will know your step.' },
    outDir: { type: 'string', default: '.generated' },
    out: { type: 'string' },
  },
});
if (values.out && !values.out.toLowerCase().endsWith('.png')) {
  throw new Error('The keepsake is a PNG. Use a filename ending in .png.');
}

const server = await createServer({
  configFile: false,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [{
    name: 'keepsake-sample',
    configureServer(server) {
      server.middlewares.use('/card-preview', (_request, response) => {
        response.setHeader('Content-Type', 'text/html');
        response.end(`<!DOCTYPE html><meta charset="utf-8"><title>Heart Grove keepsake</title>
          <link rel="stylesheet" href="/node_modules/@fontsource/cormorant-garamond/latin-600.css">
          <link rel="stylesheet" href="/node_modules/@fontsource/nunito-sans/latin-600.css">
          <button>Save keepsake</button>`);
      });
    },
  }],
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(new URL('/card-preview', server.resolvedUrls.local[0]).href);
  await page.evaluate(async ({ name, achievement, phrase }) => {
    const { prepareSouvenirCard, downloadSouvenirCard } = await import('/src/ui/SouvenirCard.ts');
    const { npcDefinitions, regionDefinitions, taskDefinitions } = await import('/src/content/index.ts');
    const { TOTAL_BLOOM_CHARMS } = await import('/src/content/layout/worldLayout.ts');
    const { CREATURE_CARE_GOAL } = await import('/src/content/journeyCounters.ts');
    await prepareSouvenirCard();
    const gardens = regionDefinitions.filter(region => region.tasks.length > 0).length;
    document.querySelector('button').onclick = () => downloadSouvenirCard({
      playerName: name, accentColor: '#d99aa1', achievement, phrase,
      worldsRestored: gardens, totalWorlds: gardens, actionsCompleted: taskDefinitions.length,
      totalActions: taskDefinitions.length, charmsCollected: TOTAL_BLOOM_CHARMS, totalCharms: TOTAL_BLOOM_CHARMS,
      guidesHeard: npcDefinitions.length, totalGuides: npcDefinitions.length,
      creatureCare: CREATURE_CARE_GOAL, totalCreatureCare: CREATURE_CARE_GOAL, completedAt: new Date(),
    });
  }, values);
  const result = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save keepsake' }).click();
  const download = await result;
  const destination = path.join(values.outDir, values.out ?? download.suggestedFilename());
  await mkdir(path.dirname(destination), { recursive: true });
  await download.saveAs(destination);
  console.log(`Keepsake written to ${destination}`);
} finally {
  await browser?.close();
  await server.close();
}
