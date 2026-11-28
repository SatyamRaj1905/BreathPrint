import 'server-only';
import { z } from 'zod';
import { cancelBody, readBoundedText } from './body';
import type { ServerConfig } from './config';

const envelopeSchema = z.object({
  candidates: z
    .array(
      z.object({
        finishReason: z.literal('STOP'),
        content: z.object({
          parts: z
            .array(
              z
                .object({
                  text: z.string(),
                  thoughtSignature: z.string().max(16_384).optional(),
                  thought: z.boolean().optional(),
                })
                .strict(),
            )
            .min(1)
            .max(4),
        }),
      }),
    )
    .min(1)
    .max(1),
});

export type ProviderResult<T> =
  { ok: true; value: T } | { ok: false; reason: 'unavailable' | 'invalid' };
export type ProviderDependencies = {
  fetcher: typeof fetch;
  deadlineMs: number;
};
type Generation<T> = {
  prompt: () => string;
  jsonSchema: Record<string, unknown>;
  parse: (value: unknown) => T;
};
const DEFAULT_DEPENDENCIES: ProviderDependencies = {
  fetcher: fetch,
  deadlineMs: 8_000,
};

function generationBody<T>(generation: Generation<T>): string {
  return JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: generation.prompt() }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 1024,
      responseMimeType: 'application/json',
      responseJsonSchema: generation.jsonSchema,
    },
  });
}

async function readGenerated<T>(
  response: Response,
  signal: AbortSignal,
  parse: Generation<T>['parse'],
): Promise<ProviderResult<T>> {
  try {
    const text = await readBoundedText(response.body, 16_384, signal);
    const envelope = envelopeSchema.parse(JSON.parse(text));
    const candidate = envelope.candidates[0];
    const generated = candidate?.content.parts
      .filter((part) => !part.thought)
      .map((part) => part.text)
      .join('');
    if (!generated) return { ok: false, reason: 'invalid' };
    return { ok: true, value: parse(JSON.parse(generated)) };
  } catch {
    return { ok: false, reason: 'invalid' };
  }
}

async function attempt(
  config: ServerConfig,
  body: string,
  signal: AbortSignal,
  fetcher: typeof fetch,
): Promise<Response | null> {
  try {
    return await fetcher(
      `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': config.apiKey,
        },
        body,
        signal,
        redirect: 'error',
      },
    );
  } catch {
    return null;
  }
}

function retryable(response: Response | null): boolean {
  return response === null || response.status === 429 || response.status >= 500;
}

export async function generateJson<T>(
  generation: Generation<T>,
  config: ServerConfig,
  dependencies: ProviderDependencies = DEFAULT_DEPENDENCIES,
): Promise<ProviderResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), dependencies.deadlineMs);
  try {
    const body = generationBody(generation);
    let response = await attempt(
      config,
      body,
      controller.signal,
      dependencies.fetcher,
    );
    if (retryable(response) && !controller.signal.aborted) {
      cancelBody(response?.body);
      response = await attempt(
        config,
        body,
        controller.signal,
        dependencies.fetcher,
      );
    }
    if (!response?.ok || controller.signal.aborted) {
      cancelBody(response?.body);
      return { ok: false, reason: 'unavailable' };
    }
    return await readGenerated(response, controller.signal, generation.parse);
  } catch {
    return { ok: false, reason: 'unavailable' };
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
