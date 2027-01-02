import { expect, test, type Page } from '@playwright/test';

type Change = Record<string, unknown>;
const ALL_BIOMES = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];

/** Reads the save, and writes a change into it first when one is given. */
async function store(page: Page, change?: Change): Promise<any> {
  return page.evaluate((patch) => new Promise((resolve, reject) => {
    const open = indexedDB.open('summit-rush');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction('saves', 'readwrite');
      const saves = transaction.objectStore('saves');
      const read = saves.get('slot-1');
      let save: any;
      read.onsuccess = () => {
        save = read.result;
        if (patch && save) {
          save = { ...save, ...patch, settings: { ...save.settings, ...(patch.settings as object) }, uncharted: { ...save.uncharted, ...(patch.uncharted as object) } };
          saves.put(save, 'slot-1');
        }
      };
      transaction.oncomplete = () => { open.result.close(); resolve(save); };
    };
  }), change ?? null);
}

const specials = (change: Change) => ({ uncharted: { specials: { bosses: {}, elimination: {}, stunt: {}, cargo: {}, relics: [], trips: {}, arcade: {}, ...change } } });

async function openWith(page: Page, patch: Change = {}, url = '/?debug=1') {
  await page.goto(url);
  const note = page.getByTestId('onboarding-dismiss');
  await expect(page.getByTestId('start-run')).toBeVisible();
  if (await note.isVisible()) await note.click();
  await expect.poll(() => store(page).then((save) => Boolean(save))).toBe(true);
  await store(page, { unlockedBiomes: ALL_BIOMES, ...patch, settings: { tutorialSeen: true, mute: true, ...(patch.settings as object) } });
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
}

async function startSpecial(page: Page, kind: string, id: string) {
  await page.getByTestId('start-run').click();
  await page.getByTestId(`play-${kind}`).click();
  await expect(page.getByTestId(`special-${kind}`)).toBeVisible();
  await page.getByTestId(`special-start-${id}`).click();
  await expect(page.getByTestId('special-hud')).toBeVisible({ timeout: 25_000 });
}

const state = (page: Page) => page.evaluate(() => (window as any).__SR);

/** Full gas and every Rush and item, until the result is on screen. */
async function driveToResult(page: Page, seconds: number) {
  await page.keyboard.down('KeyD');
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end && !(await page.getByTestId('results-screen').isVisible())) {
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(250);
  }
  await page.keyboard.up('KeyD');
  await expect(page.getByTestId('results-screen')).toBeVisible();
}

test('Boss Race: gates, result, record, and a rematch', async ({ page }) => {
  test.setTimeout(180_000);
  await openWith(page);
  const { records } = await store(page);
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-boss').click();
  await expect(page.getByTestId('special-start-mirage')).toBeDisabled();
  await page.getByTestId('special-start-drover').click();
  await expect(page.getByTestId('special-hud')).toContainText('Drover', { timeout: 25_000 });
  await expect(page.locator('.sr-race-chip')).toHaveCount(2);
  await expect(page.locator('.sr-race-chip', { hasText: 'Drover' })).toHaveCount(1);
  await driveToResult(page, 130);
  await expect(page.getByTestId('results-heading')).toHaveText(/You beat Drover|Drover wins this one/);
  const save = await store(page);
  const record = save.uncharted.specials.bosses.drover;
  expect(record.wins + record.losses).toBe(1);
  expect(save.raceStats.races).toBe(0);
  expect(save.records).toEqual(records);
  await page.getByTestId('results-retry').click();
  await expect(page.getByTestId('special-hud')).toContainText('Next gate at 250 m', { timeout: 25_000 });
});

test('Elimination Race: somebody goes out at each bell, and leaving a live race counts', async ({ page }) => {
  test.setTimeout(180_000);
  await openWith(page, specials({ elimination: { easy: { runs: 3, wins: 3, streak: 3, bestStreak: 3 } } }));
  await startSpecial(page, 'elimination', 'easy');
  await expect(page.getByTestId('special-hud')).toContainText('4 racers left');
  await driveToResult(page, 100);
  await expect(page.getByTestId('special-result')).toBeVisible();
  const after = (await store(page)).uncharted.specials.elimination.easy;
  expect(after.runs).toBe(4);
  await page.getByTestId('results-retry').click();
  await expect(page.getByTestId('special-hud')).toContainText('4 racers left', { timeout: 25_000 });
  const coins = (await store(page)).currency;
  await page.waitForTimeout(1500);
  await page.keyboard.press('Escape');
  await page.getByTestId('restart-button').click();
  await page.getByTestId('restart-confirm').click();
  await expect(page.getByTestId('special-hud')).toContainText('4 racers left', { timeout: 25_000 });
  const left = await store(page);
  expect(left.uncharted.specials.elimination.easy).toMatchObject({ runs: 5, streak: 0 });
  expect(left.currency).toBe(coins);
});

test('Stunt Arena: a flip scores, the clock pauses, and the best is kept', async ({ page }) => {
  test.setTimeout(160_000);
  await openWith(page);
  await startSpecial(page, 'stunt', 'meadow');
  await page.keyboard.down('KeyD');
  await expect.poll(async () => Number((await page.getByTestId('special-score').textContent())!.replace(/\D/g, '')), { timeout: 45_000 }).toBeGreaterThan(0);
  await page.keyboard.up('KeyD');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('resume-button')).toBeVisible();
  const clock = (await state(page)).elapsed;
  await page.waitForTimeout(1600);
  expect((await state(page)).elapsed).toBe(clock);
  await page.getByTestId('resume-button').click();
  await driveToResult(page, 90);
  expect((await store(page)).uncharted.specials.stunt.meadow.best).toBeGreaterThan(0);
  await page.getByTestId('results-special').click();
  await expect(page.getByTestId('special-best-meadow')).toContainText('points');
});

test('Cargo Delivery: a wreck costs load, and the delivery opens the next job', async ({ page }) => {
  test.setTimeout(160_000);
  await openWith(page);
  await startSpecial(page, 'cargo', 'seed-run');
  await expect(page.getByTestId('special-pips')).toHaveAttribute('data-have', '4');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(4000);
  const before = (await state(page)).x;
  await page.evaluate(() => (window as any).__SR_DROP());
  await expect(page.getByTestId('special-pips')).toHaveAttribute('data-have', '3', { timeout: 6000 });
  await expect.poll(async () => (await state(page)).x, { timeout: 8000 }).toBeGreaterThan(before - 20);
  await driveToResult(page, 110);
  await expect(page.getByTestId('results-heading')).toContainText('Delivered, grade');
  await page.getByTestId('results-special').click();
  await expect(page.getByTestId('special-start-greenhouse')).toBeEnabled();
  await page.reload();
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-cargo').click();
  await expect(page.getByTestId('special-best-seed-run')).toContainText('Grade');
});

test('Treasure Expedition: a stop on the spot digs a relic up, and it stays found after leaving', async ({ page }) => {
  test.setTimeout(120_000);
  await openWith(page);
  await startSpecial(page, 'treasure', 'desert');
  const pips = page.getByTestId('special-pips');
  const detail = page.getByTestId('special-detail');
  let pedal = '';
  const press = async (code: string) => { if (code === pedal) return; if (pedal) await page.keyboard.up(pedal); if (code) await page.keyboard.down(code); pedal = code; };
  const end = Date.now() + 70_000;
  while (Date.now() < end && (await pips.getAttribute('data-have')) === '0') {
    const text = (await detail.textContent()) ?? '';
    const { speed } = await state(page);
    if (/Digging/.test(text)) await press('');
    else if (/Right here/.test(text)) await press(speed > 0.8 ? 'KeyA' : '');
    else await press('KeyD');
    await page.waitForTimeout(40);
  }
  await press('');
  expect(Number(await pips.getAttribute('data-have'))).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await page.getByTestId('pause-activity').click();
  const relics = (await store(page)).uncharted.specials.relics;
  expect(relics.length).toBeGreaterThan(0);
  await expect(page.locator('.sr-relics .is-found')).toHaveCount(relics.length);
});

test('Arcade Run: checkpoints, an item in the slot, and its use by key', async ({ page }) => {
  test.setTimeout(120_000);
  await openWith(page);
  await startSpecial(page, 'arcade', 'countryside');
  const slot = page.getByTestId('item-button');
  await expect(slot).toBeDisabled();
  await page.evaluate(() => (window as any).__SR_ITEM('nitro'));
  await expect(slot).toContainText('Nitro');
  await page.keyboard.down('KeyD');
  await page.keyboard.press('KeyF');
  await expect(page.locator('.sr-item-live')).toHaveCount(1);
  await expect(page.locator('.sr-item-live')).toHaveCount(0, { timeout: 8000 });
  await expect.poll(async () => (await state(page)).x, { timeout: 40_000 }).toBeGreaterThan(215);
  await expect(page.getByTestId('special-detail')).toContainText('+13 s');
  await page.keyboard.up('KeyD');
  await page.keyboard.press('Escape');
  await page.getByTestId('return-menu').click();
  await page.getByTestId('return-menu-confirm').click();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  expect((await store(page)).uncharted.specials.arcade.countryside).toBeGreaterThan(200);
});

test('Endless Adventure forks on the move: a key takes the route, and no answer takes the marked trail', async ({ page }) => {
  test.setTimeout(150_000);
  await openWith(page, { lastPlay: { mode: 'adventure', biome: 'countryside', vehicleId: 'ridge-runner' } });
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-quick').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 25_000 });
  await page.keyboard.down('KeyD');
  const fork = page.getByTestId('fork-banner');
  await expect(fork).toBeVisible({ timeout: 50_000 });
  await expect(fork.getByRole('button')).toHaveCount(3);
  await page.keyboard.press('Digit2');
  await expect(fork).toBeHidden();
  await expect.poll(async () => (await state(page)).route, { timeout: 15_000 }).toMatch(/^risky@/);
});

for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test.describe(`touch at ${size.width} px`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true });
    test(`the board, the item slot, and the pedals fit ${size.width} by ${size.height}`, async ({ page }) => {
      await openWith(page, { tuning: 'balanced' });
      await page.getByTestId('start-run').tap();
      await page.getByTestId('play-arcade').tap();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.getByTestId('special-start-countryside').tap();
      await expect(page.getByTestId('special-hud')).toBeVisible({ timeout: 25_000 });
      await page.evaluate(() => (window as any).__SR_ITEM('shield'));
      const slot = page.getByTestId('item-button');
      await expect(slot).toContainText('Shield');
      const box = (await slot.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      for (const other of ['.sr-pedal', '.sr-boost', '.sr-dial', '.sr-special-hud']) {
        for (const item of await page.locator(other).all()) {
          const rect = (await item.boundingBox())!;
          const apart = rect.x >= box.x + box.width || rect.x + rect.width <= box.x || rect.y >= box.y + box.height - 1 || rect.y + rect.height <= box.y + 1;
          expect(apart, other).toBe(true);
        }
      }
      await slot.tap();
      await expect(slot).toContainText('Empty');
    });
  });
}

test('paint belongs to one vehicle, and the Lab offers item boxes', async ({ page }) => {
  await openWith(page, { currency: 2000, unlockedVehicles: ['ridge-runner', 'rally-car'] });
  await page.getByTestId('open-garage').click();
  await page.getByRole('button', { name: 'Setup', exact: true }).or(page.getByRole('tab', { name: 'Setup' })).first().click();
  await expect(page.getByTestId('paint-target')).toContainText('Trail Jeep');
  await page.getByTestId('paint-ember').click();
  await expect(page.getByTestId('paint-ember')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.sr-vehicle-chip', { hasText: 'Ridge Rally' }).click();
  await expect(page.getByTestId('paint-target')).toContainText('Ridge Rally');
  await expect(page.getByTestId('paint-stock')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('paint-cinder')).toBeDisabled();
  await page.getByTestId('paint-tide').click();
  await expect.poll(() => store(page).then((save) => save.cosmetics.vehiclePaints)).toEqual({ 'ridge-runner': 'ember', 'rally-car': 'tide' });
  await page.locator('.sr-back').click();
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-lab').click();
  await expect(page.getByTestId('lab-items')).toBeVisible();
});
