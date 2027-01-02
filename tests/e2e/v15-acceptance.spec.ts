import { expect, test, type Page } from '@playwright/test';
import type { SaveData } from '../../src/shared/types';

const ALL_BIOMES: SaveData['unlockedBiomes'] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
type Change = Record<string, unknown>;

/** Reads the stored save, or writes a patched one over it. Every test has its own browser profile. */
const store = (page: Page, patch?: Change) =>
  page.evaluate(
    (change) =>
      new Promise<SaveData>((resolve, reject) => {
        const open = indexedDB.open('summit-rush');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('saves', 'readwrite');
          const slot = tx.objectStore('saves');
          const query = slot.get('slot-1');
          let data: SaveData;
          query.onsuccess = () => {
            data = query.result as SaveData;
            if (!change) return;
            data = { ...data, ...change, settings: { ...data.settings, ...(change.settings as object) } } as SaveData;
            slot.put(data, 'slot-1');
          };
          tx.oncomplete = () => {
            open.result.close();
            resolve(data);
          };
        };
      }),
    patch,
  );

async function openWith(page: Page, patch: Change, url = '/') {
  await page.goto(url);
  await page.getByTestId('onboarding-dismiss').click();
  await expect.poll(() => store(page).then((save) => Boolean(save))).toBe(true);
  await store(page, { ...patch, settings: { tutorialSeen: true, mute: true, ...(patch.settings as object) } });
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
}

test('Quick Play drives the vehicle chosen in the Garage (N-03)', async ({ page }) => {
  await openWith(page, { unlockedVehicles: ['ridge-runner', 'dirt-bike'], lastPlay: { mode: 'challenge', biome: 'countryside', vehicleId: 'ridge-runner' } });
  await page.getByTestId('open-garage').click();
  await page.locator('.sr-vehicle-chip', { hasText: 'Ridge Dirt Bike' }).click();
  await page.locator('button[data-testid="garage-drive"]').click();
  await expect.poll(() => store(page).then((save) => save.selectedVehicle)).toBe('dirt-bike');
  await page.getByTestId('garage-back').click();
  await page.getByTestId('start-run').click();
  await expect(page.getByTestId('play-quick')).toContainText('Ridge Dirt Bike');
  await page.getByTestId('play-quick').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  expect((await store(page)).selectedVehicle).toBe('dirt-bike');
});

test('a list opens where the player left it (UX-10)', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 600 });
  await openWith(page, { unlockedBiomes: ALL_BIOMES });
  await page.getByTestId('open-career').click();
  const scroller = page.locator('main.sr-screen');
  await scroller.evaluate((node) => { node.scrollTop = 420; });
  await page.waitForTimeout(150);
  await page.locator('.sr-back').click();
  await page.getByTestId('open-career').click();
  await expect.poll(() => scroller.evaluate((node) => node.scrollTop)).toBe(420);
  await page.locator('.sr-back').click();
  await page.getByTestId('start-run').click();
  await expect.poll(() => scroller.evaluate((node) => node.scrollTop)).toBe(0);
  await scroller.evaluate((node) => { node.scrollTop = 300; });
  await page.waitForTimeout(150);
  await page.getByTestId('play-contracts').click();
  await page.locator('.sr-back').click();
  await expect.poll(() => scroller.evaluate((node) => node.scrollTop)).toBe(300);
});

test('a repeated course pays half and says why (N-01)', async ({ page }) => {
  await openWith(page, { records: { 'countryside:challenge:g9:ridge-runner': { bestDistance: 320, bestTime: 5, medal: 'gold' } }, lastPlay: { mode: 'challenge', biome: 'countryside', vehicleId: 'ridge-runner' } });
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-quick').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.down('KeyD');
  await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 50_000 });
  await page.keyboard.up('KeyD');
  await expect(page.getByText('This vehicle has driven this course before')).toBeVisible();
  await page.getByText(/Where the \d+ coins came from/).click();
  await expect(page.getByTestId('results-repeat')).toContainText('-');
});

test('an Endless result names its own map, and the longer drive elsewhere (N-04)', async ({ page }) => {
  await openWith(page, { bestDistance: 1681, records: { 'countryside:adventure:g9:ridge-runner': { bestDistance: 1681, bestTime: null, medal: 'none' } }, unlockedBiomes: ALL_BIOMES, selectedBiome: 'desert', lastPlay: { mode: 'adventure', biome: 'desert', vehicleId: 'ridge-runner' } }, '/?debug=1');
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-quick').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(6000);
  await page.keyboard.up('KeyD');
  await page.evaluate(() => (window as unknown as { __SR_DROP: () => void }).__SR_DROP());
  await expect(page.getByTestId('results-best')).toContainText(/Best in Desert with the Trail Jeep \d+ m · longest drive anywhere 1681 m/, { timeout: 15_000 });
});

test('Practice explains a wreck (UX-06)', async ({ page }) => {
  await openWith(page, { lastPlay: { mode: 'practice', biome: 'countryside', vehicleId: 'ridge-runner' } }, '/?debug=1');
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-quick').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1500);
  await page.keyboard.up('KeyD');
  await page.evaluate(() => (window as unknown as { __SR_DROP: () => void }).__SR_DROP());
  const results = page.getByTestId('results-screen');
  await expect(results).toBeVisible({ timeout: 15_000 });
  await expect(results).toContainText('Practice over');
  await expect(results).toContainText(/Slow down|Ease off|Lift off/);
  await expect(results).toContainText('Practice awards no coins');
});

test('a short Career course starts with part of a Rush and says how gold is won (N-02)', async ({ page }) => {
  await openWith(page, {});
  await page.getByTestId('open-career').click();
  await expect(page.getByTestId('career-advice')).toContainText('Rush starts 70% charged');
  await page.getByTestId('career-next-start').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('rush-button')).toContainText('70%');
});

test('touch players see no keyboard hint, and two thumbs work at once', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, baseURL: 'http://127.0.0.1:4173' });
  const page = await context.newPage();
  await openWith(page, { lastPlay: { mode: 'challenge', biome: 'countryside', vehicleId: 'ridge-runner' } }, '/?debug=1');
  await page.getByTestId('start-run').tap();
  await page.getByTestId('play-quick').tap();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('key-hint')).toHaveCount(0);
  const centre = async (id: string) => {
    const box = (await page.getByTestId(id).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const gas = await centre('gas-pedal');
  const brake = await centre('brake-pedal');
  const speed = () => page.evaluate(() => (window as unknown as { __SR: { speed?: number; distance?: number } }).__SR);
  const touch = await context.newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...gas, id: 1 }] });
  await page.waitForTimeout(3000);
  await expect(page.getByTestId('gas-pedal')).toHaveClass(/is-held-gas/);
  const moving = await speed();
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...gas, id: 1 }, { ...brake, id: 2 }] });
  await expect(page.getByTestId('brake-pedal')).toHaveClass(/is-held/);
  // Lifting one thumb leaves the other pedal down.
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ ...gas, id: 1 }] });
  await expect(page.getByTestId('gas-pedal')).not.toHaveClass(/is-held-gas/);
  await expect(page.getByTestId('brake-pedal')).toHaveClass(/is-held/);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.getByTestId('brake-pedal')).not.toHaveClass(/is-held/);
  expect(moving).toBeTruthy();
  await context.close();
});

test('an older, rich save opens with everything it had', async ({ page }) => {
  await openWith(page, { currency: 35306, unlockedVehicles: ['ridge-runner', 'rally-car', 'dirt-bike'], upgrades: { engine: 5, grip: 3, suspension: 5, brakes: 2, fuel: 1 }, version: 9 });
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  const save = await store(page);
  expect(save.currency).toBe(35306);
  expect(save.unlockedVehicles).toEqual(['ridge-runner', 'rally-car', 'dirt-bike']);
  expect(save.upgrades).toEqual({ engine: 5, grip: 3, suspension: 5, brakes: 2, fuel: 1 });
});
