import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function readPolicy(environment: string | undefined) {
  vi.stubEnv('NODE_ENV', environment);
  vi.resetModules();
  const { default: config } = await import('../next.config');
  if (!config.headers) throw new Error('Security headers are required.');
  const definitions = await config.headers();
  const header = definitions
    .flatMap((definition) => definition.headers)
    .find((candidate) => candidate.key === 'Content-Security-Policy');
  if (!header) throw new Error('CSP header is required.');
  return header.value;
}

it('permits React debugging and hot-reload sockets only in development', async () => {
  const policy = await readPolicy('development');
  expect(policy).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval'");
  expect(policy).toContain("connect-src 'self' ws: wss:");
  expect(policy).toContain("frame-ancestors 'none'");
});

it.each(['production', 'test', 'staging', undefined])(
  'keeps eval and cross-origin sockets blocked in %s',
  async (environment) => {
    const policy = await readPolicy(environment);
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).not.toContain('ws:');
    expect(policy).not.toContain('wss:');
    expect(policy.split('; ')).toContain("connect-src 'self'");
    expect(policy.split('; ')).toContain("script-src 'self' 'unsafe-inline'");
  },
);
