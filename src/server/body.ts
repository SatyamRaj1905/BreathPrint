import 'server-only';

export class BoundaryError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

// Cleanup must never extend the request deadline if an upstream cancel stalls.
export function cancelBody(
  body: { cancel: () => Promise<void> } | null | undefined,
): void {
  void body?.cancel().catch(() => undefined);
}

async function readChunk(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  signal?: AbortSignal,
): Promise<ReadableStreamReadResult<Uint8Array>> {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const abort = () => {
      cancelBody(reader);
      reject(new BoundaryError('BODY_TIMEOUT', 408, 'The request timed out.'));
    };
    signal?.addEventListener('abort', abort, { once: true });
    reader
      .read()
      .then(resolve, reject)
      .finally(() => signal?.removeEventListener('abort', abort));
  });
}

export async function readBoundedText(
  stream: ReadableStream<Uint8Array> | null,
  maxBytes: number,
  signal?: AbortSignal,
): Promise<string> {
  if (!stream)
    throw new BoundaryError('INVALID_BODY', 400, 'A JSON body is required.');
  const reader = stream.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await readChunk(reader, signal);
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        throw new BoundaryError(
          'BODY_TOO_LARGE',
          413,
          'The request is too large.',
        );
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    cancelBody(reader);
    reader.releaseLock();
  }
}
