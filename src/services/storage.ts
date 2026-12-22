import { AppState } from '../types/domain';
import { LEGACY_DEMO_PHOTO_FILES, MEDIA_ASSETS } from '../data/assets';
import { createSeedState } from '../data/seedData';

const STORAGE_KEY = 'cycling_understood_state_v1';

const LEGACY_DEMO_PHOTO_STEMS = Object.entries(LEGACY_DEMO_PHOTO_FILES).map(
  ([filename, url]) => [filename.replace(/\.jpg$/i, ''), url] as const
);

const CURRENT_DEMO_PHOTO_URLS = new Set<string>(Object.values(MEDIA_ASSETS));

/**
 * Rewrite persisted demo photo URLs so previously stored `/src/assets/images/...`
 * paths (and later hashed `/assets/...` copies) resolve to the current bundled files.
 */
export function resolveDemoPhotoUrl(value: string): string {
  if (!value || value.startsWith('data:') || value.startsWith('blob:')) {
    return value;
  }
  if (CURRENT_DEMO_PHOTO_URLS.has(value)) {
    return value;
  }

  const pathOnly = value.split('?')[0]?.split('#')[0] ?? value;
  const filename = pathOnly.split('/').pop() ?? '';
  const exact = LEGACY_DEMO_PHOTO_FILES[filename as keyof typeof LEGACY_DEMO_PHOTO_FILES];
  if (exact) return exact;

  for (const [stem, bundledUrl] of LEGACY_DEMO_PHOTO_STEMS) {
    if (filename === `${stem}.jpg` || (filename.startsWith(`${stem}-`) && filename.endsWith('.jpg'))) {
      return bundledUrl;
    }
  }

  if (value.includes('/src/assets/images/') || value.includes('src/assets/images/')) {
    for (const [legacyName, bundledUrl] of Object.entries(LEGACY_DEMO_PHOTO_FILES)) {
      if (value.includes(legacyName)) return bundledUrl;
    }
  }

  return value;
}

function rewriteDemoPhotoUrls<T>(value: T): T {
  if (typeof value === 'string') {
    return resolveDemoPhotoUrl(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => rewriteDemoPhotoUrls(item)) as T;
  }
  if (value && typeof value === 'object') {
    const next: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      next[key] = rewriteDemoPhotoUrls(nested);
    }
    return next as T;
  }
  return value;
}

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
    const merged: AppState = {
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
    const normalized = rewriteDemoPhotoUrls(merged);
    if (JSON.stringify(normalized) !== JSON.stringify(merged)) {
      saveAppState(normalized);
    }
    return normalized;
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
