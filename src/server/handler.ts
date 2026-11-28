import 'server-only';
import { createFallback } from '@/domain/fallback';
import { explainPlan } from '@/application/assistant-service';
import type { ServerConfig } from './config';
import { parseRequest } from './guard';
import { createLimiter } from './limiter';
import { createAiHandler } from './ai-handler';

type Service = typeof explainPlan;

export function createAssistantHandler(
  config: ServerConfig,
  service: Service = explainPlan,
  limiter = createLimiter(),
): (request: Request) => Promise<Response> {
  return createAiHandler(
    config,
    {
      parse: (request) => parseRequest(request, config),
      fallback: createFallback,
      service,
      eligible: () => true,
    },
    limiter,
  );
}
