import { expect, test, type Page } from '@playwright/test';
import { freshPack } from '../../src/game/legends/state';
import { backToMenu } from './nav';
import { openWith, store } from './save';

interface Live { x: number; y: number; terrain: number; elapsed: number; route: string; seed: number }
const state = (page: Page) => page.evaluate(() => (window as unknown as { __SR: Live }).__SR);
const LEGENDS = { recentThemes: [], themeBests: {}, rivals: {}, pack: freshPack(), postcards: [], secrets: [], tools: [], tool: null, festival: [] };
const card = { id: 'run-1-big-air', kind: 'big-air', label: 'Big air', biome: 'countryside', vehicleId: 'ridge-runner', distance: 320, date: '2027-01-02', score: 312, kept: false, road: Array(32).fill(0), path: Array.from({ length: 32 }, (_, i) => Math.max(0, 30 - Math.abs(i - 16) * 3)) };

test('the five places of the menu lead somewhere and back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openWith(page, { lastPlay: { mode: 'adventure', biome: 'countryside', vehicleId: 'ridge-runner' } });
  for (const [id, section] of [['hub-race', 'race'], ['start-run', 'explore'], ['hub-challenge', 'challenge']] as const) {
    await page.getByTestId(id).click();
    await expect(page.locator(`#hub-${section}`)).toBeInViewport();
    await backToMenu(page);
  }
  await page.getByTestId('open-garage').click();
  await backToMenu(page);
  await page.getByTestId('open-passport').click();
  await expect(page.getByTestId('next-up')).toBeVisible();
  await page.getByTestId('passport-journal').focus();
  for (const tab of ['places', 'rivals', 'workshop']) {
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId(`passport-${tab}`)).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId(`passport-${tab}`)).toBeFocused();
  }
  await page.getByTestId('open-career').click();
  await page.locator('.sr-back').click();
  await expect(page.getByTestId('passport-screen')).toBeVisible();
  await backToMenu(page);
  expect(errors).toEqual([]);
});

test('a returning player still sees the whole menu', async ({ page }) => {
  await openWith(page, { lastPlay: { mode: 'adventure', biome: 'countryside', vehicleId: 'ridge-runner' } });
  await store(page, { stats: { ...(await store(page)).stats, totalRuns: 5 } });
  await page.reload();
  await expect(page.getByTestId('next-up')).toBeVisible();
  for (const size of [{ width: 1280, height: 720 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size);
    for (const id of ['start-ride', 'hub-festival', 'hub-race', 'start-run', 'hub-challenge', 'open-garage', 'open-passport', 'open-settings']) {
      await expect(page.getByTestId(id), `${id} at ${size.width}`).toBeInViewport({ ratio: 0.99 });
    }
    expect(await page.locator('.sr-menu-nav').evaluate((nav) => nav.scrollHeight - nav.clientHeight), `${size.width}`).toBeLessThanOrEqual(1);
  }
});

test('the three roads of one fork lie at different heights', async ({ browser }) => {
  test.setTimeout(120_000);
  const seed = 5376357;
  const heights = await Promise.all([1, 2, 3].map(async (pick) => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 640 } });
    const page = await context.newPage();
    await openWith(page, { lastPlay: { mode: 'adventure', biome: 'countryside', vehicleId: 'ridge-runner' } }, '/?debug=1');
    await page.evaluate((value) => { Math.random = () => value / 0xffffffff; }, seed);
    await page.getByTestId('start-run').click();
    await page.getByTestId('play-quick').click();
    await expect(page.getByTestId('hud')).toBeVisible({ timeout: 25_000 });
    await expect.poll(() => state(page).then((live) => live?.elapsed ?? 0)).toBeGreaterThan(0.1);
    await page.keyboard.down('KeyW');
    await expect(page.getByTestId('fork-banner')).toBeVisible({ timeout: 60_000 });
    await page.keyboard.press(`Digit${pick}`);
    await expect.poll(() => state(page).then((live) => live.x), { timeout: 40_000, intervals: [50] }).toBeGreaterThan(400);
    const live = await state(page);
    await context.close();
    return { seed: live.seed, route: live.route, gap: live.y - live.terrain, x: live.x, terrain: live.terrain };
  }));
  // Every vehicle drives on the road it picked and not on the trail under or above it.
  for (const item of heights) expect(item.gap, JSON.stringify(heights)).toBeGreaterThan(0);
  expect(new Set(heights.map((item) => item.seed)).size, JSON.stringify(heights)).toBe(1);
  expect(heights[1]!.terrain - heights[0]!.terrain, JSON.stringify(heights)).toBeGreaterThan(1.5);
  expect(heights[0]!.terrain - heights[2]!.terrain, JSON.stringify(heights)).toBeGreaterThan(1.2);
});

test('results suggest a next run, and Enter starts it', async ({ page }) => {
  test.setTimeout(120_000);
  await openWith(page, { lastPlay: { mode: 'challenge', biome: 'countryside', vehicleId: 'ridge-runner' } }, '/?debug=1');
  await page.getByTestId('start-ride').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 25_000 });
  await expect.poll(() => state(page).then((live) => live?.elapsed ?? 0)).toBeGreaterThan(0.1);
  await page.keyboard.down('KeyW');
  await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 70_000 });
  await page.keyboard.up('KeyW');
  await expect(page.getByTestId('results-coach')).toBeVisible();
  const next = page.getByTestId('next-up').getByRole('button');
  expect(await next.count()).toBeGreaterThanOrEqual(2);
  await expect(next.first()).toBeInViewport({ ratio: 0.99 });
  await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
  const started = Date.now();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('results-screen')).toBeHidden({ timeout: 10_000 });
  await expect(page.getByTestId('hud')).toBeVisible();
  expect(Date.now() - started).toBeLessThan(5_000);
});

test('an Expedition keeps its tank, its wear, and its camp job', async ({ page }) => {
  await openWith(page, {});
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-expedition').click();
  await page.getByTestId('expedition-start').click();
  await expect(page.getByTestId('pack-fuel')).toHaveText('100%');
  const save = await store(page);
  await store(page, { joy: { ...save.joy, expedition: { ...save.joy.expedition, stageIndex: 1 } }, legends: { ...save.legends, pack: { ...save.legends.pack, fuel: 0.5, wear: 0.7, camp: true } } });
  await page.reload();
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-expedition').click();
  await expect(page.getByTestId('pack-condition')).toHaveText('30%');
  await page.getByTestId('camp-repair').click();
  await expect(page.getByTestId('pack-condition')).toHaveText('90%');
  await expect(page.getByTestId('pack-kits')).toHaveText('1');
  await page.getByTestId('camp-refuel').click();
  await expect(page.getByTestId('pack-fuel')).toHaveText('100%');
  await expect(page.getByTestId('pack-kits')).toHaveText('0');
  await expect.poll(() => store(page).then((next) => next.legends.pack.kits)).toBe(0);
});

test('a known rival can be met alone', async ({ page }) => {
  await openWith(page, { legends: { ...LEGENDS, rivals: { 'bot-2': { points: 20, plan: 'save', duels: 0, duelWins: 0 } } } }, '/?debug=1');
  await page.getByTestId('open-passport').click();
  await page.getByTestId('passport-rivals').click();
  await expect(page.getByTestId('rival-bot-2')).toContainText('Saves it for the end');
  await expect(page.getByTestId('duel-bot-1')).toHaveCount(0);
  await page.getByTestId('duel-bot-2').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 25_000 });
  await expect(page.getByTestId('hud')).toContainText('/2');
  // The duel borrows one opponent and leaves the Bot Race setup alone.
  await expect.poll(() => store(page).then((save) => save.raceConfig.opponents)).toBe(3);
});

test('a tool is built once from relics, and a postcard can be kept', async ({ page }) => {
  await openWith(page, { legends: { ...LEGENDS, postcards: [card], secrets: ['secret-countryside-1'] } });
  const save = await store(page);
  await store(page, { uncharted: { ...save.uncharted, specials: { ...save.uncharted.specials, relics: ['relic-countryside-0', 'relic-countryside-1', 'relic-countryside-2'] } } });
  await page.reload();
  await page.getByTestId('open-passport').click();
  await page.getByTestId('postcard').getByRole('button').click();
  await expect(page.getByTestId('postcard').getByRole('button')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('passport-places').click();
  await expect(page.getByTestId('passport-screen')).toContainText('Number 7');
  await page.getByTestId('passport-workshop').click();
  await page.getByTestId('build-detector').click();
  await expect(page.getByTestId('carry-detector')).toContainText('On board');
  await expect.poll(() => store(page).then((next) => [next.legends.tool, next.legends.postcards[0]?.kept, next.uncharted.specials.relics.length])).toEqual(['detector', true, 3]);
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('the new pages fit a phone, and every control is big enough to touch', async ({ page }) => {
    await openWith(page, { legends: { ...LEGENDS, postcards: [card] } });
    const fits = async (name: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), name).toBeLessThanOrEqual(0);
      const small = await page.locator('main button:visible').evaluateAll((list) => list.filter((item) => item.getBoundingClientRect().height < 43.5).map((item) => item.textContent?.trim()));
      expect(small, name).toEqual([]);
    };
    await page.getByTestId('open-passport').tap();
    for (const tab of ['journal', 'places', 'rivals', 'workshop']) {
      await page.getByTestId(`passport-${tab}`).tap();
      await fits(tab);
    }
    await backToMenu(page);
    await page.getByTestId('hub-festival').tap();
    await fits('festival');
    await page.locator('.sr-back').tap();
    await page.getByTestId('hub-race').tap();
    await fits('hub');
    await page.getByTestId('play-expedition').tap();
    await page.getByTestId('expedition-start').tap();
    await fits('expedition');
  });
});

test('a V15 save keeps everything and gains the new parts', async ({ page }) => {
  await openWith(page, { unlockedVehicles: ['ridge-runner', 'dirt-bike'], selectedVehicle: 'dirt-bike' });
  await page.evaluate(() => new Promise<void>((resolve) => {
    const open = indexedDB.open('summit-rush');
    open.onsuccess = () => {
      const tx = open.result.transaction('saves', 'readwrite');
      const slot = tx.objectStore('saves');
      const query = slot.get('slot-1');
      query.onsuccess = () => {
        const old = { ...query.result, version: 10, currency: 4321 };
        delete old.legends;
        slot.put(old, 'slot-1');
      };
      tx.oncomplete = () => { open.result.close(); resolve(); };
    };
  }));
  await page.reload();
  await page.getByTestId('open-garage').click();
  await expect(page.locator('main.sr-screen')).toContainText(/4,?321/);
  await backToMenu(page);
  await page.getByTestId('open-passport').click();
  await expect(page.getByTestId('passport-screen')).toBeVisible();
  await backToMenu(page);
  await page.getByTestId('open-settings').click();
  await page.getByRole('checkbox').or(page.getByRole('switch')).first().click();
  await expect.poll(() => store(page).then((save) => [save.version, save.currency, save.selectedVehicle, save.unlockedVehicles.length, save.legends?.pack.kits])).toEqual([11, 4321, 'dirt-bike', 2, 1]);
});

test('the best moment of a run can be watched again, and leaves no trace in the save', async ({ page }) => {
  test.setTimeout(150_000);
  await openWith(page, { lastPlay: { mode: 'adventure', biome: 'countryside', vehicleId: 'ridge-runner' } }, '/?debug=1');
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-quick').click();
  await expect.poll(() => state(page).then((live) => live?.elapsed ?? 0), { timeout: 25_000 }).toBeGreaterThan(0.1);
  await page.keyboard.down('KeyW');
  await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 125_000 });
  await page.keyboard.up('KeyW');
  await expect(page.getByTestId('results-award')).not.toHaveText('0');
  const before = await store(page);
  await page.getByTestId('results-replay').click();
  await expect(page.getByTestId('replay-stop')).toBeVisible();
  await page.waitForTimeout(1200);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('replay-stop')).toHaveCount(0);
  await expect(page.getByTestId('results-heading')).toBeVisible();
  const after = await store(page);
  expect([after.currency, after.stats.totalRuns]).toEqual([before.currency, before.stats.totalRuns]);
});
