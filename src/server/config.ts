import 'server-only';

const MODEL = 'gemini-3.1-flash-lite';
export type ServerConfig = {
  apiKey: string;
  model: string;
  origin: string;
  production: boolean;
};

export function readConfig(
  env: Record<string, string | undefined>,
): ServerConfig {
  return {
    apiKey: env.GEMINI_API_KEY?.trim() ?? '',
    model: MODEL,
    origin: env.APP_ORIGIN ?? 'http://localhost:3000',
    production: env.NODE_ENV === 'production',
  };
}

export function liveReady(config: ServerConfig): boolean {
  if (!config.apiKey) return false;
  if (!config.production) return true;
  try {
    const origin = new URL(config.origin);
    return origin.protocol === 'https:' && origin.origin === config.origin;
  } catch {
    return false;
  }
}
