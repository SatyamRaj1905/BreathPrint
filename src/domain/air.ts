import type { AirBand, Profile } from './contracts';

const CITY_SCENARIOS: Partial<Record<Profile['city'], number>> = {
  'New Delhi': 342,
  Mumbai: 164,
  Bengaluru: 89,
  Kolkata: 241,
  Lucknow: 317,
  'Other city': 150,
};

const BANDS: ReadonlyArray<AirBand & { ceiling: number }> = [
  {
    ceiling: 50,
    label: 'Good',
    tone: 'good',
    summary:
      'A lower-pollution scenario. Keep checking current local advisories.',
  },
  {
    ceiling: 100,
    label: 'Satisfactory',
    tone: 'good',
    summary: 'Sensitive people may experience minor breathing discomfort.',
  },
  {
    ceiling: 200,
    label: 'Moderately polluted',
    tone: 'moderate',
    summary:
      'People with lung or heart conditions, children and older adults may need extra care.',
  },
  {
    ceiling: 300,
    label: 'Poor',
    tone: 'poor',
    summary:
      'Reduce prolonged outdoor exertion and check local health advisories.',
  },
  {
    ceiling: 400,
    label: 'Very poor',
    tone: 'severe',
    summary:
      'Prioritize cleaner indoor spaces and reduce outdoor exertion, especially for sensitive people.',
  },
];

const SEVERE_BAND: AirBand = {
  label: 'Severe',
  tone: 'severe',
  summary:
    'Follow local emergency advisories. Minimize outdoor exertion and prioritize a safer indoor space.',
};

export function cityScenario(city: Profile['city']): number {
  return CITY_SCENARIOS[city] ?? 150;
}

export function getAirBand(aqi: number): AirBand {
  if (!Number.isInteger(aqi) || aqi < 0 || aqi > 500) {
    throw new RangeError('Indian AQI must be an integer from 0 to 500.');
  }
  const band = BANDS.find((candidate) => aqi <= candidate.ceiling);
  if (!band) return { ...SEVERE_BAND };
  return { label: band.label, tone: band.tone, summary: band.summary };
}
