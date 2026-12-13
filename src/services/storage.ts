import { CareerState } from '../types/game';

const ACTIVE_SAVE_KEY = 'fm2026_active_career_v2';
const SLOTS_KEY = 'fm2026_save_slots_v2';
const IDB_NAME = 'fm2026_storage_db';
const IDB_STORE = 'kv';
const IDB_ACTIVE_KEY = 'active_career';
const IDB_SLOTS_KEY = 'save_slots';

export interface SaveSlotSummary {
  slotId: string;
  clubName: string;
  clubId: string;
  managerName: string;
  seasonLabel: string;
  currentWeek: number;
  lastSavedAt: string;
  state: CareerState;
}

function compactCareerForStorage(state: CareerState): CareerState {
  const hasBloatFixtures = state.fixtures?.some((f) => f.played && f.playerRatings);
  const hasBloatCups = state.cupFixtures?.some((f) => f.played && f.playerRatings);
  if (!hasBloatFixtures && !hasBloatCups) return state;

  return {
    ...state,
    fixtures: hasBloatFixtures
      ? state.fixtures.map((f) => (f.played && f.playerRatings ? { ...f, playerRatings: undefined } : f))
      : state.fixtures,
    cupFixtures: hasBloatCups
      ? (state.cupFixtures ?? []).map((f) =>
          f.played && f.playerRatings ? { ...f, playerRatings: undefined } : f
        )
      : state.cupFixtures,
  };
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openStorageDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openStorageDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openStorageDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  const db = await openStorageDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function saveActiveCareer(state: CareerState): void {
  const compacted = compactCareerForStorage({
    ...state,
    lastSavedAt: new Date().toISOString(),
  });

  // Non-blocking async IndexedDB persistence (zero main-thread freeze on mobile/Android)
  if (typeof indexedDB !== 'undefined') {
    void idbSet(IDB_ACTIVE_KEY, compacted);
    return;
  }

  try {
    localStorage.setItem(ACTIVE_SAVE_KEY, JSON.stringify(compacted));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadActiveCareer(): CareerState | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SAVE_KEY);
    if (!raw) return null;
    return compactCareerForStorage(JSON.parse(raw) as CareerState);
  } catch {
    return null;
  }
}

export async function loadActiveCareerAsync(): Promise<CareerState | null> {
  const fromIdb = await idbGet<CareerState>(IDB_ACTIVE_KEY);
  if (fromIdb) {
    return compactCareerForStorage(fromIdb);
  }
  // Migrate any legacy localStorage save seamlessly
  const fromLs = loadActiveCareer();
  if (fromLs) {
    void idbSet(IDB_ACTIVE_KEY, fromLs);
  }
  return fromLs;
}

export function clearActiveCareer(): void {
  void idbDelete(IDB_ACTIVE_KEY);
  try {
    localStorage.removeItem(ACTIVE_SAVE_KEY);
  } catch {
    // Ignore
  }
}

export function getSaveSlots(): SaveSlotSummary[] {
  try {
    const raw = localStorage.getItem(SLOTS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SaveSlotSummary[];
  } catch {
    return [];
  }
}

export async function getSaveSlotsAsync(): Promise<SaveSlotSummary[]> {
  const fromIdb = await idbGet<SaveSlotSummary[]>(IDB_SLOTS_KEY);
  if (fromIdb && Array.isArray(fromIdb)) {
    return fromIdb.map((s) => ({ ...s, state: compactCareerForStorage(s.state) }));
  }
  const fromLs = getSaveSlots();
  if (fromLs.length > 0) {
    const cleaned = fromLs.map((s) => ({ ...s, state: compactCareerForStorage(s.state) }));
    void idbSet(IDB_SLOTS_KEY, cleaned);
    return cleaned;
  }
  return [];
}

export function saveToSlot(
  slotId: string,
  state: CareerState,
  currentSlots?: SaveSlotSummary[]
): SaveSlotSummary[] {
  const club = state.clubs[state.userClubId];
  const compacted = compactCareerForStorage({
    ...state,
    lastSavedAt: new Date().toISOString(),
  });
  const entry: SaveSlotSummary = {
    slotId,
    clubName: club?.name ?? state.userClubId,
    clubId: state.userClubId,
    managerName: state.managerName,
    seasonLabel: state.seasonLabel,
    currentWeek: state.currentWeek,
    lastSavedAt: compacted.lastSavedAt,
    state: compacted,
  };
  const base = currentSlots ?? getSaveSlots();
  const next = [entry, ...base.filter((s) => s.slotId !== slotId)].slice(0, 5);
  void idbSet(IDB_SLOTS_KEY, next);
  try {
    localStorage.removeItem(SLOTS_KEY);
  } catch {
    // Ignore
  }
  return next;
}

export function deleteSaveSlot(slotId: string, currentSlots?: SaveSlotSummary[]): SaveSlotSummary[] {
  const base = currentSlots ?? getSaveSlots();
  const next = base.filter((s) => s.slotId !== slotId);
  void idbSet(IDB_SLOTS_KEY, next);
  try {
    localStorage.removeItem(SLOTS_KEY);
  } catch {
    // Ignore
  }
  return next;
}

export function clearAllSaveData(): SaveSlotSummary[] {
  void idbDelete(IDB_ACTIVE_KEY);
  void idbDelete(IDB_SLOTS_KEY);
  try {
    localStorage.removeItem(ACTIVE_SAVE_KEY);
    localStorage.removeItem(SLOTS_KEY);
    localStorage.removeItem('fm2026_active_career_v1');
    localStorage.removeItem('fm2026_save_slots_v1');
  } catch {
    // Ignore
  }
  return [];
}
