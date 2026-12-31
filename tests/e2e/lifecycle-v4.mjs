import { chromium } from '@playwright/test';

const CYCLES = Number(process.env.CYCLES ?? 30);
const browser = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const heaps = [];
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));

await page.goto('http://127.0.0.1:4173/?perf=1');
await page.getByTestId('main-menu').waitFor();

for (let i = 0; i < CYCLES; i += 1) {
  await page.getByTestId('open-garage').click();
  await page.getByTestId('garage-screen').waitFor();
  await page.getByTestId('garage-back').click();
  await page.getByTestId('open-career').click();
  await page.getByTestId('career-intro-ridge').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyD');
  await page.getByTestId('pause-button').click();
  await page.getByTestId('restart-button').click();
  await page.getByTestId('restart-confirm').click();
  await page.getByTestId('hud').waitFor();
  await page.getByTestId('pause-button').click();
  await page.getByRole('button', { name: 'Career' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  heaps.push(await page.evaluate(() => performance.memory?.usedJSHeapSize ?? null));
}

console.log(JSON.stringify({ cycles: CYCLES, heaps, errors }, null, 2));
await browser.close();
