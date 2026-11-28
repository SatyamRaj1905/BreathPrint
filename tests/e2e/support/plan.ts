import { expect, type Page } from '@playwright/test';
import type { Profile } from '../../../src/domain/contracts';

export const severeProfile: Profile = {
  city: 'Mumbai',
  aqi: 450,
  aqiSource: 'user',
  householdSize: 3,
  sensitive: true,
  commute: 'public',
  distanceKm: 12,
  purifier: true,
};

export async function personalizeSevereScenario(page: Page) {
  await page.getByRole('button', { name: 'Personalize my plan' }).click();
  const dialog = page.getByRole('dialog', { name: 'Make it your everyday.' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('combobox', { name: 'Search cities' }).fill('Mum');
  await dialog
    .getByRole('option', { name: /Mumbai.*Maharashtra/ })
    .first()
    .click();
  await dialog
    .getByRole('spinbutton', { name: 'India AQI reading (0–500)' })
    .fill('450');
  await dialog.getByRole('spinbutton', { name: 'Household members' }).fill('3');
  await dialog
    .getByRole('combobox', { name: 'Usual commute' })
    .selectOption('public');
  await dialog
    .getByRole('spinbutton', { name: 'One-way commute distance (km)' })
    .fill('12');
  await dialog.getByLabel('We have a non-ozone portable air cleaner').check();
  await dialog.getByRole('button', { name: 'Save my plan' }).click();
  await expect(dialog).not.toBeVisible();
}
