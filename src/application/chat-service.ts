import 'server-only';
import type { ChatRequest, ChatResponse } from '@/domain/chat-contracts';
import { createChatFallback } from '@/domain/chat-answer';
import type { ServerConfig } from '@/server/config';
import { generateChatAnswer } from '@/server/chat-gemini';

export async function answerQuestion(
  request: ChatRequest,
  config: ServerConfig,
  generator: typeof generateChatAnswer = generateChatAnswer,
): Promise<ChatResponse> {
  const fallback = createChatFallback(request);
  if (fallback.reason === 'unsupported' || !config.apiKey) return fallback;
  const result = await generator(request, config);
  if (!result.ok) return createChatFallback(request, result.reason);
  return {
    ...result.value,
    topic: fallback.topic,
    mode: 'gemini',
    reason: 'none',
  };
}
