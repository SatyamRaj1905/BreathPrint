import { expect, it, vi } from 'vitest';
import { askAssistant } from '@/client/assistant';
import { DEFAULT_PROFILE } from '@/domain/planner';
import { createFallback } from '@/domain/fallback';
const request = { profile: DEFAULT_PROFILE, goal: 'family' as const };
it('validates a response and sends only the canonical contract without a visitor credential', async () => {
  const response = createFallback(request);
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json(response));
  expect(
    await askAssistant(request, new AbortController().signal, fetcher),
  ).toEqual(response);
  expect(fetcher).toHaveBeenCalledWith(
    '/api/assistant',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(request),
      headers: {
        'Content-Type': 'application/json',
      },
    }),
  );
});
it.each([
  [401, 'unauthorized'],
  [403, 'unauthorized'],
  [429, 'limited'],
  [500, 'unavailable'],
] as const)('uses canonical fallback for HTTP %s', async (status, reason) => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response('', { status }));
  expect(
    await askAssistant(request, new AbortController().signal, fetcher),
  ).toEqual(createFallback(request, reason));
});
it('rejects unknown response fields rather than rendering untrusted data', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ ...createFallback(request), html: '<script>' }),
    );
  expect(
    await askAssistant(request, new AbortController().signal, fetcher),
  ).toEqual(createFallback(request, 'invalid'));
});
it.each([
  vi.fn<typeof fetch>().mockRejectedValue(Error('offline')),
  vi.fn<typeof fetch>().mockResolvedValue(new Response('not json')),
])('retains canonical advice when network or JSON fails', async (fetcher) => {
  expect(
    await askAssistant(request, new AbortController().signal, fetcher),
  ).toEqual(createFallback(request, 'offline'));
});

it.each([
  { mode: 'fallback', reason: 'none' },
  { mode: 'gemini', reason: 'offline' },
])('rejects contradictory generation provenance %j', async (status) => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ ...createFallback(request), ...status }),
    );
  expect(
    await askAssistant(request, new AbortController().signal, fetcher),
  ).toEqual(createFallback(request, 'invalid'));
});
