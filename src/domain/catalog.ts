import type { Action } from './contracts';

export const SOURCE_REDUCTION: Action = {
  id: 'sources',
  title: 'Make home a smoke-free space',
  detail:
    'Skip incense, candles and smoking indoors. Choose damp dusting over dry sweeping; avoid adding particles to the air you share.',
  impact: 'Reduces avoidable indoor particle sources',
  category: 'indoor',
  time: 'At home',
  effort: '5 min',
  sourceId: 'epa-room',
};

export const COMMUNITY_ACTION: Action = {
  id: 'community',
  title: 'Start a no-idling pickup',
  detail:
    'Ask your household or housing group to switch engines off while waiting. Share the clean-air checklist and coordinate fewer separate car trips where practical.',
  impact: 'Avoids unnecessary exhaust near shared spaces',
  category: 'community',
  time: 'Together',
  effort: '10 min',
  sourceId: 'epa-idling',
};
