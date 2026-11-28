import 'server-only';
import { createLimiter } from './limiter';

declare global {
  var breathPrintGenerationBudget: ReturnType<typeof createLimiter> | undefined;
}

// Global storage also shares capacity across separately bundled route modules.
export const generationBudget = (globalThis.breathPrintGenerationBudget ??=
  createLimiter());
