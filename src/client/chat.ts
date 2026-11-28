import {
  chatResponseSchema,
  type ChatRequest,
  type ChatResponse,
} from '@/domain/chat-contracts';
import { createChatFallback, selectChatTopic } from '@/domain/chat-answer';
import { postAi } from './ai-transport';

export function askChat(
  request: ChatRequest,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<ChatResponse> {
  return postAi(
    request,
    signal,
    {
      endpoint: '/api/chat',
      schema: chatResponseSchema,
      fallback: (reason) => createChatFallback(request, reason),
      accepts: (response) => response.topic === selectChatTopic(request),
    },
    fetcher,
  );
}
