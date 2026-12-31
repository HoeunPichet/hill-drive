import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const out = 'docs/testing/v9-ui-after';
await mkdir(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto('http://127.0.0.1:4173/');
await page.getByTestId('main-menu').waitFor();
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/menu-1280.png` });

await page.getByTestId('open-race').click();
await page.getByTestId('race-setup').waitFor();
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/race-setup-1280.png` });
await page.getByRole('button', { name: 'Back' }).click();

await page.getByTestId('open-garage').click();
await page.getByTestId('garage-screen').waitFor();
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/garage-1280.png` });
await page.getByTestId('garage-tab-upgrades').click();
await page.screenshot({ path: `${out}/garage-upgrades-1280.png` });
await page.getByTestId('garage-back').click();

await page.getByTestId('open-maps').click();
await page.getByTestId('maps-screen').waitFor();
await page.screenshot({ path: `${out}/maps-1280.png` });
await page.getByRole('button', { name: 'Back' }).click();

await page.getByTestId('open-career').click();
await page.getByTestId('career-screen').waitFor();
await page.screenshot({ path: `${out}/career-1280.png` });
await page.getByRole('button', { name: 'Back' }).click();

await page.getByTestId('open-records').click();
await page.getByTestId('records-screen').waitFor();
await page.screenshot({ path: `${out}/records-1280.png` });
await page.getByRole('button', { name: 'Back' }).click();

await page.getByTestId('open-settings').click();
await page.getByTestId('settings-screen').waitFor();
await page.screenshot({ path: `${out}/settings-1280.png` });
await page.getByRole('button', { name: 'Back' }).click();

await page.getByTestId('start-run').click();
await page.getByTestId('hud').waitFor({ timeout: 20_000 });
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/hud-1280.png` });
await page.getByTestId('pause-button').click();
await page.getByTestId('pause-menu').waitFor();
await page.screenshot({ path: `${out}/pause-1280.png` });
await page.getByRole('button', { name: 'Main menu' }).click();

await page.setViewportSize({ width: 390, height: 844 });
await page.getByTestId('main-menu').waitFor();
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/menu-390.png` });
await page.getByTestId('open-race').click();
await page.getByTestId('race-setup').waitFor();
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/race-setup-390.png` });

await browser.close();
console.log('captured', out);
