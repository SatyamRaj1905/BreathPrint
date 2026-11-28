import 'server-only';
import type { z } from 'zod';
import {
  assistantRequestSchema,
  type AssistantRequest,
} from '@/domain/contracts';
import { BoundaryError, readBoundedText } from './body';
import { type ServerConfig } from './config';

function validateHeaders(
  request: Request,
  config: ServerConfig,
  maxBytes: number,
): void {
  if (request.headers.get('origin') !== config.origin) {
    throw new BoundaryError(
      'ORIGIN_REJECTED',
      403,
      'Use the application from its configured origin.',
    );
  }
  const type = request.headers.get('content-type')?.split(';')[0]?.trim();
  if (type !== 'application/json') {
    throw new BoundaryError(
      'CONTENT_TYPE',
      415,
      'Use an application/json request.',
    );
  }
  const length = Number(request.headers.get('content-length'));
  if (length > maxBytes)
    throw new BoundaryError('BODY_TOO_LARGE', 413, 'The request is too large.');
}

export async function parseJsonRequest<T>(
  request: Request,
  config: ServerConfig,
  schema: z.ZodType<T>,
  maxBytes = 4_096,
): Promise<T> {
  validateHeaders(request, config, maxBytes);
  try {
    const text = await readBoundedText(
      request.body,
      maxBytes,
      AbortSignal.timeout(3_000),
    );
    return schema.parse(JSON.parse(text));
  } catch (error) {
    if (error instanceof BoundaryError) throw error;
    throw new BoundaryError(
      'INVALID_BODY',
      400,
      'Check your request and try again.',
    );
  }
}

export function parseRequest(
  request: Request,
  config: ServerConfig,
): Promise<AssistantRequest> {
  return parseJsonRequest(request, config, assistantRequestSchema);
}
