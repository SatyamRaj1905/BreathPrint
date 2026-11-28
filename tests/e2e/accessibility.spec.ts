import { expect, test } from '@playwright/test';
import { assertNoSeriousViolations } from './support/accessibility';

test('dashboard, dialog, indoor, sources and community have no serious or critical axe findings', async ({
  page,
}) => {
  await page.goto('/');
  await assertNoSeriousViolations(page);
  await page.getByRole('button', { name: 'Personalize my plan' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await assertNoSeriousViolations(page);
  await page.getByRole('button', { name: 'Close personalization' }).click();
  for (const view of [
    'My routine',
    'Indoor air',
    'Our approach',
    'Community',
  ]) {
    await page.getByRole('button', { name: view, exact: true }).click();
    await assertNoSeriousViolations(page);
  }
});

test('keyboard skip navigation and native dialog preserve focus and Escape recovery', async ({
  page,
}) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main-content$/);
  const personalize = page.getByRole('button', { name: 'Personalize my plan' });
  await personalize.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Close personalization' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    dialog.getByRole('combobox', { name: 'Search cities' }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(personalize).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(personalize).toBeFocused();
});

test('all views and personalization fit the viewport at enlarged text and reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 125%; }' });
  for (const view of [
    'Today',
    'My routine',
    'Indoor air',
    'Community',
    'Our approach',
  ]) {
    await page.getByRole('button', { name: view, exact: true }).click();
    const dimensions = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
  }
  await page.getByRole('button', { name: 'Personalize my plan' }).click();
  const bounds = await page.getByRole('dialog').boundingBox();
  const viewport = page.viewportSize();
  expect(bounds).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (!bounds || !viewport)
    throw new Error('Missing dialog or viewport bounds.');
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1);
  await expect(
    page.getByRole('button', { name: 'Save my plan' }),
  ).toBeVisible();
});

test('tablet navigation retains accessible names when its visual labels collapse', async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  for (const view of [
    'Today',
    'My routine',
    'Indoor air',
    'Community',
    'Our approach',
  ]) {
    const button = navigation.getByRole('button', { name: view, exact: true });
    await expect(button).toBeVisible();
    await button.click();
    await expect(button).toHaveAttribute('aria-current', 'page');
  }
  await assertNoSeriousViolations(page);
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});

test('keeps long city views at 320px and the dialog within bounds at 200% text', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Personalize my plan' }).click();
  await page
    .getByRole('combobox', { name: 'Search cities' })
    .fill('Aurangabad');
  await page.getByRole('option', { name: /Chhatrapati Sambhajinagar/ }).click();
  await page.getByRole('button', { name: 'Save my plan' }).click();
  await page.setViewportSize({ width: 320, height: 800 });
  for (const view of ['Today', 'My routine', 'Community']) {
    await page.getByRole('button', { name: view, exact: true }).click();
    const fit = await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth + 1,
    );
    expect(fit).toBe(true);
  }
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  await page.getByRole('button', { name: 'Personalize my plan' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Save my plan' }),
  ).toBeVisible();
  const bounds = await page.getByRole('dialog').boundingBox();
  expect(bounds?.x).toBeGreaterThanOrEqual(0);
  expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(321);
});

test('keeps the AQI value together at narrow widths and enlarged text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/');
  for (const size of ['100%', '200%']) {
    await page.addStyleTag({ content: `html { font-size: ${size}; }` });
    const score = page.locator('.aqi-number');
    await expect(score).toHaveText('342');
    const layout = await score.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const bounds = element.getBoundingClientRect();
      return {
        lines: range.getClientRects().length,
        right: bounds.right,
        width: document.documentElement.clientWidth,
        overflow: document.documentElement.scrollWidth,
      };
    });
    expect(layout.lines).toBe(1);
    expect(layout.right).toBeLessThanOrEqual(layout.width);
    expect(layout.overflow).toBeLessThanOrEqual(layout.width + 1);
  }
});
