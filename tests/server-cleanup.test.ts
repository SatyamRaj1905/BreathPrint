import { expect, it, vi } from 'vitest';
import { cancelBody, readBoundedText } from '@/server/body';
import { generateNarrative } from '@/server/gemini';
import { DEFAULT_PROFILE } from '@/domain/planner';
import { readConfig } from '@/server/config';
import { createFallback } from '@/domain/fallback';

const request = { profile: DEFAULT_PROFILE, goal: 'home' as const };
const config = readConfig({ GEMINI_API_KEY: 'cleanup-test-key' });

function neverSettlingCleanup(bytes: Uint8Array) {
  const cancel = vi.fn(() => new Promise<void>(() => {}));
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
    },
    cancel,
  });
  return { stream, cancel };
}

it('returns the size error without waiting for a stalled stream cancellation', async () => {
  const { stream, cancel } = neverSettlingCleanup(new Uint8Array(5));
  await expect(
    readBoundedText(stream, 4, AbortSignal.timeout(10)),
  ).rejects.toMatchObject({ code: 'BODY_TOO_LARGE', status: 413 });
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(stream.locked).toBe(false);
});

it('cancels and unlocks an invalid UTF-8 stream without waiting for cleanup', async () => {
  const { stream, cancel } = neverSettlingCleanup(new Uint8Array([255]));
  await expect(readBoundedText(stream, 4)).rejects.toBeInstanceOf(TypeError);
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(stream.locked).toBe(false);
});

it('contains cleanup failures and accepts missing bodies', async () => {
  cancelBody(null);
  cancelBody(undefined);
  const cancel = vi.fn().mockRejectedValue(new Error('cleanup failed'));
  cancelBody({ cancel });
  await Promise.resolve();
  expect(cancel).toHaveBeenCalledTimes(1);
});

it('retries a failed response even when its abandoned-body cancellation stalls', async () => {
  const first = neverSettlingCleanup(new Uint8Array([1]));
  const fallback = createFallback(request);
  const narrative = {
    introduction: fallback.introduction,
    actionIds: fallback.actionIds,
    actionReasons: fallback.actionReasons,
  };
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(first.stream, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json({
        candidates: [
          {
            finishReason: 'STOP',
            content: { parts: [{ text: JSON.stringify(narrative) }] },
          },
        ],
      }),
    );
  await expect(
    generateNarrative(request, config, { fetcher, deadlineMs: 20 }),
  ).resolves.toEqual({ ok: true, value: narrative });
  expect(first.cancel).toHaveBeenCalledTimes(1);
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  expect(fetcher.mock.calls[1]?.[1]?.signal?.aborted).toBe(true);
});

it('cancels a permanent HTTP failure and aborts the provider signal on return', async () => {
  const failed = neverSettlingCleanup(new Uint8Array([1]));
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(failed.stream, { status: 401 }));
  await expect(
    generateNarrative(request, config, { fetcher, deadlineMs: 20 }),
  ).resolves.toEqual({ ok: false, reason: 'unavailable' });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(failed.cancel).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
});
