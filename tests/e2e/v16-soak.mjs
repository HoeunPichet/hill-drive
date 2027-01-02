/**
 * Forks on a slow processor, and what is left after many runs: node tests/e2e/v16-soak.mjs [fork|race|races|runs ...]
 * `fork` slows the processor four times and takes each road. `runs` starts, leaves, and restarts runs and reads the memory.
 */
import { chromium } from '@playwright/test';

const URL = process.env.URL ?? 'http://127.0.0.1:4173/?debug=1';
const wanted = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const errors = [];
const live = (page) => page.evaluate(() => window.__SR);
const at = (list, q) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * q)] ?? 0;

async function start(throttle = 1, mobile = false) {
  const context = await browser.newContext(mobile ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.addInitScript(() => {
    window.__work = [];
    const original = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => original((time) => {
      const from = performance.now();
      callback(time);
      window.__work.push(performance.now() - from);
    });
  });
  await page.goto(URL);
  await page.getByTestId('main-menu').waitFor();
  if (throttle > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: throttle });
  return page;
}

const jobs = {
  async fork() {
    for (const key of ['1', '2', '3']) {
      const page = await start(4, true);
      await page.getByTestId('start-run').click();
      await page.getByTestId('play-mode-adventure').click();
      await page.getByTestId('play-start').click();
      await page.waitForFunction(() => (window.__SR?.elapsed ?? 0) > 0.1, null, { timeout: 30_000 });
      await page.keyboard.down('w');
      await page.waitForFunction(() => window.__SR.x > 236, null, { timeout: 40_000 });
      const before = await page.evaluate(() => window.__work.splice(0));
      await page.keyboard.press(key);
      await page.waitForFunction(() => window.__SR.x > 420, null, { timeout: 30_000 });
      const after = await page.evaluate(() => window.__work.splice(0));
      console.log(`road ${key}, processor 4 times slower | before the fork median ${at(before, 0.5).toFixed(1)} p95 ${at(before, 0.95).toFixed(1)} ms | on the road median ${at(after, 0.5).toFixed(1)} p95 ${at(after, 0.95).toFixed(1)} worst ${at(after, 1).toFixed(1)} ms | ${(await live(page)).route}`);
      await page.context().close();
    }
  },
  /** A full field on a phone-sized page with a slow processor. */
  async race() {
    const page = await start(4, true);
    await page.getByTestId('start-run').click();
    await page.getByTestId('play-mode-race').click();
    await page.getByTestId('start-race').click();
    await page.waitForFunction(() => (window.__SR?.elapsed ?? 0) > 0.1, null, { timeout: 40_000 });
    await page.keyboard.down('w');
    await page.evaluate(() => window.__work.splice(0));
    await page.waitForTimeout(18_000);
    const work = await page.evaluate(() => window.__work.splice(0));
    console.log(`race, processor 4 times slower | median ${at(work, 0.5).toFixed(1)} p95 ${at(work, 0.95).toFixed(1)} worst ${at(work, 1).toFixed(1)} ms over ${work.length} frames | contacts ${(await live(page)).contactCount}`);
    await page.context().close();
  },
  /** One race after the other in the same page. */
  async races() {
    const page = await start();
    const seen = [];
    await page.getByTestId('start-run').click();
    await page.getByTestId('play-mode-race').click();
    await page.getByTestId('start-race').click();
    for (let i = 0; i < 8; i += 1) {
      await page.waitForFunction(() => (window.__SR?.elapsed ?? 9) < 2 && window.__SR.elapsed > 0.05, null, { timeout: 30_000 });
      await page.keyboard.down('w');
      await page.waitForTimeout(2500);
      await page.keyboard.up('w');
      seen.push(await page.evaluate(async () => { window.gc?.(); await new Promise((done) => setTimeout(done, 150)); window.gc?.(); return `${Math.round(performance.memory.usedJSHeapSize / 1e5) / 10}`; }));
      const geo = (await page.locator('body').innerText()).match(/Geo (\d+)\s+Tex (\d+)/)?.slice(1).join('/');
      seen[seen.length - 1] += ` (${geo})`;
      await page.keyboard.press('r');
      await page.getByTestId('restart-confirm').click();
    }
    console.log(`heap MB (geometries/textures) in 8 races restarted one after the other: ${seen.join(', ')}`);
  },
  async runs() {
    const page = await start();
    const heap = async () => page.evaluate(async () => {
      window.gc?.();
      await new Promise((done) => setTimeout(done, 200));
      window.gc?.();
      return Math.round(performance.memory.usedJSHeapSize / 1e5) / 10;
    });
    const seen = [];
    const geo = [];
    for (let i = 0; i < 14; i += 1) {
      await page.getByTestId('start-run').click();
      await page.getByTestId(i % 3 === 2 ? 'play-mode-race' : 'play-mode-adventure').click();
      await page.getByTestId(i % 3 === 2 ? 'start-race' : 'play-start').click();
      await page.getByTestId('hud').waitFor({ timeout: 20_000 });
      await page.keyboard.down('w');
      await page.waitForTimeout(1500);
      await page.keyboard.up('w');
      await page.getByTestId('pause-button').click();
      geo.push((await page.locator('body').innerText()).match(/Geo (\d+)\s+Tex (\d+)/)?.slice(1).join('/'));
      await page.getByTestId('return-menu').click();
      await page.getByTestId('return-menu-confirm').click();
      await page.getByTestId('main-menu').waitFor();
      seen.push(await heap());
    }
    console.log(`heap in the menu after each of 14 runs, MB: ${seen.join(' ')}`);
    console.log(`geometries/textures while driving: ${geo.join(' ')}`);
  },
};
await Promise.all((wanted.length ? wanted : Object.keys(jobs)).map((name) => jobs[name]().catch((error) => errors.push(`${name}: ${error.message.slice(0, 300)}`))));
console.log(errors.length ? `PROBLEMS\n${[...new Set(errors)].join('\n')}` : 'no page errors');
await browser.close();
