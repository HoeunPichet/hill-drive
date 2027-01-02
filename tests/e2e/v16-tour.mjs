/**
 * V16 tour: opens every new surface, drives each road of a fork, and writes screenshots plus what the page logged.
 * Run with a preview on 4173: node tests/e2e/v16-tour.mjs [menus|roads|results|mobile|secrets|replay|duel|camp ...] [--out dir]
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'docs/testing/v16';
const parts = args.filter((item, i) => !item.startsWith('--') && args[i - 1] !== '--out');
mkdirSync(out, { recursive: true });
const URL = process.env.URL ?? 'http://127.0.0.1:4173/?debug=1';
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];

async function open(size = { width: 1280, height: 720 }, options = {}) {
  const context = await browser.newContext({ viewport: size, ...options });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(URL);
  await page.getByTestId('main-menu').waitFor();
  return page;
}
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` });
const state = (page) => page.evaluate(() => window.__SR);

/** Drives by looking at the live state: gas uphill, off the gas before a drop, brake to lower the nose. */
async function drive(page, until, maxSeconds = 90, onTick = async () => {}) {
  const end = Date.now() + maxSeconds * 1000;
  let held = '';
  // Keys pressed while the course is still loading are dropped with it.
  await page.waitForFunction(() => (window.__SR?.elapsed ?? 0) > 0.1, null, { timeout: 20_000 });
  while (Date.now() < end) {
    const s = await state(page);
    if (await page.getByTestId('results-screen').isVisible().catch(() => false)) return { ended: true, s };
    if (s && until(s)) break;
    const want = s && s.grounded === false && (s.pitch ?? 0) > 0.25 ? 'a' : 'd';
    if (want !== held) {
      if (held) await page.keyboard.up(held);
      await page.keyboard.down(want);
      held = want;
    }
    await onTick(s);
    await page.waitForTimeout(60);
  }
  if (held) await page.keyboard.up(held);
  return { ended: false, s: await state(page) };
}

/** Changes the stored save, then loads the page again with it. */
async function seedSave(page, change) {
  await page.getByTestId('onboarding-dismiss').click().catch(() => {});
  await page.waitForTimeout(600);
  await page.evaluate((text) => new Promise((done) => {
    const open = indexedDB.open('summit-rush');
    open.onsuccess = () => {
      const tx = open.result.transaction('saves', 'readwrite');
      const slot = tx.objectStore('saves');
      const query = slot.get('slot-1');
      query.onsuccess = () => slot.put(new Function('save', text)(query.result), 'slot-1');
      tx.oncomplete = () => { open.result.close(); done(); };
    };
  }), `${change}; save.settings.tutorialSeen = true; return save;`);
  await page.reload();
  await page.getByTestId('main-menu').waitFor();
}

const tours = {
  async secrets() {
    await Promise.all([['countryside', 15844813, 505], ['desert', 7925482, 503]].map(async ([biome, before, x]) => {
      const page = await open({ width: 1120, height: 640 });
      await seedSave(page, `save.unlockedBiomes = ['countryside', 'desert']; save.lastPlay = { mode: 'adventure', biome: '${biome}', vehicleId: 'ridge-runner' }; save.selectedBiome = '${biome}'; save.joy.lastAdventureSeed = ${before}`);
      await page.getByTestId('start-run').click();
      await page.getByTestId('play-quick').click();
      await page.getByTestId('hud').waitFor({ timeout: 25_000 });
      await drive(page, (s) => s.x > 240, 60);
      await page.keyboard.press('3');
      await drive(page, (s) => s.x > x - 14, 50);
      await shot(page, `secret-${biome}-near`);
      await drive(page, (s) => s.x > x - 2, 20);
      await page.waitForTimeout(250);
      await shot(page, `secret-${biome}`);
      await page.context().close();
    }));
  },
  async replay() {
    const page = await open();
    await seedSave(page, "save.lastPlay = { mode: 'adventure', biome: 'countryside', vehicleId: 'ridge-runner' }; save.stats.totalRuns = 3");
    await page.getByTestId('start-run').click();
    await page.getByTestId('play-quick').click();
    await page.getByTestId('hud').waitFor({ timeout: 25_000 });
    await drive(page, () => false, 110);
    await page.getByTestId('results-screen').waitFor({ timeout: 30_000 });
    await page.screenshot({ path: `${out}/results-adventure.png` });
    const button = page.getByTestId('results-replay');
    if (await button.isVisible()) {
      await button.scrollIntoViewIfNeeded();
      await shot(page, 'results-replay-row');
      await button.click();
      for (const i of [1, 2, 3]) {
        await page.waitForTimeout(900);
        await shot(page, `replay-${i}`);
      }
      await page.getByTestId('replay-stop').click().catch(() => {});
      await page.getByTestId('results-screen').waitFor();
    } else console.log('no replay offered on this run');
    await page.getByTestId('results-screen').getByText(/menu/i).last().click().catch(() => {});
    if (await page.getByTestId('open-passport').isVisible()) {
      await page.getByTestId('open-passport').click();
      await page.screenshot({ path: `${out}/passport-after-run.png`, fullPage: true });
    }
  },
  async duel() {
    const page = await open();
    await seedSave(page, "save.legends.rivals = { 'bot-1': { points: 12, plan: 'steady', duels: 2, duelWins: 1 }, 'bot-2': { points: 34, plan: 'save', duels: 3, duelWins: 2 } }; save.legends.secrets = ['secret-countryside-0', 'secret-desert-1']");
    await page.getByTestId('open-passport').click();
    await page.getByTestId('passport-places').click();
    await page.screenshot({ path: `${out}/passport-places-found.png`, fullPage: true });
    await page.getByTestId('passport-rivals').click();
    await page.screenshot({ path: `${out}/passport-rivals-known.png`, fullPage: true });
    await page.getByTestId('duel-bot-2').click();
    await page.getByTestId('hud').waitFor({ timeout: 25_000 });
    await drive(page, (s) => s.x > 120, 40);
    await shot(page, 'duel-drive');
    await drive(page, () => false, 120);
    await page.getByTestId('results-screen').waitFor({ timeout: 30_000 }).catch(() => {});
    await shot(page, 'duel-results');
    await page.getByTestId('results-retry').click();
    await page.waitForFunction(() => window.__SR?.elapsed > 0.1 && window.__SR.x < 60, null, { timeout: 25_000 });
    console.log('after the rematch:', (await page.getByTestId('hud').innerText()).slice(0, 12).replace(/\n/g, ' '));
  },
  async camp() {
    const page = await open();
    await page.getByTestId('onboarding-dismiss').click();
    await page.getByTestId('start-run').click();
    await page.getByTestId('play-expedition').click();
    await page.getByTestId('expedition-start').click();
    await seedSave(page, 'save.joy.expedition.stageIndex = 1; Object.assign(save.legends.pack, { fuel: 0.5, wear: 0.7, camp: true })');
    await page.getByTestId('start-run').click();
    await page.getByTestId('play-expedition').click();
    await page.screenshot({ path: `${out}/expedition-camp.png`, fullPage: true });
    await page.getByTestId('expedition-route-safe').click();
    await page.getByTestId('hud').waitFor({ timeout: 25_000 });
    await drive(page, (s) => s.x > 60, 30);
    await shot(page, 'expedition-drive');
  },
  async menus() {
    const page = await open();
    await page.waitForTimeout(1200);
    await shot(page, 'menu');
    await page.getByTestId('start-run').click();
    await shot(page, 'hub-explore');
    await page.getByTestId('hub-tab-race').click();
    await shot(page, 'hub-race');
    await page.getByTestId('hub-tab-challenge').click();
    await shot(page, 'hub-challenge');
    await page.getByTestId('play-festival').click();
    await page.screenshot({ path: `${out}/festival.png`, fullPage: true });
    await page.locator('.sr-back').click();
    await page.getByTestId('open-passport').click();
    for (const tab of ['journal', 'places', 'rivals', 'workshop']) {
      await page.getByTestId(`passport-${tab}`).click();
      await shot(page, `passport-${tab}`);
    }
    await page.getByTestId('passport-back').click();
    await page.getByTestId('start-run').click();
    await page.getByTestId('play-expedition').click();
    await page.getByTestId('expedition-start').click();
    await shot(page, 'expedition');
  },
  async roads() {
    await Promise.all(['safe', 'risky', 'explore'].map(async (road) => {
      const page = await open();
      await page.getByTestId('start-run').click();
      await page.getByTestId('play-mode-adventure').click();
      await page.getByTestId('play-start').click();
      let asked = false;
      let parted = 0;
      const run = await drive(page, (s) => s.x > 800, 75, async (s) => {
        if (!asked && await page.getByTestId(`fork-${road}`).isVisible().catch(() => false)) {
          await shot(page, `fork-${road}`);
          await page.keyboard.press({ safe: '1', risky: '2', explore: '3' }[road]);
          asked = s.x;
        }
        if (asked && parted < 3 && s.x > asked + 95 + parted * 65) {
          parted += 1;
          await shot(page, `road-${road}-${parted}`);
        }
      });
      console.log(road, 'asked at', asked && Math.round(asked), 'end', Math.round(run.s?.x ?? 0), run.ended ? 'run over' : 'driving');
      if (run.ended) await page.screenshot({ path: `${out}/results-${road}.png` });
    }));
  },
  async results() {
    const page = await open();
    await page.getByTestId('start-ride').click();
    await drive(page, () => false, 55);
    await page.getByTestId('results-screen').waitFor({ timeout: 20_000 });
    await shot(page, 'results-first');
    await page.locator('.sr-dialog-scrim').evaluate((node) => node.scrollTo(0, node.scrollHeight));
    await shot(page, 'results-first-end');
    if (await page.getByTestId('results-replay').isVisible()) {
      await page.getByTestId('results-replay').click();
      await page.waitForTimeout(1500);
      await shot(page, 'replay');
      await page.getByTestId('replay-stop').click();
    }
  },
  async mobile() {
    const page = await open({ width: 390, height: 844 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    await page.waitForTimeout(800);
    await shot(page, 'menu-390');
    await page.getByTestId('open-passport').click();
    await shot(page, 'passport-390');
    await page.getByTestId('passport-back').click();
    await page.getByTestId('hub-race').click();
    await shot(page, 'hub-race-390');
  },
};
await Promise.all((parts.length ? parts : Object.keys(tours)).map(async (name) => tours[name]().catch((error) => errors.push(`${name}: ${error.message.slice(0, 400)}`))));
console.log(errors.length ? `PROBLEMS\n${[...new Set(errors)].join('\n')}` : 'no page errors');
await browser.close();
