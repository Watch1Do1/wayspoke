import { AppState } from '../types/domain';
import { createSeedState } from '../data/seedData';

const STORAGE_KEY = 'cycling_understood_state_v1';

/**
 * Storage repository abstraction for Build 1.
 * Later, Supabase client calls can replace loadState/saveState without altering UI components.
 */
export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !Array.isArray(parsed.profiles) || !parsed.currentUserId) {
      return createSeedState();
    }
    const seed = createSeedState();
    return {
      ...seed,
      ...parsed,
      gearItems: Array.isArray(parsed.gearItems) ? parsed.gearItems : seed.gearItems,
      rideComments: Array.isArray(parsed.rideComments) ? parsed.rideComments : seed.rideComments,
      sponsoredPlacements: Array.isArray(parsed.sponsoredPlacements)
        ? parsed.sponsoredPlacements
        : [],
      onboardingComplete:
        typeof parsed.onboardingComplete === 'boolean'
          ? parsed.onboardingComplete
          : seed.onboardingComplete,
    };
  } catch {
    return createSeedState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Gracefully ignore storage quota issues in restricted browsers
  }
}

export function resetAppState(): AppState {
  const seed = createSeedState();
  saveAppState(seed);
  return seed;
}
