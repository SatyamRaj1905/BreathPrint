import 'server-only';
import type { AssistantResponse } from '@/domain/contracts';
import { BoundaryError } from './body';
import { liveReady, type ServerConfig } from './config';
import { createLimiter } from './limiter';

type FailureReason = Exclude<AssistantResponse['reason'], 'none'>;
type Options<Input, Output> = {
  parse: (request: Request) => Promise<Input>;
  fallback: (input: Input, reason?: FailureReason) => Output;
  service: (input: Input, config: ServerConfig) => Promise<Output>;
  eligible: (input: Input) => boolean;
};

function json(value: unknown, status = 200): Response {
  return Response.json(value, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function failure(error: unknown): Response {
  if (error instanceof BoundaryError)
    return json(
      { error: { code: error.code, message: error.message } },
      error.status,
    );
  return json(
    {
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'The assistant is temporarily unavailable.',
      },
    },
    503,
  );
}

export function createAiHandler<Input, Output>(
  config: ServerConfig,
  options: Options<Input, Output>,
  limiter = createLimiter(),
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      const input = await options.parse(request);
      if (!options.eligible(input)) return json(options.fallback(input));
      if (!config.apiKey) return json(options.fallback(input, 'no-key'));
      if (!liveReady(config))
        return json(options.fallback(input, 'unavailable'));
      const lease = limiter.acquire();
      if (!lease.allowed) return json(options.fallback(input, 'limited'));
      try {
        return json(await options.service(input, config));
      } finally {
        lease.release();
      }
    } catch (error) {
      return failure(error);
    }
  };
}
