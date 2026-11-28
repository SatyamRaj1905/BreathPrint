import { expect, test, type Page } from '@playwright/test';
import {
  chatRequestSchema,
  chatResponseSchema,
} from '../../src/domain/chat-contracts';
import { createChatFallback } from '../../src/domain/chat-answer';
import { DEFAULT_PROFILE } from '../../src/domain/planner';
import { assertNoSeriousViolations as checkAxe } from './support/accessibility';

async function openChat(page: Page) {
  await page.getByRole('button', { name: 'Open BreathPrint chat' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ask BreathPrint' });
  await expect(
    dialog.getByRole('textbox', { name: 'Your question' }),
  ).toBeFocused();
  return dialog;
}

test('answers common questions with real built-in API guidance, sources and follow-ups without changing the plan', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const completed = page.getByRole('checkbox', {
    name: 'Complete: Make home a smoke-free space',
  });
  await completed.check();
  const dialog = await openChat(page);
  await expect(
    dialog.getByText(/Avoid personal or medical details/),
  ).toBeVisible();
  await checkAxe(page);
  await page.screenshot({
    path: `test-results/${testInfo.project.name}-chat-welcome.png`,
  });
  await dialog
    .getByRole('button', { name: 'Is the AQI live?', exact: true })
    .click();
  const log = dialog.getByRole('log', { name: 'Conversation' });
  await expect(
    log.getByText('Built-in answer · Gemini is not configured', {
      exact: true,
    }),
  ).toBeVisible();
  await expect(log).toContainText(
    'illustrative city scenario, not a live sensor reading or forecast',
  );
  await expect(
    log.getByRole('link', { name: 'CPCB: Indian National Air Quality Index' }),
  ).toHaveAttribute(
    'href',
    'https://airquality.cpcb.gov.in/ccr_docs/About_AQI.pdf',
  );
  const question = dialog.getByRole('textbox', { name: 'Your question' });
  await question.fill('Tell me more');
  await question.press('Enter');
  await expect(log.locator('.chat-turn')).toHaveCount(2);
  await expect(log.locator('.chat-turn').last()).toContainText(
    createChatFallback({
      question: 'Tell me more',
      profile: DEFAULT_PROFILE,
      previousTopic: 'aqi',
    }).answer,
  );
  await expect(log.locator('.chat-turn').last()).toContainText(
    'not a live sensor reading',
  );
  await checkAxe(page);
  await page.screenshot({
    path: `test-results/${testInfo.project.name}-chat-answer.png`,
  });
  await question.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Open BreathPrint chat' }),
  ).toBeFocused();
  await expect(completed).toBeChecked();
  await openChat(page);
  await expect(log.locator('.chat-turn')).toHaveCount(2);
  await dialog.getByRole('button', { name: 'Clear chat', exact: true }).click();
  await expect(log.locator('.chat-turn')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close chat' }).click();
  await page.reload();
  await openChat(page);
  await expect(log.locator('.chat-turn')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('labels controlled Gemini output, rejects malformed answers and recovers offline with current city context', async ({
  page,
}) => {
  let behavior: 'generated' | 'invalid' | 'offline' = 'generated';
  const cities: string[] = [];
  await page.route('**/api/chat', async (route) => {
    const input = chatRequestSchema.parse(route.request().postDataJSON());
    cities.push(input.profile.city);
    expect(route.request().headers()).not.toHaveProperty('x-goog-api-key');
    expect(route.request().postDataJSON()).not.toHaveProperty('history');
    if (behavior === 'offline') return route.abort('failed');
    const output = chatResponseSchema.parse({
      ...createChatFallback(input),
      mode: 'gemini',
      reason: 'none',
    });
    await route.fulfill({
      json:
        behavior === 'invalid'
          ? { ...output, html: '<script>bad()</script>' }
          : output,
    });
  });
  await page.goto('/');
  const dialog = await openChat(page);
  await dialog
    .getByRole('button', { name: 'Is the AQI live?', exact: true })
    .click();
  const log = dialog.getByRole('log', { name: 'Conversation' });
  await expect(
    log.getByText('Gemini answer · check the sources and your plan', {
      exact: true,
    }),
  ).toBeVisible();
  const question = dialog.getByRole('textbox', { name: 'Your question' });
  behavior = 'invalid';
  await question.fill('How can I improve indoor air?');
  await dialog
    .getByRole('button', { name: 'Send question', exact: true })
    .click();
  await expect(log.locator('.chat-turn').last()).toContainText(
    'AI response was rejected',
  );
  await expect(log.locator('.chat-turn').last().getByRole('link')).toHaveCount(
    2,
  );
  await expect(log.locator('script')).toHaveCount(0);
  behavior = 'offline';
  await question.fill('How is my carbon impact calculated?');
  await question.press('Enter');
  await expect(log.locator('.chat-turn').last()).toContainText(
    'request interrupted',
  );
  await expect(log.locator('.chat-turn').last()).toContainText(
    createChatFallback(
      {
        question: 'How is my carbon impact calculated?',
        profile: DEFAULT_PROFILE,
      },
      'offline',
    ).answer,
  );
  behavior = 'generated';
  await dialog.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(log.locator('.chat-turn').last()).toContainText('Gemini answer');
  await dialog.getByRole('button', { name: 'Close chat' }).click();
  await page.getByRole('button', { name: 'Personalize my plan' }).click();
  const profile = page.getByRole('dialog', { name: 'Make it your everyday.' });
  await profile.getByRole('combobox', { name: 'Search cities' }).fill('Bombay');
  await profile.getByRole('option', { name: /^Mumbai.*Maharashtra/ }).click();
  await profile.getByRole('button', { name: 'Cancel', exact: true }).click();
  await openChat(page);
  await expect(log.locator('.chat-turn')).toHaveCount(0);
  await dialog
    .getByRole('button', { name: 'Is the AQI live?', exact: true })
    .click();
  await expect(log.locator('.chat-turn').last()).toContainText('164');
  expect(cities.at(-1)).toBe('Mumbai');
});

test('stops late replies, bounds the conversation and fits narrow enlarged-text layouts', async ({
  page,
}) => {
  let release: (() => void) | undefined;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  let count = 0;
  await page.route('**/api/chat', async (route) => {
    const input = chatRequestSchema.parse(route.request().postDataJSON());
    count += 1;
    if (count === 1) {
      await delayed;
      await route
        .fulfill({
          json: {
            ...createChatFallback(input),
            answer: 'This late answer must never replace a stopped response.',
          },
        })
        .catch(() => undefined);
      return;
    }
    await route.fulfill({ json: createChatFallback(input) });
  });
  await page.goto('/');
  const dialog = await openChat(page);
  await dialog
    .getByRole('button', { name: 'What is BreathPrint?', exact: true })
    .click();
  await expect(
    dialog.getByRole('button', { name: 'Stop answer', exact: true }),
  ).toBeVisible();
  await expect.poll(() => count).toBe(1);
  await dialog
    .getByRole('button', { name: 'Stop answer', exact: true })
    .click();
  release?.();
  const log = dialog.getByRole('log', { name: 'Conversation' });
  await expect(log).toContainText('request interrupted');
  const question = dialog.getByRole('textbox', { name: 'Your question' });
  for (let index = 1; index <= 7; index += 1) {
    await question.fill(`What is BreathPrint? Question ${index}`);
    await question.press('Enter');
    await expect(log.locator('.chat-turn').last()).toContainText(
      'Gemini is not configured',
    );
  }
  await expect(log.locator('.chat-turn')).toHaveCount(6);
  await expect(log).not.toContainText('This late answer');
  await expect(log).not.toContainText('Question 1');
  await dialog.getByRole('button', { name: 'Clear chat', exact: true }).click();
  await expect(
    dialog.getByRole('button', { name: 'Send question', exact: true }),
  ).toBeDisabled();
  await page.setViewportSize({ width: 320, height: 700 });
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });
  await question.scrollIntoViewIfNeeded();
  const bounds = await dialog.boundingBox();
  expect(bounds?.x).toBeGreaterThanOrEqual(0);
  expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(321);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(question).toHaveAttribute('maxlength', '500');
  await checkAxe(page);
  await question.press('Escape');
  await expect(
    page.getByRole('button', { name: 'Open BreathPrint chat' }),
  ).toBeFocused();
});

test('chat API rejects hostile boundaries and returns bounded, source-grounded fallback JSON', async ({
  request,
}) => {
  const body = {
    question: 'Is the AQI live?',
    profile: {
      city: 'New Delhi',
      aqi: 342,
      aqiSource: 'scenario',
      householdSize: 4,
      sensitive: true,
      commute: 'car',
      distanceKm: 8,
      purifier: false,
    },
  };
  const headers = {
    origin: 'http://localhost:3100',
    'content-type': 'application/json',
  };
  const response = await request.post('/api/chat', { headers, data: body });
  expect(response.status()).toBe(200);
  expect(chatResponseSchema.parse(await response.json())).toEqual(
    createChatFallback(chatRequestSchema.parse(body)),
  );
  expect(response.headers()['cache-control']).toBe('no-store');
  const hostile = await request.post('/api/chat', {
    headers: { ...headers, origin: 'https://evil.example' },
    data: body,
  });
  expect(hostile.status()).toBe(403);
  const oversized = await request.post('/api/chat', {
    headers,
    data: 'x'.repeat(8_193),
  });
  expect(oversized.status()).toBe(413);
  const invalid = await request.post('/api/chat', {
    headers,
    data: { ...body, history: [] },
  });
  expect(invalid.status()).toBe(400);
});
