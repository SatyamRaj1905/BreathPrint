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

export type SourceId = (typeof SOURCES)[number]['id'];
