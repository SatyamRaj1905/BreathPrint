import { liveReady, readConfig } from '@/server/config';

const config = readConfig(process.env);

export function GET(): Response {
  return Response.json(
    {
      status: 'ok',
      aiConfigured: Boolean(config.apiKey),
      model: config.model,
      liveReady: liveReady(config),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
