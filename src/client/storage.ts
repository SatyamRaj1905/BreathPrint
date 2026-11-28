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

function browserStorage(): StoragePort | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function createStore(getStorage: () => StoragePort | undefined) {
  const initial: StoreSnapshot = { state: INITIAL, persistent: true };
  let snapshot = initial;
  let loaded = false;
  const listeners = new Set<() => void>();
  function getSnapshot() {
    if (loaded) return snapshot;
    loaded = true;
    try {
      const storage = getStorage();
      const raw = storage?.getItem(STORAGE_KEY);
      const parsed =
        raw && raw.length <= 4096
          ? savedStateSchema.safeParse(JSON.parse(raw))
          : undefined;
      snapshot = {
        state: parsed?.success ? parsed.data : INITIAL,
        persistent: Boolean(storage),
      };
    } catch {
      snapshot = { state: INITIAL, persistent: false };
    }
    return snapshot;
  }
  function update(state: SavedState) {
    const validated = savedStateSchema.parse(state);
    let persistent = false;
    try {
      const storage = getStorage();
      storage?.setItem(STORAGE_KEY, JSON.stringify(validated));
      persistent = Boolean(storage);
    } catch {
      persistent = false;
    }
    loaded = true;
    snapshot = { state: validated, persistent };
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
