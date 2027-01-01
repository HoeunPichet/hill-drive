import { expect, test } from '@playwright/test';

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
  await page.getByTestId('hub-expedition').click();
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
