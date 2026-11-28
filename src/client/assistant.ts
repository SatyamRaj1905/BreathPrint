import {
  assistantResponseSchema,
  type AssistantRequest,
} from '@/domain/contracts';
import { createFallback } from '@/domain/fallback';
import { postAi } from './ai-transport';

export function askAssistant(
  request: AssistantRequest,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
) {
  return postAi(
    request,
    signal,
    {
      endpoint: '/api/assistant',
      schema: assistantResponseSchema,
      fallback: (reason) => createFallback(request, reason),
    },
    fetcher,
  );
}
