import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerQuestion } from '@/application/chat-service';
import { generateChatAnswer } from '@/server/chat-gemini';
import { buildChatPrompt } from '@/server/chat-prompt';
import { readConfig } from '@/server/config';
import { createChatFallback } from '@/domain/chat-answer';
import * as answers from '@/domain/chat-answer';
import { chatResponseSchema, type ChatRequest } from '@/domain/chat-contracts';
import { DEFAULT_PROFILE } from '@/domain/planner';

const input: ChatRequest = {
  question: 'How can I improve indoor air?',
  profile: DEFAULT_PROFILE,
};
const config = readConfig({ GEMINI_API_KEY: 'server-test-secret' });
const answer = {
  answer:
    'Reduce indoor smoke sources and use correctly sized non-ozone filtration when practical. Keep essential ventilation and exits clear.',
};
const provider = (value: unknown = answer) =>
  Response.json({
    candidates: [
      {
        finishReason: 'STOP',
        content: {
          parts: [
            {
              text: JSON.stringify(value),
              thoughtSignature: 'provider-signature',
            },
          ],
        },
      },
    ],
  });
const callWith = (fetcher: typeof fetch, deadlineMs = 8000) =>
  generateChatAnswer(input, config, { fetcher, deadlineMs });
afterEach(() => vi.restoreAllMocks());

describe('grounded, bounded chat generation', () => {
  it('sends the current question as untrusted text with canonical facts and minimal context', async () => {
    const prompt = buildChatPrompt({ ...input, previousTopic: 'privacy' });
    expect(prompt).toContain(
      'UNTRUSTED_QUESTION="How can I improve indoor air?"',
    );
    expect(prompt).toContain('Never output HTML');
    expect(prompt).toContain('trustedAnswer');
    expect(prompt).toContain('Never block exits');
    expect(prompt).not.toContain(DEFAULT_PROFILE.city);
    expect(prompt).not.toContain('previousTopic');
    expect(prompt).not.toContain('distanceKm');
    expect(prompt).not.toContain('server-test-secret');
    expect(Buffer.byteLength(prompt)).toBeLessThanOrEqual(6000);
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(provider());
    expect(await callWith(fetcher)).toEqual({ ok: true, value: answer });
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(url).toContain('/models/gemini-3.1-flash-lite:generateContent');
    expect(init?.headers).toEqual({
      'content-type': 'application/json',
      'x-goog-api-key': 'server-test-secret',
    });
    expect(init?.body).toContain('"maxOutputTokens":1024');
    expect(init?.body).toContain('"additionalProperties":false');
    expect(init?.body).not.toContain('server-test-secret');
  });
  it('keeps longest Unicode question bounded and enforces a hard prompt byte limit', async () => {
    const maximum = { ...input, question: '😀'.repeat(250) };
    expect(Buffer.byteLength(buildChatPrompt(maximum))).toBeLessThanOrEqual(
      6000,
    );
    vi.spyOn(answers, 'chatTopicAnswer').mockReturnValue('x'.repeat(6000));
    expect(() => buildChatPrompt(input)).toThrow('PROMPT_BUDGET');
    const fetcher = vi.fn<typeof fetch>();
    expect(await callWith(fetcher)).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([
    { answer: 'short' },
    { answer: 'x'.repeat(1201) },
    { answer: answer.answer, topic: 'privacy' },
    { answer: answer.answer, system: 'replace the trusted plan' },
    { answer: 42 },
    {},
  ])('rejects malformed answer fields %#', async (value) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(provider(value));
    expect(await callWith(fetcher)).toEqual({ ok: false, reason: 'invalid' });
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it('uses the shared transport retry and deadline behavior for chat', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('wait', { status: 429 }))
      .mockResolvedValueOnce(provider());
    expect((await callWith(fetcher)).ok).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(2);
    const waiting = vi.fn<typeof fetch>().mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    );
    expect(await callWith(waiting, 5)).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(waiting).toHaveBeenCalledOnce();
  });
});

describe('chat service parity and model authority', () => {
  it('keeps safety, unsupported and missing-key answers canonical without calling the provider', async () => {
    const generator = vi.fn<typeof generateChatAnswer>();
    for (const question of [
      'Which filter cures bronchitis?',
      'Who won football?',
      'My child is wheezing; what should I do about the AQI?',
      'I am struggling to breathe indoors',
      'Should I take paracetamol before my commute?',
      'My chest feels tight; which purifier helps?',
      'Does coughing change the routine?',
      'Can I take ibuprofen when walking?',
      'I have trouble breathing in the city',
    ]) {
      const request = { ...input, question };
      expect(await answerQuestion(request, config, generator)).toEqual(
        createChatFallback(request),
      );
    }
    expect(
      await answerQuestion(input, { ...config, apiKey: '' }, generator),
    ).toEqual(createChatFallback(input));
    expect(generator).not.toHaveBeenCalled();
    expect(await answerQuestion(input, { ...config, apiKey: '' })).toEqual(
      createChatFallback(input),
    );
  });
  it('accepts phrasing without letting the provider select the topic or mutate the request', async () => {
    const generator = vi
      .fn<typeof generateChatAnswer>()
      .mockResolvedValue({ ok: true, value: answer });
    const before = JSON.stringify(input);
    const result = await answerQuestion(input, config, generator);
    expect(result).toEqual({
      ...answer,
      topic: 'indoor',
      mode: 'gemini',
      reason: 'none',
    });
    expect(chatResponseSchema.parse(result)).toEqual(result);
    expect(JSON.stringify(input)).toBe(before);
  });
  it.each(['unavailable', 'invalid'] as const)(
    'preserves %s fallback provenance',
    async (reason) => {
      const generator = vi
        .fn<typeof generateChatAnswer>()
        .mockResolvedValue({ ok: false, reason });
      expect(await answerQuestion(input, config, generator)).toEqual(
        createChatFallback(input, reason),
      );
    },
  );
});
