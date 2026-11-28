import { expect, it } from 'vitest';
import { profileForCity, stateForCity } from '@/domain/city-selection';
import { DEFAULT_PROFILE, cityScenario } from '@/domain/planner';
import { savedStateSchema, type SavedState } from '@/domain/contracts';

it('keeps all lifestyle settings while replacing only city and scenario reading', () => {
  const profile = {
    ...DEFAULT_PROFILE,
    aqi: 450,
    aqiSource: 'user' as const,
    commute: 'public' as const,
  };
  expect(profileForCity(profile, 'Bengaluru')).toEqual({
    ...profile,
    city: 'Bengaluru',
    aqi: cityScenario('Bengaluru'),
    aqiSource: 'scenario',
  });
  expect(profile.city).toBe('New Delhi');
});
it('drops stale provenance and city-specific checkmarks on a real city change', () => {
  const state: SavedState = {
    version: 1,
    profile: { ...DEFAULT_PROFILE, aqiSource: 'user' },
    completed: ['commute'],
    readingSavedAt: '2026-11-28T08:00:00.000Z',
  };
  const updated = stateForCity(state, 'Mumbai');
  expect(updated.profile.city).toBe('Mumbai');
  expect(updated.completed).toEqual([]);
  expect(updated.readingSavedAt).toBeUndefined();
  expect(savedStateSchema.parse(updated)).toEqual(updated);
  expect(state.completed).toEqual(['commute']);
});
it('keeps current-city readings, provenance and progress when selecting the same city', () => {
  const state: SavedState = {
    version: 1,
    profile: { ...DEFAULT_PROFILE, aqi: 450, aqiSource: 'user' },
    completed: ['sources'],
    readingSavedAt: '2026-11-28T08:00:00.000Z',
  };
  expect(profileForCity(state.profile, state.profile.city)).toBe(state.profile);
  expect(stateForCity(state, state.profile.city)).toBe(state);
});
