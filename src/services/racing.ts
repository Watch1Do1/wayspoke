/**
 * Live Pro Racing client for Wayspoke.
 * Calls the same-origin /api/racing proxy, which reads Cyclingnews and Velo RSS.
 */

export type RacingSource = 'Cyclingnews' | 'Velo';
export type RacingKind = 'results' | 'news';
export type RacingDiscipline = 'road' | 'gravel' | 'cx' | 'mtb' | 'general';

export interface RacingItem {
  id: string;
  title: string;
  url: string;
  source: RacingSource;
  publishedAt: string;
  excerpt: string;
  imageUrl?: string;
  kind: RacingKind;
  discipline: RacingDiscipline;
}

export interface RacingSourceStatus {
  name: RacingSource;
  ok: boolean;
  itemCount: number;
  error?: string;
}

export interface RacingFeed {
  items: RacingItem[];
  fetchedAt: string;
  sources: RacingSourceStatus[];
}

const CACHE_TTL_MS = 15 * 60 * 1000;

let memoryFeed: { expiresAt: number; data: RacingFeed } | null = null;
let inflight: Promise<RacingFeed> | null = null;

export async function fetchRacingFeed(force = false): Promise<RacingFeed> {
  const now = Date.now();
  if (!force && memoryFeed && memoryFeed.expiresAt > now) {
    return memoryFeed.data;
  }
  if (!force && inflight) return inflight;

  inflight = (async () => {
    const res = await fetch('/api/racing', {
      headers: { Accept: 'application/json' },
      cache: force ? 'reload' : 'default',
    });
    const json = (await res.json()) as RacingFeed & { error?: string };
    if (!res.ok || !Array.isArray(json.items) || json.items.length === 0) {
      throw new Error(json.error || 'Racing is unavailable right now');
    }
    memoryFeed = { expiresAt: Date.now() + CACHE_TTL_MS, data: json };
    return json;
  })();

  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

export function disciplineLabel(discipline: RacingDiscipline | 'road' | 'gravel' | 'cx' | 'mtb'): string {
  if (discipline === 'cx') return 'CX';
  if (discipline === 'mtb') return 'MTB';
  if (discipline === 'gravel') return 'Gravel';
  if (discipline === 'road') return 'Road';
  return 'General';
}

export function racingDiscussDraft(item: Pick<RacingItem, 'title' | 'source' | 'url'>): string {
  return `Watching the racing: “${item.title}” (${item.source})\n${item.url}\n\nWhat's your take?`;
}
