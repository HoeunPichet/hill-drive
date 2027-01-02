import { expect, test, type Page } from '@playwright/test';
import type { SaveData } from '../../src/shared/types';

const ALL_BIOMES: SaveData['unlockedBiomes'] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
type Change = Record<string, unknown>;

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

async function openWith(page: Page, patch: Change = {}) {
  await page.goto('/?debug=1');
  await page.getByTestId('onboarding-dismiss').click();
  await expect.poll(() => store(page).then((save) => Boolean(save))).toBe(true);
  await store(page, { unlockedBiomes: ALL_BIOMES, ...patch, settings: { tutorialSeen: true, mute: true, ...(patch.settings as object) } });
  await page.reload();
  await page.getByTestId('start-run').click();
}

const seedNow = (page: Page) => page.evaluate(() => (window as unknown as { __SR: { seed: number } }).__SR.seed);

async function special(page: Page, kind: string, card: string) {
  await page.getByTestId(`play-${kind}`).click();
  await page.getByTestId(`special-start-${card}`).click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => Boolean((window as unknown as { __SR?: object }).__SR))).toBe(true);
}

test('Elimination offers a new ridge and a rematch on the same one (R3-01)', async ({ page }) => {
  test.setTimeout(240_000);
  await openWith(page);
  await special(page, 'elimination', 'easy');
  const first = await seedNow(page);
  const finish = async () => {
    await page.keyboard.down('KeyD');
    await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 90_000 });
    await page.keyboard.up('KeyD');
  };
  await finish();
  await page.getByTestId('results-same-ridge').click();
  await expect(page.getByTestId('results-screen')).toHaveCount(0);
  await expect.poll(() => seedNow(page)).toBe(first);
  await finish();
  await page.getByRole('button', { name: 'New ridge' }).click();
  await expect(page.getByTestId('results-screen')).toHaveCount(0);
  await expect.poll(() => seedNow(page)).not.toBe(first);
});

test('the route badge never covers the words beside it (R3-08)', async ({ page }) => {
  await openWith(page, { lastPlay: { mode: 'adventure', biome: 'countryside', vehicleId: 'ridge-runner' } });
  await page.getByTestId('play-quick').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.down('KeyD');
  const fork = page.getByTestId('fork-banner');
  await expect(fork).toBeVisible({ timeout: 40_000 });
  await expect(fork).toContainText('One road, three ways to drive');
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(700);
  await page.keyboard.up('KeyA');
  for (const size of [[1280, 720], [1216, 701], [1024, 768], [667, 375], [844, 390], [390, 844], [360, 640]] as const) {
    await page.setViewportSize({ width: size[0], height: size[1] });
    await expect(fork).toBeVisible();
    const clash = await fork.evaluate((root) => {
      const out: string[] = [];
      for (const button of root.querySelectorAll('button')) {
        const box = button.getBoundingClientRect();
        if (box.left < -1 || box.right > innerWidth + 1 || box.top < -1 || box.bottom > innerHeight + 1) out.push('outside the screen');
        const badge = button.querySelector('kbd')?.getBoundingClientRect();
        const texts: DOMRect[] = [];
        const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (node.parentElement?.closest('kbd') || !node.textContent?.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          texts.push(...range.getClientRects());
        }
        for (const text of texts) {
          if (text.right > box.right + 1 || text.bottom > box.bottom + 1) out.push('text leaves the button');
          if (badge && badge.width && text.left < badge.right - 1 && text.right > badge.left + 1 && text.top < badge.bottom - 1 && text.bottom > badge.top + 1) out.push('badge over text');
        }
      }
      return out;
    });
    expect(clash, `${size[0]} x ${size[1]}`).toEqual([]);
  }
});

test('Arcade names every coin it pays, and the run counts in Records (R3-04, R3-05)', async ({ page }) => {
  test.setTimeout(150_000);
  await openWith(page);
  await special(page, 'arcade', 'countryside');
  const before = await store(page);
  await page.keyboard.down('KeyD');
  const results = page.getByTestId('results-screen');
  // Gas on the ground, off in the air, so that some landings are clean.
  const until = Date.now() + 40_000;
  while (Date.now() < until && !(await results.count())) {
    const flying = await page.evaluate(() => (window as unknown as { __SR: { grounded: boolean } }).__SR.grounded === false);
    await (flying ? page.keyboard.up('KeyD') : page.keyboard.down('KeyD'));
    await page.waitForTimeout(50);
  }
  await page.keyboard.up('KeyD');
  // Nothing ends a run early but the clock.
  await expect(results).toBeVisible({ timeout: 90_000 });
  const paid = Number(await page.getByTestId('results-award').innerText());
  const lines = (await results.innerText()).split('\n').map((line) => line.trim()).filter((line) => /^[+-]\d+$/.test(line)).map(Number);
  expect(lines.length).toBeGreaterThan(1);
  expect(lines.reduce((sum, n) => sum + n, 0)).toBe(paid);
  const after = await store(page);
  expect(after.currency - before.currency).toBe(paid);
  const landed = await page.evaluate(() => (window as unknown as { __SR: { cleanLandings: number } }).__SR.cleanLandings);
  // Some drives have no clean landing, so the coins prove that the run was counted.
  expect(after.stats.bestCoins).toBeGreaterThan(before.stats.bestCoins);
  expect(after.stats.bestCleanLandings).toBe(landed);
});

