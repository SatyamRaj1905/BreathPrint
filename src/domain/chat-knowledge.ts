import { SOURCES, type SourceId } from './sources';
import type { ChatTopic } from './chat-contracts';

export const CHAT_SUGGESTIONS = [
  'What is BreathPrint?',
  'Is the AQI live?',
  'How can I improve indoor air?',
  'How is my carbon impact calculated?',
] as const;

const TOPIC_SOURCES: Record<ChatTopic, readonly SourceId[]> = {
  about: [],
  aqi: ['cpcb'],
  city: ['cpcb'],
  routine: ['who', 'epa-room'],
  indoor: ['epa-filter', 'epa-room'],
  commute: ['who', 'epa-carbon'],
  impact: ['epa-carbon'],
  community: ['epa-idling'],
  privacy: [],
  ai: [],
  safety: ['who'],
  unknown: [],
};

export function getChatSources(topic: ChatTopic) {
  return SOURCES.filter((source) => TOPIC_SOURCES[topic].includes(source.id));
}
