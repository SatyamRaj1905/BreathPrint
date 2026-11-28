import { expect, it } from 'vitest';
import {
  transitionHousehold,
  type HouseholdSession,
} from '@/domain/household-state';
import { ACTION_IDS, savedStateSchema } from '@/domain/contracts';
import { DEFAULT_PROFILE, cityScenario } from '@/domain/planner';

const savedAt = '2026-11-29T08:00:00.000Z';
function session(): HouseholdSession {
  return {
    state: {
      version: 1,
      profile: { ...DEFAULT_PROFILE, aqi: 450, aqiSource: 'user' },
      completed: ['sources', 'commute'],
      readingSavedAt: '2026-11-28T08:00:00.000Z',
    },
    undo: ['ventilation'],
  };
}

it('saves user readings with the supplied timestamp and invalidates old progress and undo', () => {
  const current = session();
  const before = structuredClone(current);
  const profile = { ...DEFAULT_PROFILE, aqi: 500, aqiSource: 'user' as const };
  const next = transitionHousehold(current, {
    type: 'profile',
    profile,
    readingSavedAt: savedAt,
  });
  expect(next).toEqual({
    state: { version: 1, profile, completed: [], readingSavedAt: savedAt },
    undo: null,
  });
  expect(savedStateSchema.parse(next.state)).toEqual(next.state);
  expect(current).toEqual(before);
});

it('omits old reading provenance when saving a scenario profile', () => {
  const next = transitionHousehold(session(), {
    type: 'profile',
    profile: DEFAULT_PROFILE,
    readingSavedAt: savedAt,
  });
  expect(next).toEqual({
    state: { version: 1, profile: DEFAULT_PROFILE, completed: [] },
    undo: null,
  });
});

it.each(['not-a-date', '', '2026-11-29'])(
  'rejects an invalid user-reading save timestamp: %s',
  (readingSavedAt) => {
    const current = session();
    const before = structuredClone(current);
    expect(() =>
      transitionHousehold(current, {
        type: 'profile',
        profile: current.state.profile,
        readingSavedAt,
      }),
    ).toThrow();
    expect(current).toEqual(before);
  },
);

it('validates a saved profile before producing a new session', () => {
  expect(() =>
    transitionHousehold(session(), {
      type: 'profile',
      profile: { ...DEFAULT_PROFILE, aqi: 501 },
      readingSavedAt: savedAt,
    }),
  ).toThrow();
});

it('treats selecting the current city as a no-op including pending undo and reading provenance', () => {
  const current = session();
  expect(
    transitionHousehold(current, {
      type: 'city',
      city: current.state.profile.city,
    }),
  ).toBe(current);
});

it('delegates a different city to the canonical transition and invalidates undo', () => {
  const current = session();
  const before = structuredClone(current);
  const next = transitionHousehold(current, { type: 'city', city: 'Mumbai' });
  expect(next).toEqual({
    state: {
      version: 1,
      profile: {
        ...current.state.profile,
        city: 'Mumbai',
        aqi: cityScenario('Mumbai'),
        aqiSource: 'scenario',
      },
      completed: [],
    },
    undo: null,
  });
  expect(current).toEqual(before);
});

it.each(ACTION_IDS)(
  'toggles %s twice without changing the original reading or input state',
  (id) => {
    const current = session();
    const before = structuredClone(current);
    const toggled = transitionHousehold(current, { type: 'toggle', id });
    expect(toggled.state.completed.includes(id)).toBe(
      !current.state.completed.includes(id),
    );
    expect(toggled.state.profile).toBe(current.state.profile);
    expect(toggled.state.readingSavedAt).toBe(current.state.readingSavedAt);
    expect(toggled.undo).toBeNull();
    const restored = transitionHousehold(toggled, { type: 'toggle', id });
    expect(new Set(restored.state.completed)).toEqual(
      new Set(current.state.completed),
    );
    expect(restored.undo).toBeNull();
    expect(current).toEqual(before);
  },
);

it('captures an independent reset checkpoint and consumes it once on restore', () => {
  const current = session();
  const reset = transitionHousehold(current, { type: 'reset' });
  expect(reset.state).toEqual({ ...current.state, completed: [] });
  expect(reset.undo).toEqual(current.state.completed);
  expect(reset.undo).not.toBe(current.state.completed);
  const restored = transitionHousehold(reset, { type: 'restore' });
  expect(restored.state).toEqual(current.state);
  expect(restored.state.completed).not.toBe(reset.undo);
  expect(restored.undo).toBeNull();
  expect(transitionHousehold(restored, { type: 'restore' })).toBe(restored);
  expect(current.state.completed).toEqual(['sources', 'commute']);
});

it('preserves an empty reset checkpoint until Undo is used', () => {
  const current: HouseholdSession = {
    ...session(),
    state: { ...session().state, completed: [] },
  };
  const reset = transitionHousehold(current, { type: 'reset' });
  expect(reset.undo).toEqual([]);
  const restored = transitionHousehold(reset, { type: 'restore' });
  expect(restored.state.completed).toEqual([]);
  expect(restored.undo).toBeNull();
});

it('prevents restoring a reset from a prior city or profile', () => {
  const reset = transitionHousehold(session(), { type: 'reset' });
  const city = transitionHousehold(reset, { type: 'city', city: 'Bengaluru' });
  expect(transitionHousehold(city, { type: 'restore' })).toBe(city);
  const profile = transitionHousehold(reset, {
    type: 'profile',
    profile: DEFAULT_PROFILE,
    readingSavedAt: savedAt,
  });
  expect(transitionHousehold(profile, { type: 'restore' })).toBe(profile);
});
