import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore, STORAGE_KEY } from '@/client/storage';
import { DEFAULT_PROFILE } from '@/domain/planner';

const initial = {
  version: 1 as const,
  profile: DEFAULT_PROFILE,
  completed: [],
};
const changed = {
  ...initial,
  profile: { ...DEFAULT_PROFILE, city: 'Mumbai' as const },
};
function memory(raw: string | null = null) {
  return { getItem: vi.fn(() => raw), setItem: vi.fn() };
}
beforeEach(() => localStorage.clear());
describe('validated bounded local storage', () => {
  it('uses a stable server snapshot and loads a valid versioned state once', () => {
    const storage = memory(JSON.stringify(changed));
    const store = createStore(() => storage);
    expect(store.getServerSnapshot()).toBe(store.getServerSnapshot());
    expect(store.getServerSnapshot().state).toEqual(initial);
    expect(store.getSnapshot().state).toEqual(changed);
    expect(store.getSnapshot()).toBe(store.getSnapshot());
    expect(storage.getItem).toHaveBeenCalledTimes(1);
    expect(storage.getItem).toHaveBeenCalledWith(STORAGE_KEY);
  });
  it.each([
    null,
    'not-json',
    JSON.stringify({ ...initial, version: 2 }),
    'a'.repeat(4097),
  ])('rejects stale, malformed or oversized storage: %s', (raw) => {
    expect(createStore(() => memory(raw)).getSnapshot().state).toEqual(initial);
  });
  it('survives absent storage and failed storage reads/writes', () => {
    const unavailable = createStore(() => undefined);
    expect(unavailable.getSnapshot().persistent).toBe(false);
    unavailable.update(changed);
    expect(unavailable.getSnapshot()).toEqual({
      state: changed,
      persistent: false,
    });
    const broken = createStore(() => ({
      getItem() {
        throw Error('private mode');
      },
      setItem() {
        throw Error('quota');
      },
    }));
    expect(broken.getSnapshot().persistent).toBe(false);
    broken.update(changed);
    expect(broken.getSnapshot().state).toEqual(changed);
    expect(broken.getSnapshot().persistent).toBe(false);
  });
  it('validates mutations, persists and notifies only subscribed listeners', () => {
    const storage = memory();
    const store = createStore(() => storage);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.update(changed);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(storage.setItem).toHaveBeenCalledWith(
      STORAGE_KEY,
      JSON.stringify(changed),
    );
    expect(store.getSnapshot().persistent).toBe(true);
    unsubscribe();
    store.update(initial);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(() =>
      store.update({ ...initial, profile: { ...DEFAULT_PROFILE, aqi: -1 } }),
    ).toThrow();
  });
  it('supports the browser singleton and catches localStorage access denial', async () => {
    vi.resetModules();
    const normal = await import('@/client/storage');
    expect(normal.householdStore.getSnapshot().persistent).toBe(true);
    const spy = vi
      .spyOn(window, 'localStorage', 'get')
      .mockImplementation(() => {
        throw Error('denied');
      });
    vi.resetModules();
    const denied = await import('@/client/storage');
    expect(denied.householdStore.getSnapshot().persistent).toBe(false);
    spy.mockRestore();
  });
  it('accepts the exact character limit and rejects the next character without parsing it', () => {
    const serialized = JSON.stringify(changed);
    const bounded = serialized.padEnd(4096, ' ');
    const accepted = createStore(() => memory(bounded)).getSnapshot();
    expect(accepted).toEqual({ state: changed, persistent: true });
    const rejected = createStore(() => memory(`${bounded} `)).getSnapshot();
    expect(rejected).toEqual({ state: initial, persistent: true });
  });
  it('reports storage-provider failure and retains validated session changes', () => {
    const store = createStore(() => {
      throw new Error('storage capability denied');
    });
    expect(store.getSnapshot()).toEqual({ state: initial, persistent: false });
    store.update(changed);
    expect(store.getSnapshot()).toEqual({ state: changed, persistent: false });
    expect(store.getServerSnapshot()).toEqual({
      state: initial,
      persistent: true,
    });
  });
  it('does not persist, publish or replace the snapshot for an invalid mutation', () => {
    const storage = memory(JSON.stringify(changed));
    const store = createStore(() => storage);
    const before = store.getSnapshot();
    const listener = vi.fn();
    store.subscribe(listener);
    expect(() =>
      store.update({
        ...changed,
        profile: { ...changed.profile, householdSize: 0 },
      }),
    ).toThrow();
    expect(store.getSnapshot()).toBe(before);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
  });
});
