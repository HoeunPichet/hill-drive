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

async function leaveToMenu(page) {
  if (await page.getByTestId('results-screen').isVisible().catch(() => false)) {
    await page.getByRole('button', { name: 'Main menu' }).click({ timeout: 8000 });
  } else if (await page.getByTestId('pause-menu').isVisible().catch(() => false)) {
    const career = page.getByRole('button', { name: 'Career' });
    if (await career.isVisible().catch(() => false)) await career.click();
    else await page.getByRole('button', { name: 'Main menu' }).click();
    if (await page.getByTestId('career-screen').isVisible().catch(() => false)) {
      await page.getByRole('button', { name: 'Back' }).click();
    }
  } else if (await page.getByTestId('hud').isVisible().catch(() => false)) {
    await page.getByTestId('pause-button').click({ timeout: 8000 });
    const career = page.getByRole('button', { name: 'Career' });
    if (await career.isVisible().catch(() => false)) await career.click();
    else await page.getByRole('button', { name: 'Main menu' }).click();
    if (await page.getByTestId('career-screen').isVisible().catch(() => false)) {
      await page.getByRole('button', { name: 'Back' }).click();
    }
  }
  await page.getByTestId('main-menu').waitFor({ timeout: 8000 });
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
  log('fresh-menu');
  await page.goto(`${BASE}?perf=1`);
  await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
  await page.reload();
  await page.getByTestId('main-menu').waitFor();
  report.freshMenu = await page.getByTestId('main-menu').innerText();
  report.engineOnMenu = await page.getByTestId('game-canvas').getAttribute('data-engine-live');

  log('career-dune-unlock');
  await writeSave(page, careerReadySave);
  await page.reload();
  await page.getByTestId('main-menu').waitFor();
  await page.getByTestId('open-career').click();
  await page.getByTestId('career-intro-dunes').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  report.duneHud = await page.getByTestId('hud').innerText();
  await page.getByTestId('pause-button').click();
  await page.getByRole('button', { name: 'Career' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('main-menu').waitFor();
  const afterDuneStart = await readSave(page);
  report.afterDuneStart = {
    unlockedBiomes: afterDuneStart?.unlockedBiomes,
    selectedBiome: afterDuneStart?.selectedBiome,
    selectedMode: afterDuneStart?.selectedMode,
    selectedChallenge: afterDuneStart?.selectedChallenge,
    menu: await page.getByTestId('main-menu').innerText(),
    engineLive: await page.getByTestId('game-canvas').getAttribute('data-engine-live'),
  };
  await page.getByTestId('open-maps').click();
  report.desertButton = await page.getByTestId('map-desert').innerText();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('start-run').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  await page.waitForTimeout(600);
  report.playAfterDune = {
    hud: await page.getByTestId('hud').innerText(),
    menuWouldHaveBeen: report.afterDuneStart.menu,
  };
  await leaveToMenu(page);

  log('first-gate-results-garage');
  await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
  await page.reload();
  await page.getByTestId('main-menu').waitFor();
  await page.getByTestId('open-career').click();
  await page.getByTestId('career-intro-ridge').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  await page.keyboard.down('KeyD');
  const finished = await page.getByTestId('results-screen').waitFor({ timeout: 40000 }).then(() => true).catch(() => false);
  await page.keyboard.up('KeyD');
  report.firstGate = {
    finished,
    results: finished ? await page.getByTestId('results-screen').innerText() : await page.getByTestId('hud').innerText(),
  };
  if (finished) {
    const award = await page.getByTestId('results-award').innerText();
    const currency = await page.getByTestId('results-currency').innerText();
    await page.getByTestId('results-garage').click();
    await page.getByTestId('garage-screen').waitFor();
    report.garageFromResults = {
      live: await page.getByTestId('game-canvas').getAttribute('data-engine-live'),
      currency: await page.getByTestId('garage-currency').innerText(),
    };
    await page.getByTestId('garage-back').click();
    await page.getByTestId('results-screen').waitFor();
    report.backToResults = {
      live: await page.getByTestId('game-canvas').getAttribute('data-engine-live'),
      award: await page.getByTestId('results-award').innerText(),
      currency: await page.getByTestId('results-currency').innerText(),
      sameAward: award === (await page.getByTestId('results-award').innerText()),
      sameCurrency: currency === (await page.getByTestId('results-currency').innerText()),
    };
    await page.getByTestId('results-retry').click();
    await page.getByTestId('hud').waitFor({ timeout: 20000 });
    report.driveAgain = await page.getByTestId('hud-distance').innerText();
    await leaveToMenu(page);
    report.engineAfterLeave = await page.getByTestId('game-canvas').getAttribute('data-engine-live');
  }

  log('practice-unusual-input');
  await page.getByTestId('start-practice').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  await page.keyboard.down('KeyD');
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyA');
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(800);
  await page.keyboard.up('KeyA');
  report.practice = {
    hud: await page.getByTestId('hud').innerText(),
    results: await page.getByTestId('results-screen').innerText().catch(() => ''),
  };
  if (await page.getByTestId('hud').isVisible().catch(() => false)) {
    await page.getByTestId('pause-button').click();
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByLabel('Mute').waitFor();
    report.pauseSettingsLive = await page.getByTestId('game-canvas').getAttribute('data-engine-live');
    await page.getByRole('button', { name: 'Back' }).click();
    await page.getByTestId('pause-menu').waitFor();
    await page.getByTestId('resume-button').click();
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(700);
    await page.keyboard.up('KeyD');
    report.afterSettingsResume = await page.getByTestId('hud-distance').innerText();
    await leaveToMenu(page);
  }

  log('touch-and-idle-fuel');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId('start-run').click();
  await page.getByTestId('hud').waitFor({ timeout: 20000 });
  const fuelBefore = await page.getByTestId('hud-fuel').innerText();
  await page.waitForTimeout(2000);
  const fuelAfterIdle = await page.getByTestId('hud-fuel').innerText();
  const gas = page.getByTestId('gas-pedal');
  const box = await gas.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
  }
  await page.waitForTimeout(400);
  report.touch = {
    fuelBefore,
    fuelAfterIdle,
    hud: await page.getByTestId('hud').innerText(),
    hint: await page.getByTestId('rotate-hint').innerText().catch(() => ''),
  };
  await leaveToMenu(page);

  log('rapid-play-leave');
  await page.setViewportSize({ width: 1280, height: 720 });
  const canvases = [];
  for (let i = 0; i < 6; i += 1) {
    await page.getByTestId('start-run').click();
    await page.getByTestId('hud').waitFor({ timeout: 20000 });
    await page.getByTestId('pause-button').click();
    await page.getByRole('button', { name: 'Main menu' }).click();
    await page.getByTestId('main-menu').waitFor();
    canvases.push({
      i,
      live: await page.getByTestId('game-canvas').getAttribute('data-engine-live'),
      canvasCount: await page.locator('canvas').count(),
    });
  }
  report.rapidPlayLeave = canvases;
} catch (error) {
  report.failed = String(error);
  log('failed', { error: String(error) });
} finally {
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
}
