import { NORTH_CITIES } from './cities/north';
import { WEST_CITIES } from './cities/west';
import { SOUTH_CITIES } from './cities/south';
import { EAST_CITIES } from './cities/east';

// Curated major cities and state/UT capitals; not a population or pollution ranking.
// Additional cities use a neutral illustrative AQI scenario, never a fabricated live reading.
const CITY_ROWS = [
  ...NORTH_CITIES,
  ...WEST_CITIES,
  ...SOUTH_CITIES,
  ...EAST_CITIES,
  ['Other city', 'India', []],
] as const;
export const CITIES = CITY_ROWS.map(([name]) => name);
export type CityName = (typeof CITIES)[number];
export type City = {
  name: CityName;
  state: string;
  aliases: readonly string[];
};
export const CITY_CATALOG: readonly City[] = CITY_ROWS.map(
  ([name, state, aliases]) => ({ name, state, aliases }),
);
export const MAX_CITY_RESULTS = 12;
const CITY_BY_NAME = new Map<string, City>(
  CITY_CATALOG.map((city) => [city.name, city]),
);
const SEARCH_INDEX = CITY_CATALOG.map((city) => ({
  city,
  text: [city.name, city.state, ...city.aliases]
    .join(' ')
    .toLocaleLowerCase('en-IN'),
}));

export function findCity(name: string): City | undefined {
  return CITY_BY_NAME.get(name);
}

export function searchCities(query: string): City[] {
  const words = query
    .slice(0, 80)
    .trim()
    .toLocaleLowerCase('en-IN')
    .split(/\s+/);
  const results: City[] = [];
  for (const entry of SEARCH_INDEX) {
    if (words.every((word) => entry.text.includes(word)))
      results.push(entry.city);
    if (results.length === MAX_CITY_RESULTS) break;
  }
  return results;
}
