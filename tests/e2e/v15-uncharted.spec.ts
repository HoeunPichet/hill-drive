import { expect, test } from '@playwright/test';

test('play hub opens contracts, lab, and mastery without a new top-level menu', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('main-menu')).toBeVisible();
  await page.getByTestId('start-run').click();
  await expect(page.getByTestId('play-hub')).toBeVisible();
  await page.getByTestId('play-contracts').click();
  await expect(page.getByTestId('contracts-screen')).toBeVisible();
  await expect(page.getByTestId('contract-fuel-crisis')).toBeVisible();
  await expect(page.getByTestId('contract-giant-leap')).toBeVisible();
  await expect(page.getByTestId('contract-perfect-driver')).toBeVisible();
  await expect(page.getByTestId('contract-survivor')).toBeVisible();
  await expect(page.getByTestId('contract-night-expedition')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('play-lab').click();
  await expect(page.getByTestId('lab-screen')).toBeVisible();
  await page.getByTestId('lab-export').click();
  await expect(page.getByTestId('lab-share')).not.toHaveValue('');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByTestId('play-mastery').click();
  await expect(page.getByTestId('mastery-screen')).toBeVisible();
  await expect(page.getByTestId('mastery-jeep-finish')).toBeVisible();
});

test('expedition offers safe, bold, and explore routes', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-expedition').click();
  await page.getByTestId('expedition-start').click();
  await expect(page.getByTestId('expedition-route-safe')).toBeVisible();
  await expect(page.getByTestId('expedition-route-bold')).toBeVisible();
  await expect(page.getByTestId('expedition-route-explore')).toBeVisible();
});

test('lab rejects an invalid share string', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('start-run').click();
  await page.getByTestId('play-lab').click();
  await page.getByTestId('lab-share').fill('not-a-share');
  await page.getByTestId('lab-import').click();
  await expect(page.getByTestId('lab-error')).toBeVisible();
});
