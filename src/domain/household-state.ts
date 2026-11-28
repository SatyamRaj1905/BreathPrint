import {
  savedStateSchema,
  type ActionId,
  type Profile,
  type SavedState,
} from './contracts';
import { stateForCity } from './city-selection';

export type HouseholdSession = {
  state: SavedState;
  undo: ActionId[] | null;
};
export type HouseholdChange =
  | { type: 'profile'; profile: Profile; readingSavedAt: string }
  | { type: 'city'; city: Profile['city'] }
  | { type: 'toggle'; id: ActionId }
  | { type: 'reset' }
  | { type: 'restore' };

function savedProfile(profile: Profile, readingSavedAt: string): SavedState {
  return savedStateSchema.parse({
    version: 1,
    profile,
    completed: [],
    ...(profile.aqiSource === 'user' ? { readingSavedAt } : {}),
  });
}

// Undo belongs to the current checklist, never to a previous city or profile.
export function transitionHousehold(
  session: HouseholdSession,
  change: HouseholdChange,
): HouseholdSession {
  const { state, undo } = session;
  switch (change.type) {
    case 'profile':
      return {
        state: savedProfile(change.profile, change.readingSavedAt),
        undo: null,
      };
    case 'city': {
      const next = stateForCity(state, change.city);
      return next === state ? session : { state: next, undo: null };
    }
    case 'toggle':
      return {
        state: {
          ...state,
          completed: state.completed.includes(change.id)
            ? state.completed.filter((id) => id !== change.id)
            : [...state.completed, change.id],
        },
        undo: null,
      };
    case 'reset':
      return {
        state: { ...state, completed: [] },
        undo: [...state.completed],
      };
    case 'restore':
      return undo
        ? { state: { ...state, completed: [...undo] }, undo: null }
        : session;
  }
}
