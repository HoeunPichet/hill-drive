import { chromium } from '@playwright/test';

const BASE = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(10000);
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

const report = { errors };
try {
  await page.goto(`${BASE}?perf=1`);
  await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
  await page.reload();
  await page.getByTestId('start-run').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  await page.keyboard.down('KeyD');
  const finished = await page.getByTestId('results-screen').waitFor({ timeout: 45000 }).then(() => true).catch(() => false);
  await page.keyboard.up('KeyD');
  report.resultsVisible = finished;
  report.heading = finished ? await page.getByTestId('results-screen').innerText() : await page.getByTestId('hud').innerText();
  if (!finished) throw new Error('results did not appear');
  await page.getByTestId('results-garage').click();
  await page.getByTestId('garage-screen').waitFor();
  report.liveInGarage = await page.getByTestId('game-canvas').getAttribute('data-engine-live');
  await page.getByTestId('garage-back').click();
  await page.getByTestId('results-screen').waitFor();
  report.liveBack = await page.getByTestId('game-canvas').getAttribute('data-engine-live');
  await page.getByTestId('results-retry').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  report.retryHud = await page.getByTestId('hud-distance').innerText();
} catch (error) {
  report.failed = String(error);
} finally {
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
}
