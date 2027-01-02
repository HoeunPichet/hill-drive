import { expect, type Page } from '@playwright/test';
import type { SaveData } from '../../src/shared/types';

export const ALL_BIOMES: SaveData['unlockedBiomes'] = ['countryside', 'desert', 'snow', 'jungle', 'volcanic'];
type Change = Record<string, unknown>;

/** Reads the stored save, or writes a patched one over it. Every test has its own browser profile. */
export const store = (page: Page, patch?: Change) =>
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

export async function openWith(page: Page, patch: Change, url = '/') {
  await page.goto(url);
  await page.getByTestId('onboarding-dismiss').click();
  await expect.poll(() => store(page).then((save) => Boolean(save))).toBe(true);
  await store(page, { ...patch, settings: { tutorialSeen: true, mute: true, ...(patch.settings as object) } });
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
}
