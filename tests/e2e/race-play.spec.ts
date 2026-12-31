import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const shotDir = resolve('docs/testing/v9-after');

test.beforeAll(() => {
  mkdirSync(shotDir, { recursive: true });
});

test('plays Bot Race, records HUD progress, and captures screens', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?perf=1');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: resolve(shotDir, 'menu-1280.png') });

  await page.getByTestId('open-maps').click();
  await expect(page.getByTestId('maps-screen')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'maps-1280.png') });
  await page.getByRole('button', { name: 'Back' }).click();

  await page.getByTestId('open-garage').click();
  await expect(page.getByTestId('garage-screen')).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: resolve(shotDir, 'garage-1280.png') });
  await page.getByTestId('garage-back').click();

  await page.getByTestId('open-race').click();
  await expect(page.getByTestId('race-setup')).toBeVisible();
  await expect(page.getByTestId('start-race')).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: resolve(shotDir, 'race-setup-1280.png') });
  await page.getByTestId('race-difficulty-medium').click();
  await page.getByTestId('race-preset-1000').click();
  await page.getByTestId('start-race').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('race-countdown')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'race-countdown-1280.png') });

  await expect(page.getByTestId('race-countdown')).toHaveCount(0, { timeout: 6_000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(4500);
  await page.keyboard.up('KeyD');

  const distanceText = await page.getByTestId('hud-distance').innerText();
  const distance = Number(distanceText.replace(/[^\d.]/g, ''));
  const strip = await page.getByTestId('race-strip').innerText();
  const place = await page.getByTestId('hud-place').innerText();
  const perf = await page.locator('[data-testid=perf-overlay], .sr-hud').first().innerText();
  await page.screenshot({ path: resolve(shotDir, 'race-drive-1280.png') });

  expect(distance).toBeGreaterThan(8);
  expect(strip).toMatch(/Ridge/);
  expect(strip).toMatch(/You/);
  expect(place).toMatch(/\/4/);
  expect(perf.length).toBeGreaterThan(0);
  if (perf.includes('Quality low')) {
    const draws = Number(perf.match(/Draws\s+(\d+)/)?.[1] ?? Number.NaN);
    expect(draws).toBeLessThan(100);
  }

  const remaining = [...strip.matchAll(/(\d+)\s*m/g)].map((match) => Number(match[1]));
  expect(remaining.some((value) => value < 1000)).toBe(true);

  await page.getByTestId('pause-button').click();
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'race-pause-1280.png') });
  await page.getByRole('button', { name: 'Race settings' }).click();
  await expect(page.getByTestId('race-setup')).toBeVisible();
});

test('adventure drive still accepts input after V9 UI changes', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('start-run').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1200);
  await page.keyboard.up('KeyD');
  const distance = await page.getByTestId('hud-distance').innerText();
  expect(distance).toMatch(/m/);
  await page.screenshot({ path: resolve(shotDir, 'adventure-drive-1280.png') });
});

test('mobile race setup remains usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByTestId('open-race').click();
  await expect(page.getByTestId('race-setup')).toBeVisible();
  await expect(page.getByTestId('start-race')).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: resolve(shotDir, 'race-setup-390.png') });
  await expect(page.getByTestId('race-distance')).toBeVisible();
  await page.getByTestId('start-race').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('start-race')).toBeInViewport();
});

test('easy bot race can reach the finish gate', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await page.getByTestId('open-race').click();
  await page.getByTestId('race-difficulty-easy').click();
  await page.getByTestId('race-preset-1000').click();
  await page.getByTestId('start-race').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('race-countdown')).toHaveCount(0, { timeout: 6_000 });
  await page.keyboard.down('KeyD');
  await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 140_000 });
  await page.keyboard.up('KeyD');
  await expect(page.getByTestId('race-podium')).toBeVisible();
  await expect(page.getByTestId('results-award')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'race-results-1280.png') });
  await expect(page.getByTestId('race-podium')).not.toContainText('You · You');
  await page.getByRole('button', { name: 'Main menu' }).click();
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await page.getByTestId('open-records').click();
  await expect(page.getByTestId('records-screen')).toBeVisible();
  await expect(page.getByTestId('records-screen')).toContainText('Bot Race: 1 race');
  await expect(page.getByTestId('records-screen')).toContainText('Runs settled: 1');
  await page.screenshot({ path: resolve(shotDir, 'records-after-race-1280.png') });
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('open-race').click();
  await page.getByTestId('start-race').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('race-countdown')).toBeVisible();
});

test('custom and invalid race distances stay bounded', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-race').click();
  await page.getByTestId('race-distance').fill('10001');
  await expect(page.getByTestId('race-distance-error')).toBeVisible();
  await expect(page.getByTestId('start-race')).toBeDisabled();
  await page.getByTestId('race-distance').fill('2000');
  await expect(page.getByTestId('race-distance-error')).toHaveCount(0);
  await page.getByTestId('start-race').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('hud-remain')).toContainText('2000');
  await page.screenshot({ path: resolve(shotDir, 'race-2000-countdown-1280.png') });
});

test('maps list can scroll volcanic and mode rows above sticky actions', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await page.getByTestId('open-maps').click();
  await expect(page.getByTestId('maps-screen')).toBeVisible();
  await page.getByTestId('map-volcanic').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('map-volcanic')).toBeVisible();
  await page.getByTestId('mode-time-trial').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('mode-time-trial')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'maps-scrolled-1280.png') });
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('open-career').click();
  await expect(page.getByTestId('career-screen')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'career-1280.png') });
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('open-records').click();
  await expect(page.getByTestId('records-screen')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'records-1280.png') });
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('open-settings').click();
  await expect(page.getByTestId('settings-screen')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'settings-1280.png') });
  await page.getByRole('button', { name: 'Back' }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Back' })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('open-garage').click();
  await expect(page.getByTestId('garage-screen')).toBeVisible();
  await page.getByTestId('garage-back').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('garage-back')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'garage-scrolled-1280.png') });
});

test('hard bot race can reach the finish gate', async ({ page }) => {
  test.setTimeout(140_000);
  await page.goto('/');
  await page.getByTestId('open-race').click();
  await page.getByTestId('race-difficulty-hard').click();
  await page.getByTestId('start-race').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('race-countdown')).toHaveCount(0, { timeout: 6_000 });
  await page.keyboard.down('KeyD');
  await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 120_000 });
  await page.keyboard.up('KeyD');
  await expect(page.getByTestId('race-podium')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'race-results-hard-1280.png') });
});

test('medium bot race can reach the finish gate', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByTestId('open-race').click();
  await page.getByTestId('race-difficulty-medium').click();
  await page.getByTestId('start-race').click();
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('race-countdown')).toHaveCount(0, { timeout: 6_000 });
  await page.keyboard.down('KeyD');
  await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 100_000 });
  await page.keyboard.up('KeyD');
  await expect(page.getByTestId('race-podium')).toBeVisible();
  await page.screenshot({ path: resolve(shotDir, 'race-results-medium-1280.png') });
});
