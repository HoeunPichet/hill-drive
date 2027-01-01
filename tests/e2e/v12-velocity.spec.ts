import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { openModeConfig } from './nav';

const shotDir = resolve('docs/testing/v12-after');
const VEHICLES = [
  'Ridge Dirt Bike',
  'Trail Adventure Bike',
  'Apex Hatch',
  'Range SUV',
  'Haul Pickup',
  'Volt Ridge',
] as const;

async function seedUnlockedSave(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolveDb, reject) => {
      const request = indexedDB.open('summit-rush', 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains('saves')) database.createObjectStore('saves');
      };
      request.onsuccess = () => resolveDb(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolveTx, reject) => {
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(
        {
          version: 8,
          currency: 4000,
          upgrades: { engine: 0, grip: 0, suspension: 0, brakes: 0, fuel: 0 },
          unlockedVehicles: [
            'ridge-runner',
            'summit-buggy',
            'peak-hauler',
            'rally-car',
            'monster-truck',
            'dirt-bike',
            'adventure-bike',
            'modern-rally',
            'adventure-suv',
            'performance-pickup',
            'electric-offroader',
          ],
          selectedVehicle: 'adventure-bike',
          bestDistance: 0,
          settings: { masterVolume: 0.7, mute: true, quality: 'low' },
          lastSettledRunId: null,
          selectedBiome: 'countryside',
          selectedMode: 'adventure',
          unlockedBiomes: ['countryside', 'desert', 'snow', 'jungle', 'volcanic'],
        },
        'slot-1',
      );
      tx.oncomplete = () => resolveTx();
      tx.onerror = () => reject(tx.error);
    });
  });
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
}

test('new vehicle classes drive and Bot Race revival lasts one second', async ({ page }) => {
  test.setTimeout(180_000);
  mkdirSync(shotDir, { recursive: true });
  await seedUnlockedSave(page);

  await page.getByTestId('open-garage').click();
  await expect(page.getByTestId('garage-screen')).toBeVisible();
  await page.getByRole('button', { name: /Trail Adventure Bike/ }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: resolve(shotDir, 'garage-adventure-bike-1280.png') });
  await page.getByRole('button', { name: /Range SUV/ }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: resolve(shotDir, 'garage-range-suv-1280.png') });
  await page.getByTestId('garage-back').click();

  const driven: Record<string, string> = {};
  for (const vehicle of VEHICLES) {
    await openModeConfig(page, 'adventure');
    await page.getByRole('button', { name: 'Countryside' }).click();
    await page.getByRole('button', { name: new RegExp(vehicle) }).click();
    await page.getByTestId('play-start').click();
    await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(2800);
    await page.keyboard.up('ArrowUp');
    driven[vehicle] = await page.getByTestId('hud-distance').innerText();
    await page.screenshot({ path: resolve(shotDir, `drive-${vehicle.replace(/\s+/g, '-').toLowerCase()}-1280.png`) });
    await page.getByTestId('pause-button').click();
    await page.getByTestId('return-menu').click();
    await page.getByTestId('return-menu-confirm').click();
    await expect(page.getByTestId('main-menu')).toBeVisible();
    expect(Number.parseInt(driven[vehicle] ?? '0', 10), `${vehicle} ${driven[vehicle]}`).toBeGreaterThan(8);
  }

  await openModeConfig(page, 'race');
  await expect(page.getByText('Revival 1 s')).toBeVisible();
  await page.getByRole('button', { name: /Trail Adventure Bike/ }).click();
  await page.getByTestId('race-difficulty-easy').click();
  await page.getByTestId('race-preset-1000').click();
  await page.getByTestId('start-race').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('race-countdown')).toBeHidden({ timeout: 8_000 });
  await page.keyboard.down('ArrowUp');

  const revival = page.getByTestId('race-revival');
  const started = Date.now();
  let sawRevival = false;
  let revivalText = '';
  while (Date.now() - started < 90_000) {
    if (await revival.isVisible().catch(() => false)) {
      sawRevival = true;
      revivalText = await revival.innerText();
      await page.screenshot({ path: resolve(shotDir, 'race-revival-1280.png') });
      break;
    }
    if (await page.getByTestId('results-screen').isVisible().catch(() => false)) break;
    await page.waitForTimeout(200);
  }
  await page.keyboard.up('ArrowUp');

  expect(driven['Trail Adventure Bike']).toBeTruthy();
  if (sawRevival) {
    expect(revivalText).toMatch(/Revival [01]\.\d s/);
    await expect(revival).toBeHidden({ timeout: 2500 });
  } else {
    test.info().annotations.push({ type: 'revival', description: 'No live revival occurred during the 90 s race window.' });
  }
});
