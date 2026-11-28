import { savedStateSchema, type SavedState } from '@/domain/contracts';
import { DEFAULT_PROFILE } from '@/domain/planner';

export const STORAGE_KEY = 'breathprint:v1';
const INITIAL: SavedState = {
  version: 1,
  profile: DEFAULT_PROFILE,
  completed: [],
};
export type StoreSnapshot = { state: SavedState; persistent: boolean };
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
type StorageProvider = () => StoragePort | undefined;
const MAX_SAVED_CHARACTERS = 4_096;

function browserStorage(): StoragePort | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function readSnapshot(getStorage: StorageProvider): StoreSnapshot {
  try {
    const storage = getStorage();
    const raw = storage?.getItem(STORAGE_KEY);
    const parsed =
      raw && raw.length <= MAX_SAVED_CHARACTERS
        ? savedStateSchema.safeParse(JSON.parse(raw))
        : undefined;
    return {
      state: parsed?.success ? parsed.data : INITIAL,
      persistent: Boolean(storage),
    };
  } catch {
    return { state: INITIAL, persistent: false };
  }
}

function persistState(getStorage: StorageProvider, state: SavedState): boolean {
  try {
    const storage = getStorage();
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
    return Boolean(storage);
  } catch {
    return false;
  }
}

export function createStore(getStorage: StorageProvider) {
  const initial: StoreSnapshot = { state: INITIAL, persistent: true };
  let snapshot = initial;
  let loaded = false;
  const listeners = new Set<() => void>();
  function getSnapshot() {
    if (loaded) return snapshot;
    loaded = true;
    snapshot = readSnapshot(getStorage);
    return snapshot;
  }
  function update(state: SavedState) {
    const validated = savedStateSchema.parse(state);
    loaded = true;
    snapshot = {
      state: validated,
      persistent: persistState(getStorage, validated),
    };
    listeners.forEach((listener) => listener());
  }
  return {
    getSnapshot,
    getServerSnapshot: () => initial,
    update,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const householdStore = createStore(browserStorage);
