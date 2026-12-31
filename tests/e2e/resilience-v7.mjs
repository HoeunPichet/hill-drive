import { chromium } from '@playwright/test';

const BASE = process.env.MEASURE_URL ?? 'http://127.0.0.1:4173';

async function hudDistance(page) {
  return page.getByTestId('hud-distance').innerText().catch(() => '');
}

const browser = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

const report = {
  base: BASE,
  visibility: {},
  resize: {},
  contextLoss: {},
  corruptSave: {},
  unavailableStorage: {},
  errors,
};

try {
await page.goto(`${BASE}${BASE.includes('?') ? '&' : '?'}perf=1`);
await page.evaluate(() => indexedDB.deleteDatabase('summit-rush'));
await page.reload();
await page.getByTestId('main-menu').waitFor();
await page.getByTestId('start-run').click();
await page.getByTestId('hud').waitFor({ timeout: 20000 });
await page.keyboard.down('KeyD');
await page.waitForTimeout(1200);
const beforeHide = await hudDistance(page);
await page.evaluate(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  document.dispatchEvent(new Event('visibilitychange'));
});
await page.waitForTimeout(900);
const hiddenDistance = await hudDistance(page);
await page.waitForTimeout(700);
const hiddenDistanceLater = await hudDistance(page);
await page.evaluate(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  document.dispatchEvent(new Event('visibilitychange'));
});
await page.keyboard.down('KeyD');
await page.waitForTimeout(1400);
const afterShow = await hudDistance(page);
await page.keyboard.up('KeyD');
report.visibility = {
  beforeHide,
  hiddenDistance,
  hiddenDistanceLater,
  afterShow,
  pausedWhileHidden: hiddenDistance === hiddenDistanceLater,
  resumedAfterShow: afterShow !== hiddenDistanceLater,
};

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
const portraitHud = await page.getByTestId('hud').isVisible();
const portraitPedals = await page.getByTestId('gas-pedal').isVisible();
await page.setViewportSize({ width: 1280, height: 720 });
await page.waitForTimeout(400);
const landscapeHud = await page.getByTestId('hud').isVisible();
report.resize = { portraitHud, portraitPedals, landscapeHud };

const lost = await page.evaluate(() => {
  const canvas = document.querySelector('canvas');
  const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
  const ext = gl?.getExtension('WEBGL_lose_context');
  if (!ext) return { supported: false };
  window.__srLoseExt = ext;
  ext.loseContext();
  return { supported: true };
});
await page.waitForTimeout(500);
const pauseAfterLoss = await page.getByTestId('pause-menu').isVisible().catch(() => false);
let restored = { supported: false };
if (lost.supported) {
  restored = await page.evaluate(() => {
    const ext = window.__srLoseExt;
    if (!ext) return { supported: false };
    ext.restoreContext();
    return { supported: true };
  });
  await page.waitForTimeout(800);
}
const hudAfterRestore = await page.getByTestId('hud').isVisible().catch(() => false);
const pauseAfterRestore = await page.getByTestId('pause-menu').isVisible().catch(() => false);
report.contextLoss = {
  lost,
  pauseAfterLoss,
  restored,
  hudAfterRestore,
  pauseAfterRestore,
};

await page.goto(BASE);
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
  await new Promise((resolve, reject) => {
    const tx = db.transaction('saves', 'readwrite');
    tx.objectStore('saves').put({ version: 5, currency: 'nope', unlockedVehicles: 12 }, 'slot-1');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
});
await page.reload();
await page.getByTestId('main-menu').waitFor({ timeout: 15000 });
const corruptMenu = await page.getByTestId('main-menu').isVisible();
await page.getByTestId('open-garage').click();
const corruptCurrency = await page.getByTestId('garage-currency').innerText();
report.corruptSave = { corruptMenu, corruptCurrency };

async function probeUnavailable(label, init) {
  const blocked = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const pageErrors = [];
  blocked.on('pageerror', (err) => pageErrors.push(String(err)));
  await blocked.addInitScript(init);
  await blocked.goto(BASE);
  const menu = await blocked.getByTestId('main-menu').waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
  const warning = await blocked.locator('text=Progress is stored in memory only').isVisible().catch(() => false);
  let hud = false;
  if (menu) {
    await blocked.getByTestId('start-run').click();
    hud = await blocked.getByTestId('hud').waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
  }
  await blocked.close();
  return { label, menu, warning, hud, pageErrors };
}

report.unavailableStorage = {
  missing: await probeUnavailable('missing', () => {
    Object.defineProperty(window, 'indexedDB', { configurable: true, value: undefined });
  }),
  openThrows: await probeUnavailable('openThrows', () => {
    const original = window.indexedDB;
    Object.defineProperty(window, 'indexedDB', {
      configurable: true,
      value: {
        open() {
          throw new Error('IndexedDB blocked');
        },
        deleteDatabase: original.deleteDatabase.bind(original),
      },
    });
  }),
  accessThrows: await probeUnavailable('accessThrows', () => {
    Object.defineProperty(window, 'indexedDB', {
      configurable: true,
      get() {
        throw new Error('IndexedDB blocked');
      },
    });
  }),
};

} catch (error) {
  report.errors.push(String(error));
  report.failed = true;
} finally {
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
}
