import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { DEFAULT_PROFILE, createPlan } from '../../src/domain/planner';
import { createFallback } from '../../src/domain/fallback';
import { createCommunityText } from '../../src/domain/export';
import { assertNoSeriousViolations } from './support/accessibility';
import { personalizeSevereScenario, severeProfile } from './support/plan';

test('personalizes a severe-air plan, tracks real actions, explains impact and downloads the same community plan', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(
    page.getByText('Illustrative scenario', { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/${testInfo.project.name}-dashboard.png`,
    fullPage: true,
  });
  await personalizeSevereScenario(page);
  await expect(
    page.getByText('Your entered reading', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('450', { exact: true })).toBeVisible();
  await expect(page.getByText('Severe', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mumbai' })).toBeVisible();
  await expect(
    page.getByText('Thoughtfully tailored for your household of 3.', {
      exact: false,
    }),
  ).toBeVisible();
  const routine = page.getByRole('region', {
    name: 'Your clean-air day, made doable.',
  });
  for (const action of createPlan(severeProfile).actions) {
    await expect(
      routine.getByRole('heading', { name: action.title, exact: true }),
    ).toBeVisible();
  }
  const commute = routine.getByRole('checkbox', {
    name: 'Complete: Keep your shared-transport routine',
  });
  await commute.check();
  await expect(commute).toBeChecked();
  await expect(
    page.getByRole('progressbar', { name: 'Completed actions' }),
  ).toHaveAttribute('aria-valuenow', '1');
  const impact = page.getByRole('region', {
    name: 'Small steps. Real intention.',
  });
  await expect(impact).toContainText('0.00');
  await page.reload();
  await expect(
    page.getByRole('checkbox', {
      name: 'Complete: Keep your shared-transport routine',
    }),
  ).toBeChecked();
  await expect(page.getByText('450', { exact: true })).toBeVisible();
  await page
    .getByRole('button', { name: 'How we calculate your impact' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Understand the estimate' }),
  ).toBeVisible();
  await expect(
    page.getByText(/approximate US gasoline-car tailpipe factor/),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'CPCB: Indian National Air Quality Index' }),
  ).toHaveAttribute(
    'href',
    'https://airquality.cpcb.gov.in/ccr_docs/About_AQI.pdf',
  );
  await page.getByRole('button', { name: 'Community', exact: true }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download community plan' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('breathprint-community-plan.txt');
  const downloadedPath = await download.path();
  expect(downloadedPath).not.toBeNull();
  if (!downloadedPath) throw new Error('The community plan did not download.');
  const text = await readFile(downloadedPath, 'utf8');
  expect(text).toBe(
    createCommunityText(createPlan(severeProfile), ['commute']),
  );
  expect(text).toContain(
    'User-entered reading — freshness not independently verified',
  );
  expect(text).toContain('[done] Keep your shared-transport routine');
  expect(errors).toEqual([]);
});

test('offline AI keeps the canonical fallback and lets a changed goal recover locally', async ({
  page,
  context,
}) => {
  await page.goto('/');
  const assistant = page.getByRole('region', {
    name: 'A little guidance, just for you.',
  });
  await context.setOffline(true);
  await assistant.getByRole('button', { name: 'Explain my plan' }).click();
  await expect(
    assistant.getByText('Connection interrupted · showing trusted guidance'),
  ).toBeVisible();
  const familyFallback = createFallback(
    { profile: DEFAULT_PROFILE, goal: 'family' },
    'offline',
  );
  await expect(assistant).toContainText(familyFallback.introduction);
  await expect(assistant.getByRole('listitem').locator('strong')).toHaveText(
    familyFallback.actionIds.map(
      (id) =>
        createPlan(DEFAULT_PROFILE).actions.find((action) => action.id === id)
          ?.title ?? '',
    ),
  );
  await expect(assistant.getByRole('listitem').locator('span')).toHaveText(
    familyFallback.actionReasons.map((reason) => reason.explanation),
  );
  await assistant
    .getByLabel('What would you like help with?')
    .selectOption('community');
  await assistant.getByRole('button', { name: 'Explain my plan' }).click();
  await expect(assistant).toContainText(
    createFallback({ profile: DEFAULT_PROFILE, goal: 'community' }, 'offline')
      .introduction,
  );
  await expect(
    assistant.getByRole('button', { name: 'Explain my plan' }),
  ).toBeEnabled();
  await expect(
    page.getByRole('checkbox', { name: 'Complete: Start a no-idling pickup' }),
  ).toBeEnabled();
  await context.setOffline(false);
});

test('corrupted storage falls back safely and unavailable storage permits session changes', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('breathprint-e2e-initialized')) {
      localStorage.setItem('breathprint:v1', '{corrupt');
      sessionStorage.setItem('breathprint-e2e-initialized', '1');
    }
  });
  await page.goto('/');
  await expect(page.getByText('342', { exact: true })).toBeVisible();
  await expect(page.getByRole('status')).toContainText(
    'Device storage is unavailable',
  );
  await page
    .getByRole('checkbox', { name: 'Complete: Make home a smoke-free space' })
    .check();
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '1',
  );
  await page.reload();
  await expect(page.getByText('342', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('checkbox', {
      name: 'Complete: Make home a smoke-free space',
    }),
  ).toBeChecked();
  await expect(
    page.getByText(/Device storage is unavailable/),
  ).not.toBeVisible();
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage is blocked.', 'SecurityError');
      },
    });
  });
  await page.reload();
  await expect(page.getByRole('status')).toContainText(
    'Device storage is unavailable',
  );
  await personalizeSevereScenario(page);
  await expect(page.getByText('450', { exact: true })).toBeVisible();
  await page
    .getByRole('checkbox', { name: 'Complete: Give one room cleaner air' })
    .check();
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '1',
  );
});

test('makes routine progress reversible and separates hypothetical from completed carbon impact', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'My routine', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'My routine workspace' }),
  ).toBeFocused();
  const comparison = page.getByRole('region', {
    name: 'What if you skipped a car trip?',
  });
  await expect(comparison.getByRole('status')).toContainText('7.97');
  await page.getByRole('slider').focus();
  await page.getByRole('slider').press('End');
  await expect(comparison.getByRole('status')).toContainText('27.89');
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuenow',
    '0',
  );
  const step = () =>
    page.getByRole('checkbox', { name: /Complete: Replace one car/ });
  await step().check();
  await page.getByRole('button', { name: /^Completed/ }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  await page
    .getByRole('button', { name: 'Reset checklist', exact: true })
    .click();
  await expect(page.getByText('Your first step is waiting.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(step()).toBeChecked();
  await step().click();
  await expect(page.getByRole('button', { name: /^Completed/ })).toBeFocused();
  await assertNoSeriousViolations(page);
  await page.getByRole('button', { name: 'Community', exact: true }).click();
  await expect(
    page.getByRole('region', { name: 'A little guidance, just for you.' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'BreathPrint home' }).click();
  await expect(
    page.getByRole('button', { name: 'Today', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
});
