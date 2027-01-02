/**
 * Frame cost of one build on the same courses: node tests/e2e/v16-perf.mjs <url> [label]
 * It reports work on the main thread per frame and the time between frames. On a machine whose display is remote or has no
 * steady refresh, the time between frames says little, so a blank page is measured first as the best this host can do.
 */
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:4173/';
const label = process.argv[3] ?? url;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] ?? 0;

/** Counts the work inside every animation frame callback for some seconds. */
const probe = () => {
  const store = (window.__perf = { work: [], gaps: [] });
  const original = window.requestAnimationFrame.bind(window);
  let last = 0;
  window.requestAnimationFrame = (callback) => original((time) => {
    const start = performance.now();
    callback(time);
    store.work.push(performance.now() - start);
  });
  const tick = (time) => {
    if (last) store.gaps.push(time - last);
    last = time;
    original(tick);
  };
  original(tick);
};
const read = (page, ms) => page.evaluate(async (wait) => {
  window.__perf.work.length = 0;
  window.__perf.gaps.length = 0;
  await new Promise((done) => setTimeout(done, wait));
  return { work: [...window.__perf.work], gaps: [...window.__perf.gaps], heap: performance.memory?.usedJSHeapSize ?? 0 };
}, ms);
const line = (name, { work, gaps, heap }) => console.log(`${label} | ${name} | main thread median ${quantile(work, 0.5).toFixed(2)} ms, p95 ${quantile(work, 0.95).toFixed(2)} ms, worst ${Math.max(0, ...work).toFixed(1)} ms | frame gap median ${quantile(gaps, 0.5).toFixed(1)} ms, p95 ${quantile(gaps, 0.95).toFixed(1)} ms (${(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)).toFixed(0)} fps) | heap ${(heap / 1e6).toFixed(0)} MB`);

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(probe);
await page.goto('about:blank');
await page.evaluate(probe);
line('blank page', await read(page, 3000));
for (const mode of ['adventure', 'race']) {
  await page.goto(url);
  await page.getByTestId('main-menu').waitFor();
  await page.getByTestId('start-run').click();
  await page.getByTestId(`play-mode-${mode}`).click();
  await page.getByTestId(mode === 'race' ? 'start-race' : 'play-start').click();
  await page.getByTestId('hud').waitFor({ timeout: 20_000 });
  await page.waitForTimeout(mode === 'race' ? 4500 : 1000);
  await page.keyboard.down('w');
  await page.waitForTimeout(2000);
  line(mode, await read(page, 11_000));
  await page.keyboard.up('w');
}
await browser.close();
