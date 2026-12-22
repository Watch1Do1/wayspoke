/**
 * Live local weather client powered by Open-Meteo (free, no API key required).
 * Responses and geocoding lookups are cached in memory + localStorage for 30 minutes.
 * Fails silently and gracefully (returns null) if offline or rate-limited.
 */

const CACHE_TTL_MS = 30 * 60 * 1000;
const GEO_CACHE_PREFIX = 'wayspoke_geo_v1:';
const WX_CACHE_PREFIX = 'wayspoke_wx_v1:';

interface CacheEnvelope<T> {
  expiresAt: number;
  data: T;
}

interface GeoCoords {
  name: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface DailyForecast {
  date: string; // YYYY-MM-DD
  tempMaxF: number;
  tempMinF: number;
  windMaxMph: number;
  precipProbPct: number;
  weatherCode: number;
  weatherLabel: string;
  sunsetIso: string;
  sunsetTime: string;
}

export interface CityWeather {
  cityLabel: string;
  tempF: number;
  windMph: number;
  windDir: string;
  weatherCode: number;
  weatherLabel: string;
  sunsetTime: string;
  daily: Record<string, DailyForecast>;
  fetchedAt: number;
}

const memoryGeo = new Map<string, CacheEnvelope<GeoCoords>>();
const memoryWx = new Map<string, CacheEnvelope<CityWeather>>();
const inflightWx = new Map<string, Promise<CityWeather | null>>();

const US_STATE_MAP: Record<string, string> = {
  AL: 'Alabama',
  AK: 'Alaska',
  AZ: 'Arizona',
  AR: 'Arkansas',
  CA: 'California',
  CO: 'Colorado',
  CT: 'Connecticut',
  DE: 'Delaware',
  FL: 'Florida',
  GA: 'Georgia',
  HI: 'Hawaii',
  ID: 'Idaho',
  IL: 'Illinois',
  IN: 'Indiana',
  IA: 'Iowa',
  KS: 'Kansas',
  KY: 'Kentucky',
  LA: 'Louisiana',
  ME: 'Maine',
  MD: 'Maryland',
  MA: 'Massachusetts',
  MI: 'Michigan',
  MN: 'Minnesota',
  MS: 'Mississippi',
  MO: 'Missouri',
  MT: 'Montana',
  NE: 'Nebraska',
  NV: 'Nevada',
  NH: 'New Hampshire',
  NJ: 'New Jersey',
  NM: 'New Mexico',
  NY: 'New York',
  NC: 'North Carolina',
  ND: 'North Dakota',
  OH: 'Ohio',
  OK: 'Oklahoma',
  OR: 'Oregon',
  PA: 'Pennsylvania',
  RI: 'Rhode Island',
  SC: 'South Carolina',
  SD: 'South Dakota',
  TN: 'Tennessee',
  TX: 'Texas',
  UT: 'Utah',
  VT: 'Vermont',
  VA: 'Virginia',
  WA: 'Washington',
  WV: 'West Virginia',
  WI: 'Wisconsin',
  WY: 'Wyoming',
};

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

export function getWeatherLabel(code: number): string {
  if (code === 0) return 'Clear';
  if (code === 1) return 'Mostly Clear';
  if (code === 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 55) return 'Drizzle';
  if (code === 56 || code === 57) return 'Freezing Drizzle';
  if (code >= 61 && code <= 65) return 'Rain';
  if (code === 66 || code === 67) return 'Freezing Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain Showers';
  if (code === 85 || code === 86) return 'Snow Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Fair';
}

export function getWindCardinal(degrees: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((degrees % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

export function formatSunsetTime(iso: string): string {
  // Open-Meteo returns local time like "2026-12-22T16:39" when timezone=auto
  const timePart = iso.includes('T') ? iso.split('T')[1] : iso;
  const [hStr, mStr] = timePart.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return '';
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function normalizeCityKey(cityLabel: string): string {
  return cityLabel.trim().toLowerCase().replace(/\s+/g, ' ');
}

function parseCityState(cityLabel: string): { city: string; stateFull?: string } {
  const parts = cityLabel.split(',').map((p) => p.trim()).filter(Boolean);
  const city = parts[0] ?? cityLabel.trim();
  const stateToken = parts[1]?.toUpperCase();
  const stateFull = stateToken ? US_STATE_MAP[stateToken] ?? parts[1] : undefined;
  return { city, stateFull };
}

async function geocodeCity(cityLabel: string): Promise<GeoCoords | null> {
  const key = `${GEO_CACHE_PREFIX}${normalizeCityKey(cityLabel)}`;
  const cached = readCache(memoryGeo, key);
  if (cached) return cached;

  const { city, stateFull } = parseCityState(cityLabel);
  if (!city) return null;

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      city
    )}&count=8&language=en&format=json`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      results?: Array<{
        name: string;
        admin1?: string;
        country_code?: string;
        latitude: number;
        longitude: number;
      }>;
    };
    const results = json.results;
    if (!results || results.length === 0) return null;

    let match = results[0];
    if (stateFull) {
      const lowerState = stateFull.toLowerCase();
      const byState = results.find(
        (r) =>
          (r.admin1?.toLowerCase() === lowerState ||
            r.admin1?.toLowerCase().includes(lowerState)) &&
          (!r.country_code || r.country_code === 'US')
      );
      if (byState) match = byState;
    } else {
      const usFirst = results.find((r) => r.country_code === 'US');
      if (usFirst) match = usFirst;
    }

    const coords: GeoCoords = {
      name: match.name,
      admin1: match.admin1,
      latitude: match.latitude,
      longitude: match.longitude,
    };
    writeCache(memoryGeo, key, coords);
    return coords;
  } catch {
    return null;
  }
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
      const coords = await geocodeCity(cleaned);
      if (!coords) return null;

      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
        String(coords.latitude)
      )}&longitude=${encodeURIComponent(
        String(coords.longitude)
      )}&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,weather_code,sunset&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=14`;

      const res = await fetch(url);
      if (!res.ok) return null;
      const json = (await res.json()) as {
        current?: {
          temperature_2m: number;
          weather_code: number;
          wind_speed_10m: number;
          wind_direction_10m: number;
        };
        daily?: {
          time: string[];
          temperature_2m_max: number[];
          temperature_2m_min: number[];
          precipitation_probability_max: (number | null)[];
          wind_speed_10m_max: number[];
          weather_code: number[];
          sunset: string[];
        };
      };

      if (!json.current) return null;

      const daily: Record<string, DailyForecast> = {};
      if (json.daily && Array.isArray(json.daily.time)) {
        json.daily.time.forEach((date, idx) => {
          const code = json.daily!.weather_code?.[idx] ?? 0;
          const sunsetIso = json.daily!.sunset?.[idx] ?? '';
          daily[date] = {
            date,
            tempMaxF: Math.round(json.daily!.temperature_2m_max?.[idx] ?? json.current!.temperature_2m),
            tempMinF: Math.round(json.daily!.temperature_2m_min?.[idx] ?? json.current!.temperature_2m),
            windMaxMph: Math.round(json.daily!.wind_speed_10m_max?.[idx] ?? json.current!.wind_speed_10m),
            precipProbPct: Math.round(json.daily!.precipitation_probability_max?.[idx] ?? 0),
            weatherCode: code,
            weatherLabel: getWeatherLabel(code),
            sunsetIso,
            sunsetTime: sunsetIso ? formatSunsetTime(sunsetIso) : '',
          };
        });
      }

      const todayIso = json.daily?.time?.[0];
      const sunsetTime = todayIso ? daily[todayIso]?.sunsetTime ?? '' : '';

      const weather: CityWeather = {
        cityLabel: cleaned,
        tempF: Math.round(json.current.temperature_2m),
        windMph: Math.round(json.current.wind_speed_10m),
        windDir: getWindCardinal(json.current.wind_direction_10m),
        weatherCode: json.current.weather_code,
        weatherLabel: getWeatherLabel(json.current.weather_code),
        sunsetTime,
        daily,
        fetchedAt: Date.now(),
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

export function getForecastForDate(
  weather: CityWeather | null | undefined,
  isoDate: string
): DailyForecast | null {
  if (!weather) return null;
  return weather.daily[isoDate] ?? null;
}

export function formatRideWeatherStamp(weather: CityWeather): string {
  return `${weather.tempF}°F · ${weather.weatherLabel} · ${weather.windMph} mph wind`;
}
