import { chromium } from '@playwright/test';

const BASE = process.env.MEASURE_URL ?? 'http://127.0.0.1:4173';

async function hud(page) {
  return page.evaluate(() => ({
    hidden: document.hidden,
    dist: document.querySelector('[data-testid="hud-distance"]')?.textContent ?? '',
    hud: document.querySelector('[data-testid="hud"]')?.innerText ?? '',
    overlay: document.querySelector('[data-testid="perf-overlay"]')?.innerText ?? '',
    results: document.querySelector('[data-testid="results-screen"]')?.innerText ?? '',
    menu: Boolean(document.querySelector('[data-testid="main-menu"]')),
    canvases: document.querySelectorAll('canvas').length,
    heap: performance.memory?.usedJSHeapSize ?? null,
  }));
}

const browser = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

const report = { errors, runs: [], lifecycle: {}, ui: {}, vehicles: [] };

try {
await page.goto(`${BASE}?perf=1`);
await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
await page.reload();
await page.getByTestId('main-menu').waitFor();

await page.getByTestId('start-run').click();
await page.getByTestId('hud').waitFor({ timeout: 20000 });
await page.keyboard.down('KeyD');
const samples = [];
for (let i = 0; i < 18; i += 1) {
  await page.waitForTimeout(1000);
  const snap = await hud(page);
  samples.push(snap);
  if (snap.results) break;
}
await page.keyboard.up('KeyD');
report.runs.push({ kind: 'fresh-adventure-hold-gas', samples });

if (await page.getByTestId('results-screen').isVisible().catch(() => false)) {
  const heapResults = await page.evaluate(() => performance.memory?.usedJSHeapSize ?? null);
  await page.getByRole('button', { name: 'Main menu' }).click();
  await page.getByTestId('main-menu').waitFor();
  await page.waitForTimeout(800);
  const afterMenu = await hud(page);
  report.lifecycle.resultsToMenu = {
    heapResults,
    afterMenu,
    gameCanvasOpacity: await page.evaluate(() => {
      const canvas = document.querySelector('[data-testid="game-canvas"]');
      return canvas ? getComputedStyle(canvas).opacity : null;
    }),
  };
} else {
  await page.getByTestId('pause-button').click();
  await page.getByRole('button', { name: 'Main menu' }).click();
  await page.getByTestId('main-menu').waitFor();
  report.lifecycle.abortedToMenu = await hud(page);
}

await page.getByTestId('open-garage').click();
await page.getByTestId('garage-screen').waitFor();
await page.waitForTimeout(1200);
report.ui.garageFromMenu = await hud(page);
await page.getByTestId('garage-back').click();
await page.getByTestId('main-menu').waitFor();

await page.setViewportSize({ width: 360, height: 800 });
await page.getByTestId('open-garage').click();
await page.getByTestId('garage-screen').waitFor();
const unlock = page.getByRole('button', { name: 'Unlock' }).first();
report.ui.unlock360 = {
  visible: await unlock.isVisible().catch(() => false),
  box: await unlock.boundingBox().catch(() => null),
  viewport: { width: 360, height: 800 },
};
await page.getByTestId('garage-back').click();
await page.setViewportSize({ width: 1280, height: 720 });

await page.getByTestId('start-practice').click();
await page.getByTestId('hud').waitFor({ timeout: 20000 });
await page.keyboard.down('KeyD');
await page.waitForTimeout(1500);
await page.keyboard.up('KeyD');
await page.keyboard.down('KeyD');
await page.keyboard.down('KeyA');
await page.waitForTimeout(400);
await page.keyboard.up('KeyA');
await page.getByTestId('pause-button').click();
await page.getByTestId('pause-menu').waitFor();
await page.getByTestId('resume-button').click();
const afterResume = await hud(page);
await page.waitForTimeout(700);
const afterResumeLater = await hud(page);
report.lifecycle.stuckGasAfterPause = {
  afterResume,
  afterResumeLater,
  moved: afterResumeLater.dist !== afterResume.dist,
};
await page.keyboard.up('KeyD');

await page.getByTestId('pause-button').click();
await page.getByRole('button', { name: 'Main menu' }).click();
await page.getByTestId('main-menu').waitFor();
await page.waitForTimeout(500);
report.lifecycle.pauseToMenu = await hud(page);
} catch (error) {
  report.failed = String(error);
} finally {
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
}
