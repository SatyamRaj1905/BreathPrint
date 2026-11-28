import { expect, test } from '@playwright/test';

test('React development debugging, hydration and HMR work under the development CSP', async ({
  page,
}) => {
  const errors: string[] = [];
  let hmrConnected = false;
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
    if (message.text() === '[HMR] connected') hmrConnected = true;
  });
  await page.addInitScript(() => {
    window.addEventListener('securitypolicyviolation', (event) => {
      console.error(`CSP violation: ${event.violatedDirective}`);
    });
  });
  const response = await page.goto('/');
  expect(response?.headers()['content-security-policy']).toContain(
    "'unsafe-eval'",
  );
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const complete = page.getByRole('checkbox', {
    name: 'Complete: Make home a smoke-free space',
  });
  await complete.check();
  await expect(complete).toBeChecked();
  await expect.poll(() => hmrConnected).toBe(true);
  expect(errors).toEqual([]);
});
