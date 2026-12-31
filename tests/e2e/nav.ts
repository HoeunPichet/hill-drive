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
