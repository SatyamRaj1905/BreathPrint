import {
  chatResponseSchema,
  type ChatRequest,
  type ChatResponse,
} from '@/domain/chat-contracts';
import { createChatFallback } from '@/domain/chat-answer';

export async function askChat(
  request: ChatRequest,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<ChatResponse> {
  try {
    const response = await fetcher('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal,
    });
    if (response.status === 401 || response.status === 403)
      return createChatFallback(request, 'unauthorized');
    if (response.status === 429) return createChatFallback(request, 'limited');
    if (!response.ok) return createChatFallback(request, 'unavailable');
    const raw: unknown = await response.json();
    const parsed = chatResponseSchema.safeParse(raw);
    const fallback = createChatFallback(request, 'invalid');
    return parsed.success && parsed.data.topic === fallback.topic
      ? parsed.data
      : fallback;
  } catch {
    return createChatFallback(request, 'offline');
  }
}
