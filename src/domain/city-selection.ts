import type { Profile, SavedState } from './contracts';
import { cityScenario } from './air';

export function profileForCity(
  profile: Profile,
  city: Profile['city'],
): Profile {
  if (profile.city === city) return profile;
  return { ...profile, city, aqi: cityScenario(city), aqiSource: 'scenario' };
}

export function stateForCity(
  state: SavedState,
  city: Profile['city'],
): SavedState {
  const profile = profileForCity(state.profile, city);
  if (profile === state.profile) return state;
  // Readings, completion and save-time provenance belong to their original city.
  return { version: 1, profile, completed: [] };
}
