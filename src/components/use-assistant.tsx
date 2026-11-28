import { useEffect, useRef, useState } from 'react';
import type { AssistantRequest, AssistantResponse } from '@/domain/contracts';
import { createFallback } from '@/domain/fallback';
import { askAssistant } from '@/client/assistant';

type Result = { key: string; loading: boolean; response: AssistantResponse };
export function useAssistant(request: AssistantRequest) {
  const key = JSON.stringify(request);
  const controller = useRef<AbortController | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  // Discard obsolete state during the key transition so returning to an aborted
  // goal cannot restore a loading state that no longer has an active request.
  if (result && result.key !== key) setResult(null);
  useEffect(
    () => () => {
      controller.current?.abort();
      controller.current = null;
    },
    [key],
  );
  async function explain() {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setResult({ key, loading: true, response: createFallback(request) });
    const timeout = setTimeout(() => current.abort(), 10000);
    const response = await askAssistant(request, current.signal);
    clearTimeout(timeout);
    if (controller.current === current)
      setResult({ key, loading: false, response });
  }
  const active = result?.key === key ? result : null;
  return {
    loading: active?.loading ?? false,
    response: active?.response ?? createFallback(request),
    explain,
  };
}
