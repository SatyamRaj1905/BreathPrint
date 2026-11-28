import 'server-only';
import { chatRequestSchema } from '@/domain/chat-contracts';
import { createChatFallback, selectChatTopic } from '@/domain/chat-answer';
import { answerQuestion } from '@/application/chat-service';
import type { ServerConfig } from './config';
import { parseJsonRequest } from './guard';
import { createLimiter } from './limiter';
import { createAiHandler } from './ai-handler';

export function createChatHandler(
  config: ServerConfig,
  service: typeof answerQuestion = answerQuestion,
  limiter = createLimiter(),
): (request: Request) => Promise<Response> {
  return createAiHandler(
    config,
    {
      parse: (request) =>
        parseJsonRequest(request, config, chatRequestSchema, 8_192),
      fallback: createChatFallback,
      service,
      eligible: (input) =>
        !['unknown', 'safety'].includes(selectChatTopic(input)),
    },
    limiter,
  );
}
