/**
 * Live local weather client for Wayspoke.
 * Calls the same-origin /api/weather proxy, which reads the US National Weather Service API.
 * Responses are cached in memory + localStorage for 30 minutes.
 * Fails silently and gracefully (returns null) if offline or the proxy is unavailable.
 */

const CACHE_TTL_MS = 30 * 60 * 1000;
const WX_CACHE_PREFIX = 'wayspoke_wx_nws_v1:';
const RIDE_WX_CACHE_PREFIX = 'wayspoke_ride_wx_nws_v1:';

interface CacheEnvelope<T> {
  expiresAt: number;
  data: T;
}

export interface WeatherAlert {
  event: string;
  severity: string;
  headline: string;
}

export interface DailyForecast {
  date: string; // YYYY-MM-DD
  tempMaxF: number;
  tempMinF: number;
  windMaxMph: number;
  precipProbPct: number;
  weatherLabel: string;
  sunsetTime: string;
}

export interface CityWeather {
  cityLabel: string;
  tempF: number;
  windMph: number;
  windDir: string;
  weatherLabel: string;
  sunsetTime: string;
  daily: Record<string, DailyForecast>;
  alerts: WeatherAlert[];
  fetchedAt: number;
}

export interface RideDateWeather {
  available: boolean;
  reason?: string;
  date?: string;
  cityLabel?: string;
  tempF?: number;
  windMph?: number;
  windDir?: string;
  weatherLabel?: string;
  summary?: string;
}

const memoryWx = new Map<string, CacheEnvelope<CityWeather>>();
const memoryRideWx = new Map<string, CacheEnvelope<RideDateWeather>>();
const inflightWx = new Map<string, Promise<CityWeather | null>>();
const inflightRideWx = new Map<string, Promise<RideDateWeather | null>>();

function readCache<T>(mem: Map<string, CacheEnvelope<T>>, key: string): T | null {
  const now = Date.now();
  const inMem = mem.get(key);
  if (inMem && inMem.expiresAt > now) {
    return inMem.data;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (parsed && typeof parsed.expiresAt === 'number' && parsed.expiresAt > now && parsed.data) {
      mem.set(key, parsed);
      return parsed.data;
    }
  } catch {
    // Ignore storage read errors silently
  }
  return null;
}

function writeCache<T>(mem: Map<string, CacheEnvelope<T>>, key: string, data: T): void {
  const env: CacheEnvelope<T> = { expiresAt: Date.now() + CACHE_TTL_MS, data };
  mem.set(key, env);
  try {
    window.localStorage.setItem(key, JSON.stringify(env));
  } catch {
    // Ignore storage quota errors silently
  }
}

function normalizeCityKey(cityLabel: string): string {
  return cityLabel.trim().toLowerCase().replace(/\s+/g, ' ');
}

function weatherApiUrl(city: string, date?: string): string {
  const params = new URLSearchParams({ city });
  if (date) params.set('date', date);
  return `/api/weather?${params.toString()}`;
}

export async function fetchCityWeather(cityLabel: string): Promise<CityWeather | null> {
  const cleaned = cityLabel.trim();
  if (!cleaned) return null;

  const cacheKey = `${WX_CACHE_PREFIX}${normalizeCityKey(cleaned)}`;
  const cached = readCache(memoryWx, cacheKey);
  if (cached) return cached;

  const pending = inflightWx.get(cacheKey);
  if (pending) return pending;

  const task = (async (): Promise<CityWeather | null> => {
    try {
      const res = await fetch(weatherApiUrl(cleaned));
      if (!res.ok) return null;
      const json = (await res.json()) as Partial<CityWeather> & { error?: string };
      if (typeof json.tempF !== 'number' || !json.weatherLabel) return null;

      const weather: CityWeather = {
        cityLabel: json.cityLabel?.trim() || cleaned,
        tempF: Math.round(json.tempF),
        windMph: Math.round(json.windMph ?? 0),
        windDir: json.windDir ?? '',
        weatherLabel: json.weatherLabel,
        sunsetTime: json.sunsetTime ?? '',
        daily: json.daily ?? {},
        alerts: Array.isArray(json.alerts) ? json.alerts : [],
        fetchedAt: json.fetchedAt ?? Date.now(),
      };

      writeCache(memoryWx, cacheKey, weather);
      return weather;
    } catch {
      return null;
    } finally {
      inflightWx.delete(cacheKey);
    }
  })();

  inflightWx.set(cacheKey, task);
  return task;
}

export async function fetchRideDateWeather(
  cityLabel: string,
  isoDate: string
): Promise<RideDateWeather | null> {
  const cleaned = cityLabel.trim();
  if (!cleaned || !isoDate) return null;

  const cacheKey = `${RIDE_WX_CACHE_PREFIX}${normalizeCityKey(cleaned)}:${isoDate}`;
  const cached = readCache(memoryRideWx, cacheKey);
  if (cached) return cached;

  const pending = inflightRideWx.get(cacheKey);
  if (pending) return pending;

  const task = (async (): Promise<RideDateWeather | null> => {
    try {
      const res = await fetch(weatherApiUrl(cleaned, isoDate));
      if (!res.ok) return null;
      const json = (await res.json()) as RideDateWeather & { error?: string };
      if (typeof json.available !== 'boolean') return null;
      writeCache(memoryRideWx, cacheKey, json);
      return json;
    } catch {
      return null;
    } finally {
      inflightRideWx.delete(cacheKey);
    }
  })();

  inflightRideWx.set(cacheKey, task);
  return task;
}

export function getForecastForDate(
  weather: CityWeather | null | undefined,
  isoDate: string
): DailyForecast | null {
  if (!weather) return null;
  return weather.daily[isoDate] ?? null;
}

export function formatRideWeatherStamp(weather: {
  tempF: number;
  weatherLabel: string;
  windMph: number;
}): string {
  return `${weather.tempF}°F · ${weather.weatherLabel} · ${weather.windMph} mph wind`;
}

export function alertTone(severity: string): 'red' | 'amber' {
  const level = severity.trim().toLowerCase();
  if (level === 'extreme' || level === 'severe') return 'red';
  return 'amber';
}
