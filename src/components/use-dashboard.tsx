import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ActionId, Profile } from '@/domain/contracts';
import {
  transitionHousehold,
  type HouseholdChange,
} from '@/domain/household-state';
import { createPlan } from '@/domain/planner';
import { householdStore } from '@/client/storage';
import type { View } from './navigation';

function usePlanSession() {
  const { state, persistent } = useSyncExternalStore(
    householdStore.subscribe,
    householdStore.getSnapshot,
    householdStore.getServerSnapshot,
  );
  const [undo, setUndo] = useState<ActionId[] | null>(null);
  const [editing, setEditing] = useState(false);
  function change(command: HouseholdChange) {
    const next = transitionHousehold({ state, undo }, command);
    if (next.state !== state) householdStore.update(next.state);
    setUndo(next.undo);
  }
  function saveProfile(profile: Profile) {
    change({
      type: 'profile',
      profile,
      readingSavedAt: new Date().toISOString(),
    });
    setEditing(false);
  }
  return {
    state,
    persistent,
    editing,
    setEditing,
    saveProfile,
    toggle: (id: ActionId) => change({ type: 'toggle', id }),
    reset: () => change({ type: 'reset' }),
    restore: () => change({ type: 'restore' }),
    canUndo: undo !== null,
    selectCity: (city: Profile['city']) => change({ type: 'city', city }),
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
