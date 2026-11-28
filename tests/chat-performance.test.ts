import { mkdir, writeFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { CHAT_TOPICS } from '@/domain/chat-contracts';
import { chatTopicAnswer, createChatFallback } from '@/domain/chat-answer';
import { CHAT_SUGGESTIONS } from '@/domain/chat-knowledge';
import { DEFAULT_PROFILE } from '@/domain/planner';
import { buildChatPrompt } from '@/server/chat-prompt';
import { COMMUTES } from '@/domain/contracts';

it('measures bounded FAQ answers and prompt bytes for worst-size Unicode and escaped questions', async () => {
  let largestChatPromptBytes = 0;
  let largestAnswerCharacters = 0;
  let samples = 0;
  for (const commute of COMMUTES) {
    for (const purifier of [false, true]) {
      const profile = {
        ...DEFAULT_PROFILE,
        commute,
        purifier,
        householdSize: 12,
      };
      for (const topic of CHAT_TOPICS) {
        const answer = chatTopicAnswer(topic, profile);
        largestAnswerCharacters = Math.max(
          largestAnswerCharacters,
          answer.length,
        );
      }
      for (const suggestion of CHAT_SUGGESTIONS) {
        for (const padding of ['\u0000', '漢', 'x']) {
          const question = suggestion + padding.repeat(500 - suggestion.length);
          const request = { profile, question };
          const prompt = buildChatPrompt(request);
          largestChatPromptBytes = Math.max(
            largestChatPromptBytes,
            Buffer.byteLength(prompt, 'utf8'),
          );
          expect(createChatFallback(request).answer.length).toBeLessThanOrEqual(
            1_200,
          );
          samples += 1;
        }
      }
    }
  }
  expect(largestChatPromptBytes).toBeLessThanOrEqual(6_000);
  expect(largestAnswerCharacters).toBeLessThanOrEqual(1_200);
  await mkdir('test-results', { recursive: true });
  await writeFile(
    'test-results/chat-performance.json',
    JSON.stringify(
      {
        samples,
        largestChatPromptBytes,
        promptBudget: 6_000,
        largestAnswerCharacters,
        answerBudget: 1_200,
        scope:
          'Local bounded FAQ/profile samples with 500-character questions; not model or deployed latency.',
      },
      null,
      2,
    ),
  );
});
