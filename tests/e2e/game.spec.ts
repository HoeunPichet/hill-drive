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
  await page.getByTestId('restart-confirm').click();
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
  await page.getByTestId('upgrade-confirm').click();
  await expect(page.getByTestId('garage-currency')).not.toHaveText('80');
  await page.getByTestId('garage-back').click();
  await page.getByTestId('open-settings').click();
  await page.getByLabel('Mute').check();
  await expect.poll(async () => {
    return page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('summit-rush', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const raw = await new Promise<{ settings?: { mute?: boolean } } | undefined>((resolve, reject) => {
        const tx = db.transaction('saves', 'readonly');
        const request = tx.objectStore('saves').get('slot-1');
        request.onsuccess = () => resolve(request.result as { settings?: { mute?: boolean } } | undefined);
        request.onerror = () => reject(request.error);
      });
      return Boolean(raw?.settings?.mute);
    });
  }).toBe(true);
  await page.reload();
  await page.getByTestId('open-garage').click();
  await expect(page.getByTestId('garage-screen')).toContainText('Level 1');
  await page.getByTestId('garage-back').click();
  await page.getByTestId('open-settings').click();
  await expect(page.getByLabel('Mute')).toBeChecked();
});

test('map select and settings extras are reachable', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-maps').click();
  await expect(page.getByTestId('maps-screen')).toBeVisible();
  await expect(page.getByTestId('map-countryside')).toBeVisible();
  await page.getByTestId('mode-challenge').click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('open-settings').click();
  await expect(page.getByLabel('Camera shake')).toBeVisible();
  await expect(page.getByLabel('Reduced motion')).toBeVisible();
});

test('career, practice, records, and coin HUD icon are reachable', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-career').click();
  await expect(page.getByTestId('career-screen')).toBeVisible();
  await expect(page.getByTestId('career-intro-ridge')).toBeEnabled();
  await expect(page.getByTestId('rotation-today')).toBeVisible();
  await expect(page.getByTestId('weekly-current')).toBeVisible();
  await expect(page.getByTestId('custom-panel')).toBeVisible();
  await page.getByTestId('career-intro-ridge').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('hud')).toContainText('First Gate');
  await page.getByTestId('pause-button').click();
  await page.getByRole('button', { name: 'Career' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('open-records').click();
  await expect(page.getByTestId('records-screen')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('start-practice').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('hud')).toContainText('Practice');
  await expect(page.getByTestId('hud').locator('svg').first()).toBeVisible();
});

test('mobile viewport keeps pedals and menu usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await page.getByTestId('start-run').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('gas-pedal')).toBeVisible();
  await expect(page.getByTestId('brake-pedal')).toBeVisible();
  await expect(page.getByTestId('rotate-hint')).toBeVisible();
});
