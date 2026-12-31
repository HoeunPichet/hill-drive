import { chromium } from '@playwright/test';

const BASE = process.env.MEASURE_URL ?? 'http://127.0.0.1:4173';

function log(step, extra = {}) {
  console.error(JSON.stringify({ step, t: Date.now(), ...extra }));
}

async function writeSave(page, patch) {
  await page.evaluate(async (next) => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('summit-rush', 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains('saves')) database.createObjectStore('saves');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(next, 'slot-1');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }, patch);
}

async function leaveRun(page) {
  if (await page.getByTestId('results-screen').isVisible().catch(() => false)) {
    await page.getByRole('button', { name: 'Main menu' }).click({ timeout: 8000 });
  } else if (await page.getByTestId('hud').isVisible().catch(() => false)) {
    await page.getByTestId('pause-button').click({ timeout: 8000 });
    await page.getByRole('button', { name: 'Main menu' }).click({ timeout: 8000 });
  }
  await page.getByTestId('main-menu').waitFor({ timeout: 8000 });
}

const browser = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(8000);
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

const report = { errors, vehicles: [], biomes: [], ui: {}, lifecycle: {} };

try {
  log('goto');
  await page.goto(`${BASE}?perf=1`);
  await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
  await page.reload();
  await page.getByTestId('main-menu').waitFor();

  const baseSave = {
    version: 5,
    currency: 4000,
    upgrades: { engine: 0, grip: 0, suspension: 0, fuel: 0, brakes: 0 },
    unlockedVehicles: ['ridge-runner', 'summit-buggy', 'peak-hauler', 'rally-car', 'monster-truck'],
    selectedVehicle: 'ridge-runner',
    bestDistance: 800,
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
    selectedWeeklyKey: null,
    weeklyClaimed: [],
    stats: { bestFlips: 0, bestCleanLandings: 0, bestStuntChains: 0, totalRuns: 0 },
    customChallenges: [],
    selectedCustomId: null,
  };

  for (const vehicle of baseSave.unlockedVehicles) {
    log('vehicle-start', { vehicle });
    await writeSave(page, { ...baseSave, selectedVehicle: vehicle });
    await page.reload();
    await page.getByTestId('main-menu').waitFor();
    const menuText = await page.getByTestId('main-menu').innerText();
    await page.getByTestId('start-run').click();
    await page.getByTestId('hud').waitFor({ timeout: 20000 });
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(4000);
    await page.keyboard.up('KeyD');
    const entry = {
      vehicle,
      menuHasVehicle: menuText.includes(
        { 'ridge-runner': 'Trail Jeep', 'summit-buggy': 'Dune Buggy', 'peak-hauler': 'Rock Crawler', 'rally-car': 'Ridge Rally', 'monster-truck': 'Crag Hauler' }[vehicle],
      ),
      hud: await page.getByTestId('hud').innerText().catch(() => ''),
      results: await page.getByTestId('results-screen').innerText().catch(() => ''),
      overlay: await page.getByTestId('perf-overlay').innerText().catch(() => ''),
    };
    await leaveRun(page);
    entry.engineAfterMenu = await page.getByTestId('game-canvas').getAttribute('data-engine-live');
    report.vehicles.push(entry);
    log('vehicle-done', { vehicle, dist: entry.hud.split('\n')[0], results: Boolean(entry.results) });
  }

  for (const biome of baseSave.unlockedBiomes) {
    log('biome-start', { biome });
    await writeSave(page, { ...baseSave, selectedBiome: biome });
    await page.reload();
    await page.getByTestId('main-menu').waitFor();
    await page.getByTestId('start-run').click();
    await page.getByTestId('hud').waitFor({ timeout: 20000 });
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(3500);
    await page.keyboard.up('KeyD');
    const entry = {
      biome,
      menu: await page.getByTestId('hud').innerText().catch(() => ''),
      results: await page.getByTestId('results-screen').innerText().catch(() => ''),
      overlay: await page.getByTestId('perf-overlay').innerText().catch(() => ''),
    };
    await leaveRun(page);
    report.biomes.push(entry);
    log('biome-done', { biome });
  }

  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByTestId('open-garage').click();
  await page.getByTestId('garage-screen').waitFor();
  const select = page.getByRole('button', { name: 'Select' }).first();
  await select.scrollIntoViewIfNeeded();
  report.ui.garage360 = { selectVisible: await select.isVisible(), box: await select.boundingBox() };
  await page.getByTestId('garage-back').click();

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByTestId('start-run').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  for (let i = 0; i < 8; i += 1) {
    await page.getByTestId('pause-button').click();
    await page.getByTestId('restart-button').click();
    await page.getByTestId('restart-confirm').click();
    await page.getByTestId('hud').waitFor();
  }
  report.lifecycle.rapidRestarts = {
    hud: await page.getByTestId('hud').innerText(),
    live: await page.getByTestId('game-canvas').getAttribute('data-engine-live'),
  };
} catch (error) {
  report.failed = String(error);
  log('failed', { error: String(error) });
} finally {
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
}
