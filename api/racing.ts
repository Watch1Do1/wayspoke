/**
 * Vercel Serverless RSS proxy for Wayspoke Pro Racing.
 * Browsers cannot fetch Cyclingnews / Velo feeds directly (CORS + User-Agent),
 * so this function is the only caller. Returns short headlines and excerpts only —
 * never full article bodies.
 */

const USER_AGENT = 'Wayspoke/1.0 (+https://wayspoke.vercel.app)';
const CACHE_CONTROL = 'public, s-maxage=900, stale-while-revalidate=1800';
const FEED_TIMEOUT_MS = 8000;
const EXCERPT_MAX = 180;
const MAX_ITEMS = 40;

const FEEDS: { source: RacingSource; url: string }[] = [
  { source: 'Cyclingnews', url: 'https://www.cyclingnews.com/feeds.xml' },
  { source: 'Velo', url: 'https://velo.outsideonline.com/feed/?scope=anon' },
];

type RacingSource = 'Cyclingnews' | 'Velo';
type RacingKind = 'results' | 'news';
type RacingDiscipline = 'road' | 'gravel' | 'cx' | 'mtb' | 'general';

interface RacingItem {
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

interface SourceStatus {
  name: RacingSource;
  ok: boolean;
  itemCount: number;
  error?: string;
}

interface RacingPayload {
  items: RacingItem[];
  fetchedAt: string;
  sources: SourceStatus[];
}

const RESULTS_RE =
  /\b(results?|stage win|victory|podium|world cup|trofee|gc\b|general classification|finish(?:es|ed)?|sprint win|takes (?:the )?(?:win|victory)|claims (?:the )?(?:win|victory)|solo win|solo victory|wins elite|race win)\b/i;

const CX_RE = /\b(cyclocross|cyclo-cross|cyclo cross|\bcx\b|trofee|superprestige|x2o)\b/i;
const GRAVEL_RE = /\b(gravel|unbound|bwr|belgian waffle)\b/i;
const MTB_RE = /\b(mountain bike|\bmtb\b|cross-country|\bxco\b|\bxcc\b|downhill|enduro|leadville)\b/i;
const ROAD_RE =
  /\b(road|worldtour|world tour|tour de france|giro|vuelta|classic|monument|milan-san remo|paris-roubaix|flanders|omloop|strade bianche)\b/i;

function jsonResponse(body: unknown, status = 200, cache = true): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cache ? CACHE_CONTROL : 'no-store',
      'CDN-Cache-Control': cache ? CACHE_CONTROL : 'no-store',
    },
  });
}

function decodeEntities(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => {
      const code = Number.parseInt(n, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function stripHtml(value: string): string {
  return decodeEntities(value)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function innerXml(block: string, tag: string): string {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i');
  const match = block.match(re);
  return match ? match[1] : '';
}

function attr(tagXml: string, name: string): string {
  const re = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i');
  const match = tagXml.match(re);
  return match ? decodeEntities(match[2] ?? match[3] ?? '') : '';
}

function firstHttpsUrl(candidates: Array<string | undefined>): string | undefined {
  for (const raw of candidates) {
    if (!raw) continue;
    const url = raw.trim();
    if (url.startsWith('https://')) return url;
  }
  return undefined;
}

function extractImageUrl(itemXml: string, descriptionHtml: string): string | undefined {
  const mediaContent = itemXml.match(/<media:content\b[^>]*>/i)?.[0] ?? '';
  const mediaThumb = itemXml.match(/<media:thumbnail\b[^>]*>/i)?.[0] ?? '';
  const enclosure = itemXml.match(/<enclosure\b[^>]*>/i)?.[0] ?? '';
  const img = descriptionHtml.match(/<img\b[^>]*\bsrc\s*=\s*("([^"]+)"|'([^']+)')/i);

  return firstHttpsUrl([
    attr(mediaContent, 'url'),
    attr(enclosure, 'url'),
    attr(mediaThumb, 'url'),
    img?.[2] ?? img?.[3],
  ]);
}

function toIsoDate(pubDate: string): string {
  const ms = Date.parse(pubDate);
  if (Number.isFinite(ms)) return new Date(ms).toISOString();
  return new Date().toISOString();
}

function excerptFrom(description: string, fallback: string): string {
  let text = stripHtml(description || fallback);
  text = text.replace(/\s*Read the full article at[\s\S]*$/i, '').trim();
  if (text.length <= EXCERPT_MAX) return text;
  const sliced = text.slice(0, EXCERPT_MAX - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function classifyKind(title: string, url: string, categories: string[]): RacingKind {
  const haystack = `${title} ${url} ${categories.join(' ')}`;
  if (/\/results\/?/i.test(url)) return 'results';
  if (RESULTS_RE.test(haystack)) return 'results';
  return 'news';
}

function classifyDiscipline(title: string, url: string, categories: string[]): RacingDiscipline {
  const haystack = `${title} ${url} ${categories.join(' ')}`.toLowerCase();
  if (/\/cyclocross\/|\/cx\//.test(haystack) || CX_RE.test(haystack)) return 'cx';
  if (/\/gravel\//.test(haystack) || GRAVEL_RE.test(haystack)) return 'gravel';
  if (/\/mountain-bike\/|\/mtb\//.test(haystack) || MTB_RE.test(haystack)) return 'mtb';
  if (/\/road\//.test(haystack) || ROAD_RE.test(haystack)) return 'road';
  return 'general';
}

function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    parsed.search = '';
    return parsed.toString().replace(/\/$/, '').toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function parseFeed(xml: string, source: RacingSource): RacingItem[] {
  const blocks = xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) ?? [];
  const items: RacingItem[] = [];

  for (const block of blocks) {
    const title = stripHtml(innerXml(block, 'title'));
    const url = stripHtml(innerXml(block, 'link')) || stripHtml(innerXml(block, 'guid'));
    if (!title || !url || !/^https?:\/\//i.test(url)) continue;

    const description = innerXml(block, 'description');
    const categories = [...block.matchAll(/<category\b[^>]*>([\s\S]*?)<\/category>/gi)].map((m) =>
      stripHtml(m[1])
    );
    const guid = stripHtml(innerXml(block, 'guid')) || url;
    const publishedAt = toIsoDate(stripHtml(innerXml(block, 'pubDate')));
    const excerpt = excerptFrom(description, title);
    const imageUrl = extractImageUrl(block, description);

    items.push({
      id: `${source}:${guid}`,
      title,
      url,
      source,
      publishedAt,
      excerpt,
      ...(imageUrl ? { imageUrl } : {}),
      kind: classifyKind(title, url, categories),
      discipline: classifyDiscipline(title, url, categories),
    });
  }

  return items;
}

async function fetchFeed(feed: { source: RacingSource; url: string }): Promise<{
  source: RacingSource;
  items: RacingItem[];
  error?: string;
}> {
  try {
    const res = await fetch(feed.url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
      },
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
    });
    if (!res.ok) {
      return { source: feed.source, items: [], error: `HTTP ${res.status}` };
    }
    const xml = await res.text();
    if (!xml.includes('<item')) {
      return { source: feed.source, items: [], error: 'Feed returned no items' };
    }
    return { source: feed.source, items: parseFeed(xml, feed.source) };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Feed request failed';
    return { source: feed.source, items: [], error: message };
  }
}

function dedupeAndSort(items: RacingItem[]): RacingItem[] {
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const unique: RacingItem[] = [];

  const sorted = [...items].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  for (const item of sorted) {
    const urlKey = normalizeUrl(item.url);
    const titleKey = normalizeTitle(item.title);
    if (seenUrls.has(urlKey) || (titleKey && seenTitles.has(titleKey))) continue;
    seenUrls.add(urlKey);
    if (titleKey) seenTitles.add(titleKey);
    unique.push(item);
    if (unique.length >= MAX_ITEMS) break;
  }

  return unique;
}

export async function GET(_request: Request): Promise<Response> {
  try {
    const results = await Promise.all(FEEDS.map((feed) => fetchFeed(feed)));
    const sources: SourceStatus[] = results.map((result) => ({
      name: result.source,
      ok: !result.error && result.items.length > 0,
      itemCount: result.items.length,
      ...(result.error ? { error: result.error } : {}),
    }));
    const items = dedupeAndSort(results.flatMap((result) => result.items));
    const payload: RacingPayload = {
      items,
      fetchedAt: new Date().toISOString(),
      sources,
    };

    if (items.length === 0) {
      return jsonResponse({ ...payload, error: 'Racing feeds are unavailable right now' }, 502, false);
    }

    return jsonResponse(payload);
  } catch (err) {
    console.error('Racing RSS proxy failed', err);
    return jsonResponse({ error: 'Racing is unavailable right now', items: [], sources: [] }, 502, false);
  }
}
