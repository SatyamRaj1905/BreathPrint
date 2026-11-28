import 'server-only';
import { chatAnswerSchema, type ChatRequest } from '@/domain/chat-contracts';
import type { ServerConfig } from './config';
import { generateJson, type ProviderDependencies } from './gemini-transport';
import { buildChatPrompt, CHAT_JSON_SCHEMA } from './chat-prompt';

export function generateChatAnswer(
  request: ChatRequest,
  config: ServerConfig,
  dependencies?: ProviderDependencies,
) {
  return generateJson(
    {
      prompt: () => buildChatPrompt(request),
      jsonSchema: CHAT_JSON_SCHEMA,
      parse: (value) => chatAnswerSchema.parse(value),
    },
    config,
    dependencies,
  );
}
