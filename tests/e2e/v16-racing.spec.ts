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

async function quick(page: Page, mode: string, tap = false) {
  await openWith(page, { lastPlay: { mode, biome: 'countryside', vehicleId: 'ridge-runner' } });
  const press = (id: string) => (tap ? page.getByTestId(id).tap() : page.getByTestId(id).click());
  await press('start-run');
  await press('play-quick');
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 25_000 });
  await expect.poll(async () => (await state(page))?.elapsed ?? 0, { timeout: 25_000 }).toBeGreaterThan(0.05);
}

test('Bot Race is steered with A and D, and W and S are the pedals', async ({ page }) => {
  await quick(page, 'race');
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await state(page)).speed).toBeGreaterThan(6);
  const start = (await state(page)).field[0].z;
  await page.keyboard.down('KeyA');
  await expect.poll(async () => (await state(page)).field[0].z, { timeout: 5000 }).toBeLessThan(start - 0.8);
  await page.keyboard.up('KeyA');
  const left = (await state(page)).field[0].z;
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await state(page)).field[0].z, { timeout: 5000 }).toBeGreaterThan(left + 1);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyS');
  await expect.poll(async () => (await state(page)).speed, { timeout: 8000 }).toBeLessThan(3);
  await page.keyboard.up('KeyS');
  const { field, road } = await state(page);
  expect(field).toHaveLength(4);
  for (const racer of field) expect(Math.abs(racer.z)).toBeLessThanOrEqual(road.bank);
});

test('a racer that comes back is protected, on the road, and on top of nobody', async ({ page }) => {
  await quick(page, 'race');
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await state(page)).x, { timeout: 15_000 }).toBeGreaterThan(40);
  await page.evaluate(() => (window as any).__SR_DROP());
  await expect.poll(async () => (await state(page)).revival, { timeout: 5000 }).toBeTruthy();
  await page.waitForFunction(() => (window as any).__SR.field[0].guard > 0.3, null, { timeout: 5000 });
  const { field, road } = await state(page);
  expect(Math.abs(field[0].z - road.center)).toBeLessThan(road.half);
  for (const other of field.slice(1)) expect(Math.abs(other.x - field[0].x) > 2.5 || Math.abs(other.z - field[0].z) > 0.9, other.id).toBe(true);
  await page.waitForFunction(() => (window as any).__SR.field[0].guard === 0, null, { timeout: 5000 });
  await page.keyboard.up('KeyW');
});

test('Hill Challenge stays Classic Hill Climb: D is the gas and there is no wheel', async ({ page }) => {
  await quick(page, 'challenge');
  expect((await state(page)).road).toBeNull();
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await state(page)).x, { timeout: 10_000 }).toBeGreaterThan(14);
  await page.keyboard.up('KeyD');
});

for (const [kind, id] of [['cargo', 'seed-run'], ['treasure', 'desert'], ['arcade', 'countryside']] as const) {
  test(`${kind} is steered`, async ({ page }) => {
    await openWith(page);
    await startSpecial(page, kind, id);
    await expect.poll(async () => (await state(page))?.road ?? null, { timeout: 10_000 }).not.toBeNull();
    await page.keyboard.down('KeyW');
    await page.keyboard.down('KeyD');
    await expect.poll(async () => (await state(page)).field[0].z, { timeout: 8000 }).toBeGreaterThan(0.8);
    await page.keyboard.up('KeyD');
    await page.keyboard.up('KeyW');
  });
}

test('at a fork the wheel answers: keeping left takes the ridge', async ({ page }) => {
  test.setTimeout(120_000);
  await quick(page, 'adventure');
  await page.keyboard.down('KeyW');
  await expect(page.getByTestId('fork-banner')).toBeVisible({ timeout: 60_000 });
  const end = Date.now() + 20_000;
  let held = false;
  while (Date.now() < end && !/^risky@/.test((await state(page)).route ?? '')) {
    const { field, road } = await state(page);
    const wanted = field[0].z > road.center - road.half * 0.7;
    if (wanted !== held) await (wanted ? page.keyboard.down('KeyA') : page.keyboard.up('KeyA'));
    held = wanted;
    await page.waitForTimeout(40);
  }
  expect((await state(page)).route).toMatch(/^risky@/);
  if (held) await page.keyboard.up('KeyA');
  await expect.poll(async () => (await state(page)).road.half, { timeout: 15_000 }).toBeLessThan(3);
  const { field, road } = await state(page);
  expect(Math.abs(field[0].z - road.center)).toBeLessThan(road.bank);
  await page.keyboard.up('KeyW');
});

test('steering sensitivity and assist are kept', async ({ page }) => {
  await openWith(page);
  await page.getByTestId('open-settings').click();
  await page.getByRole('button', { name: 'Controls' }).click();
  await page.getByTestId('steer-sensitivity').fill('1.3');
  await page.getByTestId('steer-assist').uncheck();
  await expect.poll(async () => (await store(page)).settings).toMatchObject({ steerSensitivity: 1.3, steerAssist: false });
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  expect((await store(page)).settings).toMatchObject({ steerSensitivity: 1.3, steerAssist: false });
});

for (const size of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test.describe(`touch at ${size.width} px`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true });
    test('two thumbs steer and accelerate at once', async ({ page }) => {
      await quick(page, 'race', true);
      const boxes: Record<string, { x: number; y: number; width: number; height: number }> = {};
      for (const id of ['steer-left', 'steer-right', 'brake-pedal', 'gas-pedal']) {
        const box = (await page.getByTestId(id).boundingBox())!;
        expect(Math.min(box.width, box.height), id).toBeGreaterThanOrEqual(44);
        expect(box.x, id).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, id).toBeLessThanOrEqual(size.width);
        for (const [other, rect] of Object.entries(boxes)) expect(rect.x + rect.width <= box.x + 1 || box.x + box.width <= rect.x + 1, `${id} ${other}`).toBe(true);
        boxes[id] = box;
      }
      const point = (id: string, touch: number) => ({ id: touch, x: boxes[id]!.x + boxes[id]!.width / 2, y: boxes[id]!.y + boxes[id]!.height / 2 });
      const cdp = await page.context().newCDPSession(page);
      const gas = point('gas-pedal', 1);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas] });
      await expect.poll(async () => (await state(page)).speed, { timeout: 8000 }).toBeGreaterThan(5);
      const before = (await state(page)).field[0].z;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas, point('steer-left', 2)] });
      await expect(page.getByTestId('steer-left')).toHaveClass(/is-held-steer/);
      await expect(page.getByTestId('gas-pedal')).toHaveClass(/is-held-gas/);
      await expect.poll(async () => (await state(page)).field[0].z, { timeout: 5000 }).toBeLessThan(before - 0.6);
      // The thumb slides over without lifting.
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [gas, point('steer-right', 2)] });
      await expect(page.getByTestId('steer-right')).toHaveClass(/is-held-steer/);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect(page.getByTestId('gas-pedal')).not.toHaveClass(/is-held-gas/);
      await expect(page.getByTestId('steer-right')).not.toHaveClass(/is-held-steer/);
    });
  });
}
