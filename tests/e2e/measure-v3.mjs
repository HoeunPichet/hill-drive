import { chromium } from '@playwright/test';

const base = process.env.MEASURE_URL ?? 'http://127.0.0.1:4173';

async function sample(quality) {
  const browser = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(`${base}/?perf=1`);
  await page.evaluate(async (nextQuality) => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('summit-rush', 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains('saves')) database.createObjectStore('saves');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const save = {
      version: 3,
      currency: 0,
      upgrades: { engine: 0, grip: 0, suspension: 0, brakes: 0, fuel: 0 },
      unlockedVehicles: ['ridge-runner'],
      selectedVehicle: 'ridge-runner',
      bestDistance: 0,
      settings: {
        masterVolume: 0.7,
        musicVolume: 0.45,
        effectsVolume: 0.8,
        mute: true,
        quality: nextQuality,
        adaptiveQuality: false,
        cameraShake: true,
        reducedMotion: false,
        controlLayout: 'standard',
        touchScale: 1,
        tutorialSeen: true,
      },
      lastSettledRunId: null,
      selectedBiome: 'countryside',
      selectedMode: 'practice',
      unlockedBiomes: ['countryside'],
      cosmetics: { paint: 'stock', wheels: 'stock', unlockedPaints: ['stock'], unlockedWheels: ['stock'] },
      records: {},
      achievements: [],
      tuningPreset: 'balanced',
      selectedChallenge: null,
      career: { completed: [], medals: {}, best: {}, claimed: [] },
      mastery: {},
      ghosts: {},
      selectedRotationDate: null,
      rotationClaimed: [],
    };
    await new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(save, 'slot-1');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }, quality);
  await page.reload();
  await page.getByTestId('start-practice').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  await page.waitForTimeout(1200);
  const overlay = await page.getByTestId('perf-overlay').innerText();
  await browser.close();
  return overlay;
}

for (const quality of ['low', 'medium', 'high']) {
  const overlay = await sample(quality);
  console.log(`QUALITY ${quality}`);
  console.log(overlay);
}
