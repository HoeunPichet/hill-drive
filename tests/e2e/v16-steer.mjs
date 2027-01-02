/**
 * Drives steered races with the real keys and reports places, contact, and frame times:
 * node tests/e2e/v16-steer.mjs <vehicle> <difficulty> <driver: gas|skilled> [shots folder]
 * Environment: URL, MODE, BIOME, SEED, SECONDS, SIZE, SPECIAL=cargo:seed-run, ROUTE=risky|explore (steers there at a fork).
 */
import { chromium } from '@playwright/test';

const URL = process.env.URL ?? 'http://127.0.0.1:4173/?debug=1';
const [vehicleId = 'ridge-runner', difficulty = 'medium', driver = 'skilled', shots] = process.argv.slice(2);
const mode = process.env.MODE ?? (process.env.SPECIAL ? 'adventure' : 'race');
const biome = process.env.BIOME ?? 'countryside';
const limit = Number(process.env.SECONDS ?? 75);
const [width, height] = (process.env.SIZE ?? '1280x720').split('x').map(Number);
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
const problems = [];
page.on('pageerror', (error) => problems.push(error.message));
page.on('console', (message) => ['error', 'warning'].includes(message.type()) && !/GPU stall|GL Driver/.test(message.text()) && problems.push(message.text()));
await page.goto(URL);
await page.getByTestId('main-menu').waitFor();
await page.waitForTimeout(500);
await page.evaluate((wanted) => new Promise((done) => {
  const open = indexedDB.open('summit-rush');
  open.onsuccess = () => {
    const tx = open.result.transaction('saves', 'readwrite');
    const slot = tx.objectStore('saves');
    const query = slot.get('slot-1');
    query.onsuccess = () => {
      const save = query.result;
      Object.assign(save, { unlockedBiomes: ['countryside', 'desert', 'snow', 'jungle', 'volcanic'], selectedVehicle: wanted.vehicleId, selectedBiome: wanted.biome, selectedMode: wanted.mode, lastRaceSeed: wanted.seed, lastPlay: { mode: wanted.mode, biome: wanted.biome, vehicleId: wanted.vehicleId } });
      save.unlockedVehicles = [...new Set([...save.unlockedVehicles, wanted.vehicleId])];
      save.raceConfig = { ...save.raceConfig, difficulty: wanted.difficulty, biome: wanted.biome, vehicleId: wanted.vehicleId };
      save.settings = { ...save.settings, tutorialSeen: true, mute: true };
      slot.put(save, 'slot-1');
    };
    tx.oncomplete = () => { open.result.close(); done(); };
  };
}), { mode, vehicleId, biome, difficulty, seed: process.env.SEED ? Number(process.env.SEED) : null });
await page.goto(URL);
const [special, activity] = (process.env.SPECIAL ?? '').split(':');
if (special) {
  await page.getByTestId('start-run').click();
  await page.getByTestId(`play-${special}`).click();
  await page.getByTestId(`special-start-${activity}`).click();
} else await page.getByTestId('start-ride').click();
await page.waitForFunction(() => (window.__SR?.field?.length ?? 0) > 0, null, { timeout: 30_000 });
if (shots) await page.screenshot({ path: `${shots}/${vehicleId}-${special || mode}-grid.png` });
await page.waitForFunction(() => (window.__SR?.elapsed ?? 0) > 0.05, null, { timeout: 30_000 });
// The driver sits in the page and presses real keys, 30 times a second, from what the picture shows.
await page.evaluate(({ skilled, route }) => {
  const press = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
  const held = {};
  const key = (code, down) => { if (Boolean(held[code]) !== down) { held[code] = down; press(code, down); } };
  const log = (window.__LOG = { hits: 0, places: [], spins: 0, frames: [], maxSide: 0, passes: 0, lost: 0, routes: [] });
  let last = 0;
  let target = 0;
  const frame = (now) => { if (last) log.frames.push(now - last); last = now; requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
  window.__DRIVE = setInterval(() => {
    const s = window.__SR;
    if (!s?.field || s.ended) return;
    const me = s.field[0];
    log.hits = s.contactCount;
    log.maxSide = Math.max(log.maxSide, Math.abs(me.z));
    const place = 1 + s.field.slice(1).filter((item) => item.x > me.x).length;
    const before = log.places.at(-1);
    if (before && place < before) log.passes += 1;
    if (before && place > before) log.lost += 1;
    log.places.push(place);
    if (me.spin > 0 && !log.spinning) log.spins += 1;
    log.spinning = me.spin > 0;
    key('KeyW', true);
    if (!skilled) return;
    let best = Infinity;
    for (let i = -4; i <= 4; i += 1) {
      const at = s.road.ahead + (i / 4) * (s.road.half - 1);
      let cost = Math.abs(at - me.z) * 0.25 + Math.abs(at - s.road.ahead) * 0.1;
      for (const stone of s.stones) { const gap = stone.x - me.x; if (gap > 0 && gap < 32 && Math.abs(stone.z - at) < stone.radius + 1.3) cost += 8; }
      for (const other of s.field.slice(1)) { const gap = other.x - me.x; if (other.guard <= 0 && gap > -2.5 && gap < 16 && Math.abs(other.z - at) < 1.9) cost += 3; }
      if (cost < best) { best = cost; target = at; }
    }
    if (route && document.querySelector('[data-testid="fork-banner"]')) target = s.road.center + (route === 'risky' ? -1 : 1) * s.road.half * 0.8;
    if (s.route && log.routes.at(-1) !== s.route) log.routes.push(s.route);
    const want = Math.atan2(target - me.z, Math.max(7, me.vx * 0.8)) - me.heading * 0.4;
    key('KeyA', want < -0.05);
    key('KeyD', want > 0.05);
  }, 33);
}, { skilled: driver === 'skilled', route: process.env.ROUTE ?? '' });
let shot = 0;
for (let t = 0; t < limit; t += 1) {
  await page.waitForTimeout(1000);
  if (shots && [3, 6, 10, 15, 21, 28].includes(t)) await page.screenshot({ path: `${shots}/${vehicleId}-${special || mode}-${(shot += 1)}.png` });
  if (await page.getByTestId('results-screen').isVisible()) break;
}
const out = await page.evaluate(() => ({ log: window.__LOG, sr: window.__SR }));
const frames = out.log.frames.sort((a, b) => a - b);
console.log(JSON.stringify({ mode, vehicleId, difficulty, driver, seed: out.sr.seed, x: Math.round(out.sr.x), time: Number(out.sr.elapsed.toFixed(1)), place: out.log.places.at(-1), passes: out.log.passes, lost: out.log.lost, hits: out.log.hits, routes: out.log.routes, ended: out.sr.ended, spins: out.log.spins, maxSide: Number(out.log.maxSide.toFixed(1)), revivals: out.sr.bots, p50: Number(frames[Math.floor(frames.length / 2)].toFixed(1)), p99: Number(frames[Math.floor(frames.length * 0.99)].toFixed(1)), problems: [...new Set(problems)].slice(0, 5) }));
await browser.close();
