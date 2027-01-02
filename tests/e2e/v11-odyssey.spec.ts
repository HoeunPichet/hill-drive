import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const shotDir = resolve('docs/testing/v11-after');

test.beforeAll(() => {
  mkdirSync(shotDir, { recursive: true });
});

test('adventure hub reaches championship, garage collection, and play', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: resolve(shotDir, 'hub-1280.png') });

  await page.getByTestId('start-run').click();
  await page.getByTestId('play-championship').click();
  await expect(page.getByTestId('championship-screen')).toBeVisible();
  await expect(page.getByText('Blaze')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'championship-1280.png') });
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByTestId('main-menu')).toBeVisible();

  await page.getByTestId('open-garage').click();
  await expect(page.getByTestId('garage-screen')).toBeVisible();
  await page.getByTestId('garage-tab-collection').click();
  await expect(page.getByTestId('garage-collection')).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot({ path: resolve(shotDir, 'garage-collection-1280.png') });
  await page.getByTestId('garage-back').click();

  await page.getByTestId('hub-race').click();
  await page.getByTestId('play-mode-race').click();
  await expect(page.getByTestId('race-setup')).toBeVisible();
  await expect(page.getByText('Blaze')).toBeVisible();
  await page.getByTestId('play-back').click();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByTestId('main-menu')).toBeVisible();
});

test('championship series can finish three races and show standings', async ({ page }) => {
  test.setTimeout(420_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-championship').click();
  await page.getByTestId('championship-difficulty-easy').click();
  await page.getByTestId('championship-start').click();
  for (let race = 0; race < 3; race += 1) {
    await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('race-countdown')).toHaveCount(0, { timeout: 6_000 });
    await page.keyboard.down('KeyW');
    await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 140_000 });
    await page.keyboard.up('KeyW');
    await expect(page.getByTestId('race-podium')).toBeVisible();
    if (race < 2) await page.getByTestId('championship-next').click();
    else await page.getByTestId('championship-results').click();
  }
  await expect(page.getByTestId('championship-standings')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'championship-final-1280.png') });
});
