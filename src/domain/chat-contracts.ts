import { z } from 'zod';
import {
  ASSISTANT_REASONS,
  generationStatusShape,
  hasCoherentGenerationStatus,
  profileSchema,
} from './contracts';

export const CHAT_TOPICS = [
  'about',
  'aqi',
  'city',
  'routine',
  'indoor',
  'commute',
  'impact',
  'community',
  'privacy',
  'ai',
  'safety',
  'unknown',
] as const;
export const CHAT_QUESTION_LIMIT = 500;
export const CHAT_HISTORY_LIMIT = 6;
export const chatTopicSchema = z.enum(CHAT_TOPICS);
export const chatRequestSchema = z
  .object({
    question: z.string().trim().min(1).max(CHAT_QUESTION_LIMIT),
    profile: profileSchema,
    previousTopic: chatTopicSchema.optional(),
  })
  .strict();
export const chatAnswerSchema = z
  .object({ answer: z.string().trim().min(20).max(1_200) })
  .strict();
export const chatResponseSchema = chatAnswerSchema
  .extend({
    topic: chatTopicSchema,
    mode: generationStatusShape.mode,
    reason: z.enum([...ASSISTANT_REASONS, 'unsupported']),
  })
  .strict()
  .refine(hasCoherentGenerationStatus)
  .refine(
    (value) =>
      value.mode !== 'gemini' ||
      (value.topic !== 'unknown' && value.topic !== 'safety'),
  );

export type ChatTopic = z.infer<typeof chatTopicSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatAnswer = z.infer<typeof chatAnswerSchema>;
export type ChatResponse = z.infer<typeof chatResponseSchema>;
