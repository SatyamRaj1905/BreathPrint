import { expect, it, vi } from 'vitest';
import { askChat } from '@/client/chat';
import { createChatFallback } from '@/domain/chat-answer';
import { DEFAULT_PROFILE } from '@/domain/planner';

const request = { question: 'Is the AQI live?', profile: DEFAULT_PROFILE };

it('sends only the bounded chat contract and validates a successful reply', async () => {
  const answer = {
    ...createChatFallback(request),
    mode: 'gemini',
    reason: 'none',
  };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json(answer));
  const controller = new AbortController();
  expect(await askChat(request, controller.signal, fetcher)).toEqual(answer);
  expect(fetcher).toHaveBeenCalledWith('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal: expect.any(AbortSignal),
  });
});

it.each([
  [401, 'unauthorized'],
  [403, 'unauthorized'],
  [429, 'limited'],
  [500, 'unavailable'],
] as const)(
  'preserves canonical chat fallback for HTTP %s',
  async (status, reason) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('', { status }));
    expect(
      await askChat(request, new AbortController().signal, fetcher),
    ).toEqual(createChatFallback(request, reason));
  },
);

it.each([
  { ...createChatFallback(request), html: '<script>bad</script>' },
  { ...createChatFallback(request), answer: '' },
  { ...createChatFallback(request), mode: 'gemini' },
  { ...createChatFallback(request), topic: 'indoor' },
])(
  'rejects malformed, misleading and wrong-topic responses',
  async (answer) => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json(answer));
    expect(
      await askChat(request, new AbortController().signal, fetcher),
    ).toEqual(createChatFallback(request, 'invalid'));
  },
);

it.each([
  vi.fn<typeof fetch>().mockRejectedValue(new Error('offline')),
  vi.fn<typeof fetch>().mockResolvedValue(new Response('not json')),
])(
  'keeps project answers available when the request or JSON fails',
  async (fetcher) => {
    expect(
      await askChat(request, new AbortController().signal, fetcher),
    ).toEqual(createChatFallback(request, 'offline'));
  },
);
