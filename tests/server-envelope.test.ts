import { expect, it, vi } from 'vitest';
import { generateNarrative } from '@/server/gemini';
import { readConfig } from '@/server/config';
import { DEFAULT_PROFILE } from '@/domain/planner';
import { createFallback } from '@/domain/fallback';

const input = { profile: DEFAULT_PROFILE, goal: 'home' as const };
const config = readConfig({ GEMINI_API_KEY: 'envelope-test-key' });
const fallback = createFallback(input);
const narrative = {
  introduction: fallback.introduction,
  actionIds: fallback.actionIds,
  actionReasons: fallback.actionReasons,
};

function respond(parts: unknown[]) {
  return vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      candidates: [{ finishReason: 'STOP', content: { parts } }],
    }),
  );
}

it('accepts an opaque thought signature attached to a valid final text part', async () => {
  const fetcher = respond([
    {
      text: JSON.stringify(narrative),
      thoughtSignature: 'opaque-provider-signature',
    },
  ]);
  await expect(
    generateNarrative(input, config, { fetcher, deadlineMs: 100 }),
  ).resolves.toEqual({ ok: true, value: narrative });
});

it('does not concatenate provider thought summaries into the structured answer', async () => {
  const fetcher = respond([
    {
      text: 'Untrusted internal summary, never user-facing JSON.',
      thought: true,
    },
    {
      text: JSON.stringify(narrative),
      thought: false,
      thoughtSignature: 'opaque',
    },
  ]);
  await expect(
    generateNarrative(input, config, { fetcher, deadlineMs: 100 }),
  ).resolves.toEqual({ ok: true, value: narrative });
});

it.each([
  { parts: [{ text: JSON.stringify(narrative), thoughtSignature: 123 }] },
  { parts: [{ text: JSON.stringify(narrative), thought: 'yes' }] },
  {
    parts: [
      { text: JSON.stringify(narrative), unknownPayload: 'invented metadata' },
    ],
  },
  { parts: [{ text: 'Only internal reasoning.', thought: true }] },
])(
  'rejects malformed metadata and responses without an actual answer',
  async ({ parts }) => {
    const fetcher = respond(parts);
    await expect(
      generateNarrative(input, config, { fetcher, deadlineMs: 100 }),
    ).resolves.toEqual({ ok: false, reason: 'invalid' });
  },
);
