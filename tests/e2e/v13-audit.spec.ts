import { expect, test } from '@playwright/test';
import { startMode } from './nav';

test('a stuck audio device does not hold the game on the loading screen', async ({ page }) => {
  await page.addInitScript(() => {
    AudioContext.prototype.resume = () => new Promise(() => {});
    Object.defineProperty(AudioContext.prototype, 'state', { get: () => 'suspended' });
  });
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await startMode(page, 'adventure');
  await expect(page.getByTestId('hud')).toBeVisible({ timeout: 20_000 });
});
