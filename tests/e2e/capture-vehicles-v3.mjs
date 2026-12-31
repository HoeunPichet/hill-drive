import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const outDir = process.env.CAPTURE_DIR ?? 'docs/testing/v3-after';
const base = process.env.MEASURE_URL ?? 'http://127.0.0.1:4173';
mkdirSync(outDir, { recursive: true });

const vehicles = [
  ['ridge-runner', 'Trail Jeep'],
  ['summit-buggy', 'Dune Buggy'],
  ['peak-hauler', 'Rock Crawler'],
  ['rally-car', 'Ridge Rally'],
  ['monster-truck', 'Crag Hauler'],
];

const browser = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(`${base}/?perf=1&debug=1`);
await page.evaluate(async () => {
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
    currency: 2000,
    upgrades: { engine: 0, grip: 0, suspension: 0, brakes: 0, fuel: 0 },
    unlockedVehicles: ['ridge-runner', 'summit-buggy', 'peak-hauler', 'rally-car', 'monster-truck'],
    selectedVehicle: 'ridge-runner',
    bestDistance: 400,
    settings: {
      masterVolume: 0.7,
      musicVolume: 0.45,
      effectsVolume: 0.8,
      mute: true,
      quality: 'medium',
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
    unlockedBiomes: ['countryside', 'desert', 'snow', 'jungle', 'volcanic'],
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
});
await page.reload();
await page.getByTestId('open-garage').click();
await page.getByTestId('garage-preview').waitFor();
await page.waitForTimeout(900);

for (const [id, name] of vehicles) {
  const article = page.locator('article').filter({ hasText: name }).first();
  const btn = article.getByRole('button', { name: /Select|Selected/ });
  if (await btn.isEnabled()) await btn.click();
  await page.waitForTimeout(800);
  await page.getByTestId('garage-preview').screenshot({ path: `${outDir}/garage-${id}.png` });
  await page.screenshot({ path: `${outDir}/garage-screen-${id}.png` });
}

for (const [id, name] of vehicles) {
  await page.goto(`${base}/?perf=1&debug=1`);
  await page.getByTestId('open-garage').click();
  const article = page.locator('article').filter({ hasText: name }).first();
  const btn = article.getByRole('button', { name: /Select|Selected/ });
  if (await btn.isEnabled()) await btn.click();
  await page.waitForTimeout(300);
  await page.getByTestId('garage-back').click();
  await page.getByTestId('start-practice').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${outDir}/gameplay-${id}.png` });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${outDir}/gameplay-${id}-drive.png` });
  await page.keyboard.up('KeyD');
  if (id === 'ridge-runner') {
    const overlay = await page.getByTestId('perf-overlay').innerText();
    console.log(overlay);
  }
}

await browser.close();
