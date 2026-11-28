import { expect, it } from 'vitest';
import {
  CITIES,
  CITY_CATALOG,
  findCity,
  searchCities,
  MAX_CITY_RESULTS,
} from '@/domain/cities';
import { profileSchema } from '@/domain/contracts';
import { createPlan, cityScenario, DEFAULT_PROFILE } from '@/domain/planner';

it('offers at least100 distinct major cities plus an explicit other-city path', () => {
  expect(CITY_CATALOG.length - 1).toBeGreaterThanOrEqual(100);
  expect(new Set(CITIES).size).toBe(CITIES.length);
  expect(CITIES).toContain('Other city');
  expect(CITY_CATALOG.every((city) => city.state.length > 0)).toBe(true);
});
it.each(CITIES)(
  'validates %s through the same profile/plan boundary',
  (city) => {
    const profile = profileSchema.parse({
      ...DEFAULT_PROFILE,
      city,
      aqi: cityScenario(city),
    });
    expect(createPlan(profile).profile.city).toBe(city);
    expect(cityScenario(city)).toBeGreaterThanOrEqual(0);
    expect(cityScenario(city)).toBeLessThanOrEqual(500);
    expect(findCity(city)?.name).toBe(city);
  },
);
it.each([
  ['bangalore', 'Bengaluru'],
  ['BOMBAY', 'Mumbai'],
  ['Allahabad', 'Prayagraj'],
  ['Trivandrum', 'Thiruvananthapuram'],
  ['Calcutta', 'Kolkata'],
  ['Vizag', 'Visakhapatnam'],
  ['Port Blair', 'Sri Vijaya Puram'],
])('finds familiar alias%s as%s', (query, name) => {
  expect(searchCities(query).map((city) => city.name)).toContain(name);
});
it('normalizes words, searches states and bounds visible results', () => {
  expect(searchCities('  tamil   madurai  ').map((city) => city.name)).toEqual([
    'Madurai',
  ]);
  expect(searchCities('Punjab').every((city) => city.state === 'Punjab')).toBe(
    true,
  );
  expect(searchCities('')).toHaveLength(MAX_CITY_RESULTS);
  expect(searchCities('a')).toHaveLength(MAX_CITY_RESULTS);
  expect(searchCities('not-a-real-city')).toEqual([]);
  expect(searchCities('x'.repeat(1000))).toEqual([]);
  expect(findCity('not-a-real-city')).toBeUndefined();
});
