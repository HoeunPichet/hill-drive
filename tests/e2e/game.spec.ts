import { expect, test } from '@playwright/test';
import { openModeConfig, startMode } from './nav';

test('starts from the menu and accepts driving input', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await startMode(page, 'adventure');
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(800);
  await page.keyboard.up('KeyD');
  const distance = await page.getByTestId('hud-distance').innerText();
  expect(distance).toMatch(/m/);
});

test('leaving a run disposes the gameplay engine', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('game-canvas')).toHaveAttribute('data-engine-live', 'false');
  await startMode(page, 'adventure');
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('game-canvas')).toHaveAttribute('data-engine-live', 'true');
  await page.getByTestId('pause-button').click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByLabel('Mute')).toBeVisible();
  await expect(page.getByTestId('game-canvas')).toHaveAttribute('data-engine-live', 'true');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await expect(page.getByTestId('game-canvas')).toHaveAttribute('data-engine-live', 'true');
  await page.getByTestId('resume-button').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.getByTestId('pause-button').click();
  await page.getByTestId('return-menu').click();
  await page.getByTestId('return-menu-confirm').click();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await expect(page.getByTestId('game-canvas')).toHaveAttribute('data-engine-live', 'false');
});

test('pause, resume and restart keep the session alive', async ({ page }) => {
  await page.goto('/');
  await startMode(page, 'adventure');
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
          currency: 300,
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
  await expect(page.getByTestId('garage-currency')).toHaveText('300');
  await page.getByTestId('garage-tab-upgrades').click();
  await page.getByTestId('upgrade-engine').click();
  await page.getByTestId('upgrade-confirm').click();
  await expect(page.getByTestId('garage-currency')).not.toHaveText('300');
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
  await page.getByTestId('garage-tab-upgrades').click();
  await expect(page.getByTestId('garage-screen')).toContainText('Level 1');
  await page.getByTestId('garage-back').click();
  await page.getByTestId('open-settings').click();
  await expect(page.getByLabel('Mute')).toBeChecked();
});

test('map select and settings extras are reachable', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('open-maps')).toHaveCount(0);
  await expect(page.getByTestId('open-race')).toHaveCount(0);
  await openModeConfig(page, 'adventure');
  await expect(page.getByTestId('map-countryside')).toBeVisible();
  await page.getByTestId('play-back').click();
  await page.getByTestId('play-mode-challenge').click();
  await expect(page.getByTestId('play-config')).toBeVisible();
  await page.getByTestId('play-back').click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('open-settings').click();
  await page.getByRole('button', { name: 'Controls' }).click();
  await expect(page.getByLabel('Camera shake')).toBeVisible();
  await expect(page.getByLabel('Reduced motion')).toBeVisible();
});

test('results garage returns to the same settled run', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-career').click();
  await page.getByTestId('career-intro-ridge').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.down('KeyD');
  await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 40_000 });
  await page.keyboard.up('KeyD');
  const award = await page.getByTestId('results-award').innerText();
  await page.getByTestId('results-garage').click();
  await expect(page.getByTestId('garage-screen')).toBeVisible();
  await expect(page.getByTestId('game-canvas')).toHaveAttribute('data-engine-live', 'true');
  await page.getByTestId('garage-back').click();
  await expect(page.getByTestId('results-screen')).toBeVisible();
  await expect(page.getByTestId('results-award')).toHaveText(award);
  await page.getByTestId('results-retry').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('hud-distance')).toHaveText('0 m');
});

test('starting Dune Gate does not unlock Desert for free play', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
  await page.reload();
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
          version: 5,
          currency: 200,
          upgrades: { engine: 0, grip: 0, suspension: 0, fuel: 0, brakes: 0 },
          unlockedVehicles: ['ridge-runner'],
          selectedVehicle: 'ridge-runner',
          bestDistance: 80,
          settings: {
            masterVolume: 0.7,
            mute: true,
            quality: 'low',
            musicVolume: 0.45,
            effectsVolume: 0.8,
            cameraShake: true,
            reducedMotion: false,
            controlLayout: 'standard',
            adaptiveQuality: false,
            touchScale: 1,
            tutorialSeen: true,
            tutorialSkipped: true,
          },
          lastSettledRunId: null,
          selectedBiome: 'countryside',
          selectedMode: 'adventure',
          unlockedBiomes: ['countryside'],
          cosmetics: { paint: 'stock', wheels: 'stock', unlockedPaints: ['stock'], unlockedWheels: ['stock'] },
          records: {},
          achievements: [],
          tuningPreset: 'balanced',
          selectedChallenge: null,
          career: {
            completed: ['intro-ridge', 'intro-distance', 'intro-clock'],
            medals: {},
            best: {},
            claimed: ['intro-ridge', 'intro-distance', 'intro-clock'],
          },
          mastery: { 'ridge-runner': { runs: 3, finishes: 2, bestDistance: 80 } },
          ghosts: {},
          selectedRotationDate: null,
          rotationClaimed: [],
          selectedWeeklyKey: null,
          weeklyClaimed: [],
          stats: { bestFlips: 0, bestCleanLandings: 0, bestStuntChains: 0, totalRuns: 3 },
          customChallenges: [],
          selectedCustomId: null,
        },
        'slot-1',
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  });
  await page.reload();
  await page.getByTestId('open-career').click();
  await page.getByTestId('career-intro-dunes').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('hud')).toContainText('Dune Gate');
  await page.getByTestId('pause-button').click();
  await page.getByRole('button', { name: 'Career' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await expect(page.getByTestId('main-menu')).toContainText('Countryside');
  await openModeConfig(page, 'adventure');
  await expect(page.getByTestId('map-desert')).toBeDisabled();
  await page.getByTestId('play-back').click();
  await page.getByRole('button', { name: 'Back' }).click();
  await startMode(page, 'adventure');
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('hud')).toContainText('Drive as far as you can');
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
  await startMode(page, 'practice');
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('hud')).toContainText('Practice');
  await expect(page.getByTestId('hud').locator('svg').first()).toBeVisible();
});

test('repeated menu starts keep WebGL available', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  for (let i = 0; i < 10; i += 1) {
    await startMode(page, 'adventure');
    await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
    await page.getByTestId('pause-button').click();
    await page.getByTestId('return-menu').click();
    await page.getByTestId('return-menu-confirm').click();
    await expect(page.getByTestId('main-menu')).toBeVisible();
    await expect(page.getByTestId('game-canvas')).toHaveAttribute('data-engine-live', 'false');
  }
});

test('bot race setup validates distance and starts a countdown', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await openModeConfig(page, 'race');
  await expect(page.getByTestId('race-setup')).toBeVisible();
  await page.getByTestId('race-distance').fill('800');
  await expect(page.getByTestId('race-distance-error')).toContainText('1000');
  await page.getByTestId('race-preset-1000').click();
  await page.getByTestId('race-difficulty-hard').click();
  await page.getByTestId('start-race').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('hud-place')).toBeVisible();
  await expect(page.getByTestId('race-countdown')).toBeVisible();
  await page.getByTestId('pause-button').click();
  await page.getByRole('button', { name: 'Race settings' }).click();
  await expect(page.getByTestId('race-setup')).toBeVisible();
  await expect(page.getByTestId('game-canvas')).toHaveAttribute('data-engine-live', 'false');
});

test('mobile viewport keeps pedals and menu usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await startMode(page, 'adventure');
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('gas-pedal')).toBeVisible();
  await expect(page.getByTestId('brake-pedal')).toBeVisible();
  await expect(page.getByTestId('rotate-hint')).toBeVisible();
});
