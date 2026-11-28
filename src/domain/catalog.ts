import type { Action } from './contracts';

export const SOURCES = [
  {
    id: 'cpcb',
    title: 'CPCB: Indian National Air Quality Index',
    url: 'https://airquality.cpcb.gov.in/ccr_docs/About_AQI.pdf',
  },
  {
    id: 'epa-room',
    title: 'EPA: Create a cleaner room',
    url: 'https://www.epa.gov/emergencies-iaq/create-clean-room-protect-indoor-air-quality-during-wildfire',
  },
  {
    id: 'epa-filter',
    title: 'EPA: Air cleaners and filters in the home',
    url: 'https://www.epa.gov/indoor-air-quality-iaq/air-cleaners-and-air-filters-home',
  },
  {
    id: 'who',
    title: 'WHO: Personal interventions and air pollution',
    url: 'https://www.who.int/news-room/questions-and-answers/item/air-pollution-personal-interventions-and-risk-communication',
  },
  {
    id: 'epa-carbon',
    title: 'EPA: Typical passenger-vehicle greenhouse gas emissions',
    url: 'https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle',
  },
  {
    id: 'epa-idling',
    title: 'EPA: Idle-Free Schools Toolkit',
    url: 'https://www.epa.gov/schools/idle-free-schools-toolkit-healthy-school-environment',
  },
] as const;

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
