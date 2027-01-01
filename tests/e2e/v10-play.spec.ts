import { expect, test } from '@playwright/test';
import { openModeConfig, openPlayHub, startMode } from './nav';

test('play hub preserves configuration when navigating back', async ({ page }) => {
  await page.goto('/');
  await openModeConfig(page, 'challenge');
  await page.getByTestId('map-countryside').click();
  await page.getByTestId('play-vehicle-ridge-runner').click();
  await page.getByTestId('play-back').click();
  await expect(page.getByTestId('play-mode-challenge')).toBeVisible();
  await page.getByTestId('play-mode-challenge').click();
  await expect(page.getByTestId('play-config')).toBeVisible();
  await expect(page.getByTestId('map-countryside')).toHaveClass(/is-selected/);
  await page.getByTestId('play-back').click();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await expect(page.getByTestId('hud')).toHaveCount(0);
});

test('quick play appears after a valid run and locked biomes cannot start', async ({ page }) => {
  await page.goto('/');
  await startMode(page, 'adventure');
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('pause-button').click();
  await page.getByTestId('return-menu').click();
  await page.getByTestId('return-menu-confirm').click();
  await openPlayHub(page);
  await expect(page.getByTestId('play-quick')).toBeVisible();
  await page.getByTestId('play-mode-adventure').click();
  await expect(page.getByTestId('map-desert')).toBeDisabled();
});

test('race presets reject duplicate names and restore saved settings', async ({ page }) => {
  await page.goto('/');
  await openModeConfig(page, 'race');
  await page.getByTestId('race-preset-2000').click();
  await page.getByTestId('race-difficulty-hard').click();
  await page.getByTestId('preset-name').fill('Night ridge');
  await page.getByTestId('preset-save').click();
  await expect(page.getByTestId('race-presets')).toContainText('Night ridge');
  await page.getByTestId('preset-name').fill('Night ridge');
  await page.getByTestId('preset-save').click();
  await expect(page.getByTestId('preset-error')).toContainText('already exists');
  await page.getByTestId('race-preset-1000').click();
  await page.getByTestId('race-difficulty-easy').click();
  await page.getByRole('button', { name: 'Load' }).click();
  await expect(page.getByTestId('race-distance')).toHaveValue('2000');
  await expect(page.getByTestId('race-difficulty-hard')).toHaveClass(/is-selected/);
});
