import { expect, test } from '@playwright/test';
import { startMode } from './nav';

test('adventure shows Rush and Bot Race has Rush without vehicle abilities', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await startMode(page, 'adventure');
  await expect(page.getByTestId('hud-rush')).toBeVisible();
  await expect(page.getByTestId('rush-button')).toBeVisible();
  await expect(page.getByTestId('hud-ability')).toBeVisible();
  await expect(page.getByTestId('ability-button')).toBeVisible();
  await page.keyboard.down('ArrowUp');
  await expect(page.getByTestId('hud-distance')).not.toHaveText('0 m', { timeout: 8000 });
  await page.keyboard.up('ArrowUp');
  await page.getByTestId('pause-button').click();
  await page.getByTestId('return-menu').click();
  await page.getByTestId('return-menu-confirm').click();
  await expect(page.getByTestId('main-menu')).toBeVisible();

  await startMode(page, 'race');
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect(page.getByTestId('hud-rush')).toBeVisible();
  await expect(page.getByTestId('rush-button')).toBeVisible();
  await expect(page.getByTestId('hud-ability')).toHaveCount(0);
  await expect(page.getByTestId('ability-button')).toHaveCount(0);
});
