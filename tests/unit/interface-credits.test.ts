import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
const read = (file: string) => readFileSync(file, 'utf8');
const about = read('credits.html');
test('standalone credits distinguish the original source from the current edition', () => {
  const roll = read('src/ui/PortalFarewellOverlay.ts');
  for (const text of [about, roll, read('README.md'), read('docs/credits.md'), read('docs/ai-usage.md')]) {
    expect(text).toContain('almost entirely reworked using OpenAI’s GPT-6.3 Astra');
  }
  for (const text of [about, roll, read('docs/credits.md')]) expect(text).toContain('Sarah, ElevenLabs v4');
  const [current, history] = about.split('id="history"');
  expect(current).toContain('Standalone game');
  expect(current).toContain('https://github.com/burconsult/Heart-Grove');
  expect(history).toContain('game jam');
  expect(history).toContain('Original Bloombound source on GitHub');
  expect(about).not.toMatch(/Bloombound,\.|hosted on/i);
  for (const text of [current, roll]) expect(text).not.toMatch(/game jam|github.com\/burconsult\/BloomBound/i);
});

test('credits retain the historical attribution and only link to shipped pages', () => {
  expect(about).toContain('Quaternius');
  for (const [, path] of about.matchAll(/href="\/([^"?#]+\.html)/g)) expect(read(path)).toBeTruthy();
});
