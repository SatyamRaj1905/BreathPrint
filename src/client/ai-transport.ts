import type { z } from 'zod';
import type { AssistantResponse } from '@/domain/contracts';

export const AI_RESPONSE_BYTES = 16_384;
export const AI_REQUEST_TIMEOUT_MS = 10_000;
type FailureReason = Exclude<AssistantResponse['reason'], 'none'>;
type Contract<Output> = {
  endpoint: '/api/assistant' | '/api/chat';
  schema: Pick<z.ZodType<Output>, 'safeParse'>;
  fallback: (reason: FailureReason) => Output;
  accepts?: (value: Output) => boolean;
  timeoutMs?: number;
};

class ResponseSizeError extends Error {}

function discard(body: { cancel: () => Promise<void> } | null): void {
  void body?.cancel().catch(() => undefined);
}

function withAbort<Value>(
  pending: Promise<Value>,
  signal: AbortSignal,
): Promise<Value> {
  return new Promise((resolve, reject) => {
    const abort = () =>
      reject(new DOMException('Request interrupted.', 'AbortError'));
    signal.addEventListener('abort', abort, { once: true });
    pending
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', abort));
    if (signal.aborted) abort();
  });
}

function requestScope(signal: AbortSignal, timeoutMs: number) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) abort();
  const timer = setTimeout(abort, timeoutMs);
  return {
    signal: controller.signal,
    dispose() {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    },
  };
}

async function readJson(
  response: Response,
  signal: AbortSignal,
): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new SyntaxError('Missing JSON body.');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  let bytes = 0;
  try {
    if (Number(response.headers.get('content-length')) > AI_RESPONSE_BYTES)
      throw new ResponseSizeError();
    while (true) {
      const { done, value } = await withAbort(reader.read(), signal);
      if (done) return JSON.parse(text + decoder.decode());
      bytes += value.byteLength;
      if (bytes > AI_RESPONSE_BYTES) throw new ResponseSizeError();
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    discard(reader);
    reader.releaseLock();
  }
}

function httpFailure(response: Response): FailureReason | undefined {
  if (response.status === 401 || response.status === 403) return 'unauthorized';
  if (response.status === 429) return 'limited';
  if (!response.ok) return 'unavailable';
  return undefined;
}

async function readResponse<Output>(
  response: Response,
  signal: AbortSignal,
  contract: Contract<Output>,
): Promise<Output> {
  const failure = httpFailure(response);
  if (failure) {
    discard(response.body);
    return contract.fallback(failure);
  }
  const parsed = contract.schema.safeParse(await readJson(response, signal));
  return parsed.success && (!contract.accepts || contract.accepts(parsed.data))
    ? parsed.data
    : contract.fallback('invalid');
}

export async function postAi<Input, Output>(
  input: Input,
  signal: AbortSignal,
  contract: Contract<Output>,
  fetcher: typeof fetch = fetch,
): Promise<Output> {
  const scope = requestScope(
    signal,
    contract.timeoutMs ?? AI_REQUEST_TIMEOUT_MS,
  );
  try {
    scope.signal.throwIfAborted();
    const response = await withAbort(
      fetcher(contract.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: scope.signal,
      }),
      scope.signal,
    );
    return await readResponse(response, scope.signal, contract);
  } catch (error) {
    return contract.fallback(
      error instanceof ResponseSizeError ? 'invalid' : 'offline',
    );
  } finally {
    scope.dispose();
  }
}
