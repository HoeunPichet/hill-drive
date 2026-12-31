import { chromium } from '@playwright/test';

const BASE = process.env.MEASURE_URL ?? 'http://127.0.0.1:4173';
const SOAK_MS = Number(process.env.SOAK_MS ?? 10 * 60 * 1000);
const RESTARTS = Number(process.env.RESTARTS ?? 20);

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

async function sampleFrames(page, ms) {
  return page.evaluate(async (duration) => {
    const samples = [];
    let last = performance.now();
    const start = last;
    await new Promise((resolve) => {
      const tick = (now) => {
        samples.push(now - last);
        last = now;
        if (now - start >= duration) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    samples.shift();
    return samples;
  }, ms);
}

async function readHud(page) {
  const distance = await page.getByTestId('hud-distance').innerText().catch(() => '');
  const overlay = await page.getByTestId('perf-overlay').innerText().catch(() => '');
  return { distance, overlay };
}

const browser = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

await page.goto(`${BASE}${BASE.includes('?') ? '&' : '?'}perf=1`);
await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
await page.reload();
await page.getByTestId('main-menu').waitFor();
await page.getByTestId('start-run').click();
await page.getByTestId('hud').waitFor({ timeout: 20000 });
await page.waitForTimeout(1500);
await page.keyboard.down('KeyD');
await page.waitForTimeout(1500);
const playFrames = await sampleFrames(page, 4000);
await page.keyboard.up('KeyD');
const playHud = await readHud(page);

const fps = playFrames.map((dt) => 1000 / Math.max(dt, 0.001));
const play = {
  frames: playFrames.length,
  fpsMean: fps.reduce((a, b) => a + b, 0) / Math.max(1, fps.length),
  frameP50: percentile(playFrames, 50),
  frameP95: percentile(playFrames, 95),
  frameP99: percentile(playFrames, 99),
  hud: playHud,
};

const restartMarks = [];
for (let i = 0; i < RESTARTS; i += 1) {
  await page.keyboard.up('KeyD');
  await page.getByTestId('pause-button').click();
  await page.getByTestId('restart-button').click();
  await page.getByTestId('restart-confirm').click();
  await page.getByTestId('hud').waitFor();
  await page.keyboard.down('KeyD');
  restartMarks.push(await page.evaluate(() => performance.memory?.usedJSHeapSize ?? null));
}

await page.keyboard.down('KeyD');
const soakStart = Date.now();
const soakSamples = [];
while (Date.now() - soakStart < SOAK_MS) {
  await page.waitForTimeout(15000);
  soakSamples.push({
    t: Date.now() - soakStart,
    heap: await page.evaluate(() => performance.memory?.usedJSHeapSize ?? null),
    hud: await readHud(page),
  });
  const paused = await page.getByTestId('pause-menu').isVisible().catch(() => false);
  const results = await page.getByTestId('results-screen').isVisible().catch(() => false);
    if (paused || results) {
    await page.keyboard.up('KeyD');
    if (results) {
      await page.getByTestId('results-retry').click();
    } else {
      await page.getByTestId('resume-button').click();
    }
    await page.getByTestId('hud').waitFor({ timeout: 20000 });
    await page.keyboard.down('KeyD');
  }
}
await page.keyboard.up('KeyD');

const report = {
  base: BASE,
  viewport: '1920x1080',
  play,
  restarts: RESTARTS,
  restartHeap: restartMarks,
  soakMs: SOAK_MS,
  soakSamples,
  errors,
};
console.log(JSON.stringify(report, null, 2));
await browser.close();
