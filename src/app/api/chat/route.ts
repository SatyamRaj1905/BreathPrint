import { readConfig } from '@/server/config';
import { createChatHandler } from '@/server/chat-handler';
import { generationBudget } from '@/server/generation-budget';

export const runtime = 'nodejs';
export const POST = createChatHandler(
  readConfig(process.env),
  undefined,
  generationBudget,
);
