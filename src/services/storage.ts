import { CareerState } from '../types/game';

const ACTIVE_SAVE_KEY = 'fm2026_active_career_v2';
const SLOTS_KEY = 'fm2026_save_slots_v2';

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

export function saveActiveCareer(state: CareerState): void {
  try {
    const updated: CareerState = {
      ...state,
      lastSavedAt: new Date().toISOString(),
    };
    localStorage.setItem(ACTIVE_SAVE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadActiveCareer(): CareerState | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CareerState;
    if (parsed.fixtures?.some((f) => f.played && f.playerRatings)) {
      parsed.fixtures = parsed.fixtures.map((f) =>
        f.played && f.playerRatings ? { ...f, playerRatings: undefined } : f
      );
    }
    if (parsed.cupFixtures?.some((f) => f.played && f.playerRatings)) {
      parsed.cupFixtures = parsed.cupFixtures.map((f) =>
        f.played && f.playerRatings ? { ...f, playerRatings: undefined } : f
      );
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveCareer(): void {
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

export function saveToSlot(slotId: string, state: CareerState): SaveSlotSummary[] {
  const club = state.clubs[state.userClubId];
  const entry: SaveSlotSummary = {
    slotId,
    clubName: club?.name ?? state.userClubId,
    clubId: state.userClubId,
    managerName: state.managerName,
    seasonLabel: state.seasonLabel,
    currentWeek: state.currentWeek,
    lastSavedAt: new Date().toISOString(),
    state: { ...state, lastSavedAt: new Date().toISOString() },
  };
  const existing = getSaveSlots().filter((s) => s.slotId !== slotId);
  const next = [entry, ...existing].slice(0, 5);
  try {
    localStorage.setItem(SLOTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function deleteSaveSlot(slotId: string): SaveSlotSummary[] {
  const next = getSaveSlots().filter((s) => s.slotId !== slotId);
  try {
    localStorage.setItem(SLOTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function clearAllSaveData(): SaveSlotSummary[] {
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
