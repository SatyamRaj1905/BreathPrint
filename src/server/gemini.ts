import 'server-only';
import { narrativeSchema, type AssistantRequest } from '@/domain/contracts';
import type { ServerConfig } from './config';
import { buildPrompt, RESPONSE_JSON_SCHEMA } from './gemini-prompt';
import { generateJson, type ProviderDependencies } from './gemini-transport';

export function generateNarrative(
  request: AssistantRequest,
  config: ServerConfig,
  dependencies?: ProviderDependencies,
) {
  return generateJson(
    {
      prompt: () => buildPrompt(request),
      jsonSchema: RESPONSE_JSON_SCHEMA,
      parse: (value) => narrativeSchema.parse(value),
    },
    config,
    dependencies,
  );
}
