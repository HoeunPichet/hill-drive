import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

export async function openPlayHub(page: Page) {
  await page.getByTestId('start-run').click();
  await expect(page.getByTestId('play-hub')).toBeVisible();
}

export async function openModeConfig(page: Page, mode: 'adventure' | 'race' | 'challenge' | 'time-trial' | 'practice') {
  await openPlayHub(page);
  await page.getByTestId(`play-mode-${mode}`).click();
  if (mode === 'race') await expect(page.getByTestId('race-setup')).toBeVisible();
  else await expect(page.getByTestId('play-config')).toBeVisible();
}

export async function startMode(page: Page, mode: 'adventure' | 'race' | 'challenge' | 'time-trial' | 'practice' = 'adventure') {
  await openModeConfig(page, mode);
  if (mode === 'race') await page.getByTestId('start-race').click();
  else await page.getByTestId('play-start').click();
}

/** Career and Records live in the Summit Passport. */
export async function openDesk(page: Page, desk: 'career' | 'records') {
  if (!(await page.getByTestId('passport-screen').isVisible())) await page.getByTestId('open-passport').click();
  await page.getByTestId(`open-${desk}`).click();
  await expect(page.getByTestId(`${desk}-screen`)).toBeVisible();
}

/** Back to the main menu from a screen that was opened from another one. */
export async function backToMenu(page: Page) {
  const menu = page.getByTestId('main-menu');
  const back = page.locator('.sr-back');
  for (let i = 0; i < 4; i += 1) {
    await expect(menu.or(back)).toBeVisible();
    if (await menu.isVisible()) return;
    const from = await page.locator('main.sr-screen').getAttribute('data-testid');
    await back.click();
    await expect(page.locator(`main[data-testid="${from}"]`)).toHaveCount(0);
  }
  await expect(menu).toBeVisible();
}
