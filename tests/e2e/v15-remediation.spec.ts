import { expect, test, type Page } from '@playwright/test';
import type { SaveData } from '../../src/shared/types';
import { openModeConfig } from './nav';

type Patch = Partial<Omit<SaveData, 'settings' | 'cosmetics' | 'joy'>> & {
  settings?: Partial<SaveData['settings']>;
  cosmetics?: Partial<SaveData['cosmetics']>;
  joy?: Partial<SaveData['joy']>;
};

/** Reads the stored save, or writes a patched one over it. The browser profile of a test is its own. */
const store = (page: Page, patch?: Patch) =>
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
            data = {
              ...data,
              ...change,
              settings: { ...data.settings, ...change.settings },
              cosmetics: { ...data.cosmetics, ...change.cosmetics },
              joy: { ...data.joy, ...change.joy },
            } as SaveData;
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

async function openWith(page: Page, patch: Patch) {
  await page.goto('/');
  // Closing the welcome card writes the first save, so there is one to patch.
  await page.getByTestId('onboarding-dismiss').click();
  await expect.poll(() => store(page).then((save) => Boolean(save))).toBe(true);
  await store(page, { settings: { tutorialSeen: true, mute: true }, ...patch });
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
}

const stage = async (page: Page, id: string) => {
  await page.waitForTimeout(900);
  return (await page.getByTestId(id).screenshot()).toString('base64');
};

test('the garage stage follows the vehicle, and the thumbnails follow the paint', async ({ page }) => {
  await openWith(page, { currency: 9000, unlockedVehicles: ['ridge-runner', 'dirt-bike'], settings: { reducedMotion: true, tutorialSeen: true, mute: true } });
  await page.getByTestId('open-garage').click();
  const jeep = await stage(page, 'garage-preview');
  const own = page.locator('.sr-vehicle-chip img').first();
  const picture = page.locator('.sr-vehicle-chip', { hasText: 'Ridge Dirt Bike' }).locator('img');
  await expect(picture).toBeVisible();
  const stock = await picture.getAttribute('src');
  const other = await own.getAttribute('src');
  await page.locator('.sr-vehicle-chip', { hasText: 'Ridge Dirt Bike' }).click();
  const bike = await stage(page, 'garage-preview');
  expect(bike).not.toBe(jeep);
  await page.getByTestId('garage-tab-setup').click();
  await page.getByRole('button', { name: /Ember/ }).first().click();
  expect(await stage(page, 'garage-preview')).not.toBe(bike);
  await expect.poll(() => picture.getAttribute('src'), { timeout: 15_000 }).not.toBe(stock);
  // Paint belongs to one vehicle, so the jeep keeps its own.
  expect(await own.getAttribute('src')).toBe(other);
});

test('the setup stage follows the chosen vehicle at once', async ({ page }) => {
  await openWith(page, { unlockedVehicles: ['ridge-runner', 'dirt-bike', 'rally-car'], settings: { reducedMotion: true, tutorialSeen: true, mute: true } });
  await openModeConfig(page, 'challenge');
  const jeep = await stage(page, 'play-preview');
  const jeepTimes = await page.getByTestId('setup-medals').innerText();
  await page.getByTestId('play-vehicle-rally-car').click();
  expect(await stage(page, 'play-preview')).not.toBe(jeep);
  expect(await page.getByTestId('setup-medals').innerText()).not.toBe(jeepTimes);
});

test('a contract borrows its vehicle and gives the own one back', async ({ page }) => {
  await openWith(page, { unlockedVehicles: ['ridge-runner', 'dirt-bike'], unlockedBiomes: ['countryside', 'desert', 'snow', 'jungle', 'volcanic'], selectedVehicle: 'dirt-bike' });
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-contracts').click();
  await page.getByTestId('contract-against-all-odds').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  expect((await store(page)).selectedVehicle).toBe('dirt-bike');
  await page.getByTestId('pause-button').click();
  await page.getByTestId('return-menu').click();
  await page.getByTestId('return-menu-confirm').click();
  await expect(page.locator('.sr-menu-vehicle')).toHaveText('Ridge Dirt Bike');
});

test('Escape leaves photo mode for the pause menu, not for the road', async ({ page }) => {
  await openWith(page, {});
  await openModeConfig(page, 'adventure');
  await page.getByTestId('play-start').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('pause-button').click();
  await page.getByTestId('photo-open').click();
  await expect(page.getByTestId('photo-mode')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
});

test('a replayed festival day does not outlive the visit', async ({ page }) => {
  await openWith(page, { joy: { festivalReplayDate: '2026-01-05' } });
  await page.getByTestId('hub-festival').click();
  await expect(page.getByTestId('festival-screen')).toContainText('Today');
});

test('a seed outside the range is refused, not changed', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-lab').click();
  await page.getByTestId('lab-seed').fill('-5');
  await page.getByTestId('lab-drive').click();
  await expect(page.getByTestId('lab-error')).toContainText('between 1 and 99999');
  await expect(page.getByTestId('lab-seed')).toHaveValue('-5');
  await page.getByTestId('lab-surprise').click();
  expect(Number(await page.getByTestId('lab-seed').inputValue())).toBeGreaterThan(0);
});

test('reduced motion switches camera shake off and says so', async ({ page }) => {
  await openWith(page, { settings: { reducedMotion: true } });
  await page.getByTestId('open-settings').click();
  await page.getByRole('button', { name: 'Controls' }).click();
  await expect(page.getByTestId('camera-shake')).toBeDisabled();
  await expect(page.getByText('Off while reduced motion is on')).toBeVisible();
});

test('diagnostics stay out of normal play', async ({ page }) => {
  await openWith(page, {});
  await openModeConfig(page, 'adventure');
  await page.getByTestId('play-start').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(600);
  await expect(page.getByText(/draw calls|FPS/i)).toHaveCount(0);
});

test.describe('on a phone', () => {
  for (const [name, width, height] of [['sideways', 667, 375], ['upright', 375, 667]] as const) {
    test(`held ${name}, nothing covers the pedals or the dials`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      await page.goto('http://127.0.0.1:4173/');
      await page.getByTestId('start-run').click();
      await page.getByTestId('play-academy').click();
      await expect(page.getByTestId('gas-pedal')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId('academy-panel')).not.toContainText(/\bD\b|arrow/);
      const boxes = await Promise.all(['academy-panel', 'gas-pedal', 'brake-pedal', 'rush-button', 'ability-button'].map(async (id) => ({ id, box: (await page.getByTestId(id).boundingBox())! })));
      for (const a of boxes) {
        expect(a.box.x, a.id).toBeGreaterThanOrEqual(-1);
        expect(a.box.x + a.box.width, a.id).toBeLessThanOrEqual(width + 1);
        for (const b of boxes) {
          if (a.id >= b.id) continue;
          const apart = a.box.x + a.box.width <= b.box.x + 1 || b.box.x + b.box.width <= a.box.x + 1 || a.box.y + a.box.height <= b.box.y + 1 || b.box.y + b.box.height <= a.box.y + 1;
          expect(apart, `${a.id} and ${b.id}`).toBe(true);
        }
      }
      await context.close();
    });
  }
});
