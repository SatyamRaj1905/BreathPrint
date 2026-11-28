import {
  assistantResponseSchema,
  type AssistantRequest,
} from '@/domain/contracts';
import { createFallback } from '@/domain/fallback';

export async function askAssistant(
  request: AssistantRequest,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
) {
  try {
    const response = await fetcher('/api/assistant', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
      signal,
    });
    if (response.status === 401) return createFallback(request, 'unauthorized');
    if (response.status === 429) return createFallback(request, 'limited');
    if (!response.ok) return createFallback(request, 'unavailable');
    const raw: unknown = await response.json();
    const parsed = assistantResponseSchema.safeParse(raw);
    return parsed.success ? parsed.data : createFallback(request, 'invalid');
  } catch {
    return createFallback(request, 'offline');
  }
}
