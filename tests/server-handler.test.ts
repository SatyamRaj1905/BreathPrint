import { describe, expect, it, vi } from 'vitest';
import { createAssistantHandler } from '@/server/handler';
import { readConfig } from '@/server/config';
import { DEFAULT_PROFILE } from '@/domain/planner';
import { createFallback } from '@/domain/fallback';
import type { AssistantRequest } from '@/domain/contracts';
import type { explainPlan } from '@/application/assistant-service';

const input: AssistantRequest = { profile: DEFAULT_PROFILE, goal: 'family' };
const config = readConfig({
  GEMINI_API_KEY: 'secret-test',
  NODE_ENV: 'production',
  APP_ORIGIN: 'https://example.com',
});
const request = (body = JSON.stringify(input), origin = config.origin) =>
  new Request(config.origin, {
    method: 'POST',
    body,
    headers: {
      origin,
      'content-type': 'application/json',
    },
  });

describe('assistant HTTP integration', () => {
  it('keeps demo usable without a key or production capability', async () => {
    const service = vi.fn<typeof explainPlan>();
    const response = await createAssistantHandler(
      { ...config, apiKey: '' },
      service,
    )(request());
    expect(await response.json()).toEqual(createFallback(input, 'no-key'));
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(service).not.toHaveBeenCalled();
  });
  it('allows same-origin visitors without a code and rejects misconfigured production', async () => {
    const service = vi
      .fn<typeof explainPlan>()
      .mockResolvedValue(createFallback(input, 'unavailable'));
    const handler = createAssistantHandler(config, service);
    expect(await (await handler(request())).json()).toEqual(
      createFallback(input, 'unavailable'),
    );
    expect(service).toHaveBeenCalledTimes(1);
    const unready = createAssistantHandler(
      { ...config, origin: 'http://example.com' },
      service,
    );
    const response = await unready(
      new Request('http://example.com', {
        method: 'POST',
        body: JSON.stringify(input),
        headers: {
          origin: 'http://example.com',
          'content-type': 'application/json',
        },
      }),
    );
    expect(await response.json()).toEqual(createFallback(input, 'unavailable'));
    expect(service).toHaveBeenCalledTimes(1);
  });
  it('composes one service and releases leases on errors without leaking details', async () => {
    const service = vi
      .fn<typeof explainPlan>()
      .mockRejectedValueOnce(new Error('provider-secret'))
      .mockResolvedValue(createFallback(input, 'unavailable'));
    const handler = createAssistantHandler(config, service);
    const failed = await handler(request());
    expect(failed.status).toBe(503);
    expect(await failed.json()).toEqual({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'The assistant is temporarily unavailable.',
      },
    });
    expect(await (await handler(request())).json()).toEqual(
      createFallback(input, 'unavailable'),
    );
    expect(service).toHaveBeenCalledTimes(2);
  });
  it('rejects bad origins/bodies before invocation with stable safe error codes', async () => {
    const service = vi.fn<typeof explainPlan>();
    const handler = createAssistantHandler(config, service);
    const origin = await handler(
      request(JSON.stringify(input), 'https://evil.example'),
    );
    expect(origin.status).toBe(403);
    expect(await origin.json()).toMatchObject({
      error: { code: 'ORIGIN_REJECTED' },
    });
    const malformed = await handler(request('{'));
    expect(malformed.status).toBe(400);
    expect(service).not.toHaveBeenCalled();
  });
  it('limits simultaneous requests and resets capacity after completion', async () => {
    let resolve: (() => void) | undefined;
    const pending = new Promise<void>((done) => {
      resolve = done;
    });
    const service = vi.fn<typeof explainPlan>().mockImplementation(async () => {
      await pending;
      return createFallback(input, 'unavailable');
    });
    const handler = createAssistantHandler(config, service);
    const first = handler(request());
    const second = handler(request());
    await vi.waitFor(() => expect(service).toHaveBeenCalledTimes(2));
    expect(await (await handler(request())).json()).toEqual(
      createFallback(input, 'limited'),
    );
    resolve?.();
    await Promise.all([first, second]);
    expect(await (await handler(request())).json()).toEqual(
      createFallback(input, 'unavailable'),
    );
    expect(service).toHaveBeenCalledTimes(3);
  });
});

describe('actual App Router exports', () => {
  it('exposes a secret-free health response and working demo POST route', async () => {
    vi.resetModules();
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('APP_ORIGIN', 'http://localhost:3000');
    try {
      const { GET } = await import('@/app/api/health/route');
      const { POST, runtime } = await import('@/app/api/assistant/route');
      const health = await GET().json();
      expect(health).toEqual({
        status: 'ok',
        aiConfigured: false,
        model: 'gemini-3.1-flash-lite',
        liveReady: false,
      });
      const response = await POST(
        new Request('http://localhost:3000/api/assistant', {
          method: 'POST',
          headers: {
            origin: 'http://localhost:3000',
            'content-type': 'application/json',
          },
          body: JSON.stringify(input),
        }),
      );
      expect(runtime).toBe('nodejs');
      expect(await response.json()).toEqual(createFallback(input, 'no-key'));
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
