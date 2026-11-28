import { readConfig } from '@/server/config';
import { createAssistantHandler } from '@/server/handler';
import { generationBudget } from '@/server/generation-budget';

export const runtime = 'nodejs';
export const POST = createAssistantHandler(
  readConfig(process.env),
  undefined,
  generationBudget,
);
