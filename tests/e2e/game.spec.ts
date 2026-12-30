import { expect, test } from '@playwright/test';

test('starts from the menu and accepts driving input', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await page.getByTestId('start-run').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(800);
  await page.keyboard.up('KeyD');
  const distance = await page.getByTestId('hud-distance').innerText();
  expect(distance).toMatch(/m/);
});

test('pause, resume and restart keep the session alive', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('start-run').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('pause-button').click();
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await page.getByTestId('resume-button').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.getByTestId('pause-button').click();
  await page.getByTestId('restart-button').click();
  await expect(page.getByTestId('hud')).toBeVisible();
});

test('garage purchase and settings persist across reload', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();

  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('summit-rush', 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains('saves')) database.createObjectStore('saves');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(
        {
          version: 1,
          currency: 80,
          upgrades: { engine: 0, grip: 0, suspension: 0, fuel: 0 },
          unlockedVehicles: ['ridge-runner'],
          selectedVehicle: 'ridge-runner',
          bestDistance: 0,
          settings: { masterVolume: 0.7, mute: false, quality: 'low' },
          lastSettledRunId: null,
        },
        'slot-1',
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  });

  await page.reload();
  await page.getByTestId('open-garage').click();
  await expect(page.getByTestId('garage-currency')).toHaveText('80');
  await page.getByTestId('upgrade-engine').click();
  await expect(page.getByTestId('garage-currency')).not.toHaveText('80');
  await page.getByTestId('garage-back').click();
  await page.getByTestId('open-settings').click();
  await page.getByLabel('Mute').check();
  await page.reload();
  await page.getByTestId('open-garage').click();
  await expect(page.getByTestId('garage-screen')).toContainText('Level 1');
  await page.getByTestId('garage-back').click();
  await page.getByTestId('open-settings').click();
  await expect(page.getByLabel('Mute')).toBeChecked();
});
