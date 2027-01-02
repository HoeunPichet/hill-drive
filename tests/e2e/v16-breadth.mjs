/**
 * Drives many vehicles, environments, and modes for a while in the real browser and reports what each did:
 * node tests/e2e/v16-breadth.mjs [seconds]
 */
import { chromium } from '@playwright/test';

const URL = process.env.URL ?? 'http://127.0.0.1:4173/?debug=1';
const seconds = Number(process.argv[2] ?? 14);
const VEHICLES = (process.env.VEHICLES ?? 'ridge-runner,summit-buggy,peak-hauler,dirt-bike,rally-car,electric-offroader').split(',');
const BIOMES = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
const MODES = ['adventure', 'challenge', 'time-trial', 'race'];
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const problems = [];
const jobs = VEHICLES.flatMap((vehicleId, v) => MODES.map((mode, m) => ({ vehicleId, mode, biome: BIOMES[(v + m) % 5], difficulty: ['easy', 'medium', 'hard'][(v + m) % 3] })));

async function worker() {
  const page = await (await browser.newContext({ viewport: { width: 900, height: 520 } })).newPage();
  let now = '';
  page.on('pageerror', (error) => problems.push(`${now}: ${error.message}`));
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && !/GPU stall|GL Driver/.test(message.text()) && problems.push(`${now}: ${message.text()}`));
  await page.goto(URL);
  await page.getByTestId('main-menu').waitFor();
  await page.waitForTimeout(500);
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    now = `${job.vehicleId} ${job.mode} ${job.biome}${job.mode === 'race' ? ` ${job.difficulty}` : ''}`;
    await page.evaluate((wanted) => new Promise((done) => {
      const open = indexedDB.open('summit-rush');
      open.onsuccess = () => {
        const tx = open.result.transaction('saves', 'readwrite');
        const slot = tx.objectStore('saves');
        const query = slot.get('slot-1');
        query.onsuccess = () => {
          const save = query.result;
          Object.assign(save, { unlockedBiomes: ['countryside', 'desert', 'snow', 'jungle', 'volcanic'], selectedVehicle: wanted.vehicleId, selectedBiome: wanted.biome, selectedMode: wanted.mode, lastPlay: { mode: wanted.mode, biome: wanted.biome, vehicleId: wanted.vehicleId } });
          save.unlockedVehicles = [...new Set([...save.unlockedVehicles, wanted.vehicleId])];
          save.raceConfig = { ...save.raceConfig, difficulty: wanted.difficulty };
          save.settings = { ...save.settings, tutorialSeen: true, mute: true };
          slot.put(save, 'slot-1');
        };
        tx.oncomplete = () => { open.result.close(); done(); };
      };
    }), job);
    await page.goto(URL);
    await page.getByTestId('start-ride').click();
    try {
      await page.waitForFunction(() => (window.__SR?.elapsed ?? 0) > 0.1, null, { timeout: 30_000 });
      await page.keyboard.down('w');
      await page.waitForTimeout(seconds * 1000);
      const live = await page.evaluate(() => window.__SR);
      const driven = await page.evaluate(() => new Promise((done) => { const open = indexedDB.open('summit-rush'); open.onsuccess = () => { const q = open.result.transaction('saves').objectStore('saves').get('slot-1'); q.onsuccess = () => { open.result.close(); done(q.result.selectedVehicle); }; }; }));
      if (driven !== job.vehicleId) problems.push(`${now}: drove the ${driven}`);
      const over = await page.getByTestId('results-screen').isVisible();
      await page.keyboard.up('w');
      console.log(`${now} | ${Math.round(live.x - 6)} m, ${live.elapsed.toFixed(1)} s${over ? ', run over' : ''}`);
      if (live.x < 40) problems.push(`${now}: only ${Math.round(live.x)} m`);
    } catch (error) {
      problems.push(`${now}: ${error.message.slice(0, 160)}`);
    }
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join('\n')}` : 'no errors or warnings');
await browser.close();
