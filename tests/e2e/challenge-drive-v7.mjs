import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const log = (entry) => {
  writeFileSync('docs/testing/v7-challenge-drive.json', `${JSON.stringify(entry, null, 2)}\n`);
};

const browser = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(2000);
await page.goto('http://127.0.0.1:4173/?perf=1&v=7f', { waitUntil: 'domcontentloaded', timeout: 20000 });
await page.getByTestId('main-menu').waitFor({ timeout: 15000 });
await page.getByTestId('open-maps').click();
await page.getByTestId('mode-challenge').click();
await page.getByTestId('maps-start').click();
await page.getByTestId('hud').waitFor({ timeout: 20000 });
const startHud = await page.getByTestId('hud').innerText();
await page.keyboard.down('KeyD');
const samples = [];
for (let i = 0; i < 40; i += 1) {
  await page.waitForTimeout(1000);
  const results = await page.getByTestId('results-screen').innerText().catch(() => '');
  const hud = await page.getByTestId('hud').innerText().catch(() => '');
  const overlay = await page.getByTestId('perf-overlay').innerText().catch(() => '');
  samples.push({ t: i + 1, hud, overlay });
  log({ startHud, samples, resultsText: results || null });
  if (results) {
    await page.screenshot({ path: 'docs/testing/v7-after/v7-after-challenge-results-1280.png' });
    await browser.close();
    process.exit(0);
  }
}
await page.screenshot({ path: 'docs/testing/v7-after/v7-after-challenge-timeout-1280.png' });
log({ startHud, timeout: true, samples });
await browser.close();
