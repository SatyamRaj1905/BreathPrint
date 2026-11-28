import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ActionId, Profile, SavedState } from '@/domain/contracts';
import { stateForCity } from '@/domain/city-selection';
import { createPlan } from '@/domain/planner';
import { householdStore } from '@/client/storage';
import type { View } from './navigation';

function commitCity(
  state: SavedState,
  city: Profile['city'],
  clearUndo: () => void,
) {
  const next = stateForCity(state, city);
  if (next === state) return;
  householdStore.update(next);
  clearUndo();
}

function usePlanSession() {
  const { state, persistent } = useSyncExternalStore(
    householdStore.subscribe,
    householdStore.getSnapshot,
    householdStore.getServerSnapshot,
  );
  const [undo, setUndo] = useState<ActionId[] | null>(null);
  const [editing, setEditing] = useState(false);
  function saveProfile(profile: Profile) {
    householdStore.update({
      version: 1,
      profile,
      completed: [],
      ...(profile.aqiSource === 'user'
        ? { readingSavedAt: new Date().toISOString() }
        : {}),
    });
    setUndo(null);
    setEditing(false);
  }
  function toggle(id: ActionId) {
    setUndo(null);
    householdStore.update({
      ...state,
      completed: state.completed.includes(id)
        ? state.completed.filter((item) => item !== id)
        : [...state.completed, id],
    });
  }
  function reset() {
    setUndo([...state.completed]);
    householdStore.update({ ...state, completed: [] });
  }
  function restore() {
    if (undo) householdStore.update({ ...state, completed: undo });
    setUndo(null);
  }
  return {
    state,
    persistent,
    editing,
    setEditing,
    saveProfile,
    toggle,
    reset,
    restore,
    canUndo: undo !== null,
    selectCity: (city: Profile['city']) =>
      commitCity(state, city, () => setUndo(null)),
  };
}

export function useDashboard() {
  const session = usePlanSession();
  const [view, setView] = useState<View>('Today');
  const previous = useRef(view);
  useEffect(() => {
    if (previous.current === view) return;
    previous.current = view;
    const workspace = document.getElementById('view-workspace');
    workspace?.focus({ preventScroll: true });
    workspace?.scrollIntoView?.({ block: 'start' });
  }, [view]);
  const plan = createPlan(session.state.profile);
  const actions = plan.actions.filter(
    (action) => view !== 'Indoor air' || action.category === 'indoor',
  );
  function ask() {
    if (view === 'Our approach') setView('Today');
    requestAnimationFrame(() => {
      const panel = document.getElementById('assistant-panel');
      panel?.focus({ preventScroll: true });
      panel?.scrollIntoView?.({ block: 'start' });
    });
  }
  return { ...session, view, setView, plan, actions, ask };
}
