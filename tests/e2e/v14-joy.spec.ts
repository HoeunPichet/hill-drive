import { expect, test, type Page } from '@playwright/test';

test('returning or new players can start riding from the main menu', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await expect(page.getByTestId('start-ride')).toBeVisible();
  await page.getByTestId('start-ride').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('pause-button').click();
  await page.getByTestId('return-menu').click();
  await page.getByTestId('return-menu-confirm').click();
  await expect(page.getByTestId('main-menu')).toBeVisible();
});

test('festival and expedition hubs open with real activities', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('hub-festival').click();
  await expect(page.getByTestId('festival-screen')).toBeVisible();
  await expect(page.getByTestId('festival-short')).toBeVisible();
  await expect(page.getByTestId('festival-long')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-expedition').click();
  await expect(page.getByTestId('expedition-screen')).toBeVisible();
  await page.getByTestId('expedition-start').click();
  await expect(page.getByTestId('expedition-route-safe')).toBeVisible();
  await expect(page.getByTestId('expedition-route-bold')).toBeVisible();
});

test('play hub remains available for configuration', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('start-run').click();
  await expect(page.getByTestId('play-hub')).toBeVisible();
});

interface StoredJoy {
  currency: number;
  lastPlay: unknown;
  raceConfig: { distance: number; difficulty: string };
  joy: { festivalClears: { activityId: string }[]; expedition: { stageIndex: number; active: boolean } };
}

const readSave = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<StoredJoy>((resolve, reject) => {
        const open = indexedDB.open('summit-rush');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const query = open.result.transaction('saves').objectStore('saves').get('slot-1');
          query.onsuccess = () => {
            open.result.close();
            resolve(query.result?.data?.version ? query.result.data : query.result);
          };
        };
      }),
  );

async function holdGasToResults(page: Page) {
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.down('KeyW');
  // A tank of fuel with the gas held lasts 83 to 94 s, then the vehicle rolls to a stop.
  await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 120_000 });
  await page.keyboard.up('KeyW');
}

test('a finished Festival activity is credited once and leaves free play alone', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/');
  await page.getByTestId('hub-festival').click();
  await page.getByTestId('festival-short').getByRole('button').click();
  await holdGasToResults(page);
  await expect(page.getByTestId('results-activity')).toContainText('cleared');
  const save = await readSave(page);
  expect(save.joy.festivalClears).toHaveLength(1);
  expect(save.lastPlay).toBeNull();
  await page.getByTestId('results-festival').click();
  await expect(page.getByTestId('festival-progress')).toContainText('1/4');
});

test('a run started after leaving an Expedition stage does not finish that stage', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/');
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-expedition').click();
  await page.getByTestId('expedition-start').click();
  await page.getByTestId('expedition-route-safe').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('pause-button').click();
  await page.getByTestId('pause-activity').click();
  await expect(page.getByTestId('expedition-screen')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  // The first climb has the same mode and environment as the stage.
  await page.getByTestId('start-ride').click();
  await holdGasToResults(page);
  await expect(page.getByTestId('results-activity')).toHaveCount(0);
  expect((await readSave(page)).joy.expedition).toMatchObject({ active: true, stageIndex: 0 });
});

test('the menu fits common screens without hiding a choice', async ({ page }) => {
  for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(size);
    await page.goto('/');
    for (const id of ['start-ride', 'hub-festival', 'start-run', 'hub-race', 'hub-challenge', 'hub-maps', 'open-garage', 'open-passport']) {
      await expect(page.getByTestId(id), `${id} at ${size.width}x${size.height}`).toBeInViewport({ ratio: 0.99 });
    }
    const clipped = await page.locator('.sr-menu-nav').evaluate((nav) => nav.scrollHeight - nav.clientHeight);
    expect(clipped, `${size.width}x${size.height}`).toBeLessThanOrEqual(1);
  }
});
