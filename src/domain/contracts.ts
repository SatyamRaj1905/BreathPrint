import { z } from 'zod';

import { CITIES } from './cities';
import type { SourceId } from './sources';
export { CITIES } from './cities';

export const COMMUTES = ['car', 'public', 'walk', 'home'] as const;
export const ACTION_IDS = [
  'commute',
  'movement',
  'filtration',
  'sources',
  'ventilation',
  'community',
] as const;
export const GOALS = ['family', 'commute', 'home', 'community'] as const;
export const ASSISTANT_REASONS = [
  'none',
  'no-key',
  'unavailable',
  'invalid',
  'limited',
  'offline',
  'unauthorized',
] as const;

export const generationStatusShape = {
  mode: z.enum(['gemini', 'fallback']),
  reason: z.enum(ASSISTANT_REASONS),
};

export function hasCoherentGenerationStatus(value: {
  mode: 'gemini' | 'fallback';
  reason: string;
}): boolean {
  return (value.mode === 'gemini') === (value.reason === 'none');
}

export const profileSchema = z
  .object({
    city: z.enum(CITIES),
    aqi: z.number().int().min(0).max(500),
    aqiSource: z.enum(['scenario', 'user']),
    householdSize: z.number().int().min(1).max(12),
    sensitive: z.boolean(),
    commute: z.enum(COMMUTES),
    distanceKm: z.number().min(0).max(80),
    purifier: z.boolean(),
  })
  .strict();

export const actionIdSchema = z.enum(ACTION_IDS);
export const assistantRequestSchema = z
  .object({ profile: profileSchema, goal: z.enum(GOALS) })
  .strict();
export const narrativeSchema = z
  .object({
    introduction: z.string().trim().min(20).max(360),
    actionIds: z
      .array(actionIdSchema)
      .min(1)
      .max(3)
      .refine((ids) => new Set(ids).size === ids.length),
    actionReasons: z
      .array(
        z
          .object({
            actionId: actionIdSchema,
            explanation: z.string().trim().min(20).max(220),
          })
          .strict(),
      )
      .min(1)
      .max(3),
  })
  .strict()
  .refine(
    (narrative) =>
      narrative.actionIds.length === narrative.actionReasons.length &&
      narrative.actionIds.every(
        (id, index) => narrative.actionReasons[index]?.actionId === id,
      ),
    { message: 'Action reasons must match the selected actions in order.' },
  );
export const assistantResponseSchema = narrativeSchema
  .safeExtend(generationStatusShape)
  .strict()
  .refine(hasCoherentGenerationStatus);
export const savedStateSchema = z
  .object({
    version: z.literal(1),
    profile: profileSchema,
    readingSavedAt: z.iso.datetime().optional(),
    completed: z
      .array(actionIdSchema)
      .max(ACTION_IDS.length)
      .refine((ids) => new Set(ids).size === ids.length),
  })
  .strict();

export type Profile = z.infer<typeof profileSchema>;
export type ActionId = z.infer<typeof actionIdSchema>;
export type AssistantRequest = z.infer<typeof assistantRequestSchema>;
export type AssistantResponse = z.infer<typeof assistantResponseSchema>;
export type SavedState = z.infer<typeof savedStateSchema>;
export type Narrative = z.infer<typeof narrativeSchema>;
export type Action = {
  id: ActionId;
  title: string;
  detail: string;
  impact: string;
  category: 'routine' | 'indoor' | 'community';
  time: string;
  effort: string;
  sourceId: SourceId;
};
export type AirBand = {
  label: string;
  tone: 'good' | 'moderate' | 'poor' | 'severe';
  summary: string;
};
export type Plan = {
  profile: Profile;
  band: AirBand;
  actions: Action[];
  avoidedKg: number;
};
