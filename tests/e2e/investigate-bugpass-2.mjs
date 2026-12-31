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

async function readSave(page) {
  return page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('summit-rush', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return new Promise((resolve, reject) => {
      const tx = db.transaction('saves', 'readonly');
      const request = tx.objectStore('saves').get('slot-1');
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    });
  });
}

const careerReadySave = {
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
    medals: { 'intro-ridge': 'bronze', 'intro-distance': 'bronze', 'intro-clock': 'bronze' },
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
};

const browser = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(10000);
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

const report = { errors };

try {
  log('dune-regression');
  await page.goto(`${BASE}?perf=1`);
  await writeSave(page, careerReadySave);
  await page.reload();
  await page.getByTestId('main-menu').waitFor();
  await page.getByTestId('open-career').click();
  await page.getByTestId('career-intro-dunes').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(2500);
  await page.keyboard.up('KeyD');
  report.duneDrive = await page.getByTestId('hud').innerText();
  await page.getByTestId('pause-button').click();
  await page.getByRole('button', { name: 'Career' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('main-menu').waitFor();
  const after = await readSave(page);
  report.afterDune = {
    unlockedBiomes: after?.unlockedBiomes,
    selectedBiome: after?.selectedBiome,
    selectedMode: after?.selectedMode,
    selectedChallenge: after?.selectedChallenge,
    menu: await page.getByTestId('main-menu').innerText(),
  };
  await page.getByTestId('open-maps').click();
  report.desertButton = await page.getByTestId('map-desert').innerText();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('start-run').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  report.playAfterFix = await page.getByTestId('hud').innerText();
  await page.getByTestId('pause-button').click();
  await page.getByRole('button', { name: 'Main menu' }).click();
  await page.getByTestId('main-menu').waitFor();

  log('fresh-daily-weekly');
  await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
  await page.reload();
  await page.getByTestId('main-menu').waitFor();
  report.freshDailyLine = (await page.getByTestId('main-menu').innerText()).split('\n').find((line) => line.startsWith('Daily:'));
  await page.getByTestId('open-career').click();
  await page.getByTestId('rotation-today').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(3000);
  await page.keyboard.up('KeyD');
  report.dailyHud = await page.getByTestId('hud').innerText();
  report.dailyResults = await page.getByTestId('results-screen').innerText().catch(() => '');
  if (await page.getByTestId('results-screen').isVisible().catch(() => false)) {
    await page.getByRole('button', { name: 'Main menu' }).click();
  } else {
    await page.getByTestId('pause-button').click();
    const leave = page.getByRole('button', { name: 'Career' });
    if (await leave.isVisible().catch(() => false)) await leave.click();
    else await page.getByRole('button', { name: 'Main menu' }).click();
    if (await page.getByTestId('career-screen').isVisible().catch(() => false)) {
      await page.getByRole('button', { name: 'Back' }).click();
    }
  }
  await page.getByTestId('main-menu').waitFor();

  log('reverse-and-coins');
  await page.getByTestId('start-run').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(1500);
  await page.keyboard.up('KeyA');
  report.reverseHud = await page.getByTestId('hud').innerText();
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(5000);
  await page.keyboard.up('KeyD');
  report.coinHud = await page.getByTestId('hud').innerText();
  report.overlay = await page.getByTestId('perf-overlay').innerText().catch(() => '');
  await page.keyboard.down('KeyD');
  await page.getByTestId('pause-button').click();
  await page.getByTestId('resume-button').click();
  await page.waitForTimeout(400);
  report.afterPauseHeldGas = await page.getByTestId('hud').innerText();
  await page.keyboard.up('KeyD');
  await page.getByTestId('pause-button').click();
  await page.getByRole('button', { name: 'Main menu' }).click();
  await page.getByTestId('main-menu').waitFor();

  log('garage-360');
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByTestId('open-garage').click();
  await page.getByTestId('garage-screen').waitFor();
  const unlock = page.getByRole('button', { name: 'Unlock' }).first();
  report.garage360 = {
    unlockVisibleBeforeScroll: await unlock.isVisible().catch(() => false),
    unlockBox: await unlock.boundingBox().catch(() => null),
  };
  await unlock.scrollIntoViewIfNeeded();
  report.garage360.afterScroll = await unlock.boundingBox();
} catch (error) {
  report.failed = String(error);
  log('failed', { error: String(error) });
} finally {
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
}
