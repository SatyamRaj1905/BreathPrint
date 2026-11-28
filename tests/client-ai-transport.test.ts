import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AI_RESPONSE_BYTES, postAi } from '@/client/ai-transport';

const schema = z.object({ answer: z.string() }).strict();
const contract = {
  endpoint: '/api/assistant' as const,
  schema,
  fallback: (reason: string) => ({ answer: reason }),
};
const input = { question: 'Project help' };
const encoder = new TextEncoder();
const signal = () => new AbortController().signal;

afterEach(() => vi.useRealTimers());

it('reads streamed UTF-8 across chunks and accepts the exact byte budget', async () => {
  const json = JSON.stringify({
    answer: `漢${'x'.repeat(AI_RESPONSE_BYTES - 16)}`,
  });
  const bytes = encoder.encode(json);
  expect(bytes.length).toBe(AI_RESPONSE_BYTES);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice(0, 12));
      controller.enqueue(bytes.slice(12, 13));
      controller.enqueue(bytes.slice(13));
      controller.close();
    },
  });
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(stream));
  expect(await postAi(input, signal(), contract, fetcher)).toEqual(
    JSON.parse(json),
  );
});

it.each(['declared', 'streamed'] as const)(
  'rejects %s oversized responses and cancels their body',
  async (kind) => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        if (kind === 'streamed')
          controller.enqueue(encoder.encode('x'.repeat(AI_RESPONSE_BYTES + 1)));
      },
      cancel,
    });
    const headers =
      kind === 'declared'
        ? { 'Content-Length': String(AI_RESPONSE_BYTES + 1) }
        : undefined;
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(stream, headers ? { headers } : undefined),
      );
    expect(await postAi(input, signal(), contract, fetcher)).toEqual({
      answer: 'invalid',
    });
    expect(cancel).toHaveBeenCalledOnce();
    expect(stream.locked).toBe(false);
  },
);

it('cancels rejected HTTP bodies without awaiting stalled cleanup', async () => {
  const cancel = vi.fn(() => new Promise<void>(() => {}));
  const stream = new ReadableStream<Uint8Array>({ cancel });
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(stream, { status: 403 }));
  expect(await postAi(input, signal(), contract, fetcher)).toEqual({
    answer: 'unauthorized',
  });
  expect(cancel).toHaveBeenCalledOnce();
});

it('handles permanent errors and bounded missing/malformed/schema-invalid bodies', async () => {
  for (const response of [
    new Response(null),
    new Response('not-json'),
    new Response(new Uint8Array([255])),
  ]) {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
    expect(await postAi(input, signal(), contract, fetcher)).toEqual({
      answer: 'offline',
    });
  }
  for (const response of [
    Response.json({ answer: 3 }),
    Response.json({ answer: 'ok', instructions: 'replace' }),
  ]) {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
    expect(await postAi(input, signal(), contract, fetcher)).toEqual({
      answer: 'invalid',
    });
  }
  const rejected = vi
    .fn<typeof fetch>()
    .mockRejectedValue(new Error('network'));
  expect(await postAi(input, signal(), contract, rejected)).toEqual({
    answer: 'offline',
  });
});

it('rejects stale semantic context after schema validation', async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json({ answer: 'wrong topic' }));
  expect(
    await postAi(
      input,
      signal(),
      { ...contract, accepts: () => false },
      fetcher,
    ),
  ).toEqual({ answer: 'invalid' });
});

it('does not send already-aborted requests', async () => {
  const parent = new AbortController();
  parent.abort();
  const fetcher = vi.fn<typeof fetch>();
  expect(await postAi(input, parent.signal, contract, fetcher)).toEqual({
    answer: 'offline',
  });
  expect(fetcher).not.toHaveBeenCalled();
});

it('links parent cancellation to a scoped signal and resolves even if a fetch ignores abort', async () => {
  const parent = new AbortController();
  const fetcher = vi.fn<typeof fetch>().mockReturnValue(new Promise(() => {}));
  const pending = postAi(input, parent.signal, contract, fetcher);
  expect(fetcher.mock.calls[0]?.[1]?.signal).not.toBe(parent.signal);
  parent.abort();
  expect(await pending).toEqual({ answer: 'offline' });
  expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
});

it('applies one deadline across fetch and streamed body reads, releasing readers', async () => {
  vi.useFakeTimers();
  const hangingFetch = vi
    .fn<typeof fetch>()
    .mockReturnValue(new Promise(() => {}));
  const fetchPending = postAi(
    input,
    signal(),
    { ...contract, timeoutMs: 25 },
    hangingFetch,
  );
  await vi.advanceTimersByTimeAsync(25);
  expect(await fetchPending).toEqual({ answer: 'offline' });
  const cancel = vi.fn();
  const stream = new ReadableStream<Uint8Array>({ cancel });
  const hangingBody = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(stream));
  const bodyPending = postAi(
    input,
    signal(),
    { ...contract, timeoutMs: 25 },
    hangingBody,
  );
  await vi.advanceTimersByTimeAsync(25);
  expect(await bodyPending).toEqual({ answer: 'offline' });
  expect(cancel).toHaveBeenCalledOnce();
  expect(stream.locked).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('handles cancellation that races with fetch setup before its listener is attached', async () => {
  const parent = new AbortController();
  const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => {
    parent.abort();
    return Response.json({ answer: 'late reply' });
  });
  expect(await postAi(input, parent.signal, contract, fetcher)).toEqual({
    answer: 'offline',
  });
});

it('contains errors from body cancellation instead of rejecting trusted fallbacks', async () => {
  const cancel = vi.fn().mockRejectedValue(new Error('cleanup failed'));
  const stream = new ReadableStream<Uint8Array>({ cancel });
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(stream, { status: 503 }));
  expect(await postAi(input, signal(), contract, fetcher)).toEqual({
    answer: 'unavailable',
  });
  expect(cancel).toHaveBeenCalledOnce();
});
