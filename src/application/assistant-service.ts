import 'server-only';
import type { AssistantRequest, AssistantResponse } from '@/domain/contracts';
import { createFallback } from '@/domain/fallback';
import { generateNarrative } from '@/server/gemini';
import type { ServerConfig } from '@/server/config';

type Generator = typeof generateNarrative;

export async function explainPlan(
  request: AssistantRequest,
  config: ServerConfig,
  generator: Generator = generateNarrative,
): Promise<AssistantResponse> {
  if (!config.apiKey) return createFallback(request, 'no-key');
  const result = await generator(request, config);
  if (!result.ok) return createFallback(request, result.reason);
  return { ...result.value, mode: 'gemini', reason: 'none' };
}
