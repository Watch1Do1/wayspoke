/**
 * Vercel Serverless weather proxy for Wayspoke.
 * Talks to the free, commercial-safe US National Weather Service API (api.weather.gov).
 * NWS requires a unique User-Agent; browsers cannot set that header, so this function
 * is the only caller. City names are geocoded server-side — GPS tracks never leave the device.
 */

const NWS_USER_AGENT = '(Wayspoke, weather@wayspoke.app)';
const NWS_ACCEPT = 'application/geo+json';
const CACHE_CONTROL = 'public, s-maxage=900, stale-while-revalidate=1800';
const NWS_BASE = 'https://api.weather.gov';
const OBSERVATION_WINDOW_DAYS = 7;
const FORECAST_WINDOW_DAYS = 7;
const MAX_STATION_ATTEMPTS = 5;
const RIDE_HOUR_LOCAL = 10;

const US_STATE_MAP: Record<string, string> = {
  AL: 'Alabama',
  AK: 'Alaska',
  AZ: 'Arizona',
  AR: 'Arkansas',
  CA: 'California',
  CO: 'Colorado',
  CT: 'Connecticut',
  DE: 'Delaware',
  DC: 'District of Columbia',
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

/** Fast local coordinates so Front Range / common US ride cities resolve even if geocoders rate-limit. */
const LOCAL_CITY_COORDS: Record<string, { lat: number; lon: number; label: string }> = {
  'westminster, co': { lat: 39.8367, lon: -105.0372, label: 'Westminster, CO' },
  'westminster, colorado': { lat: 39.8367, lon: -105.0372, label: 'Westminster, CO' },
  'golden, co': { lat: 39.7555, lon: -105.2211, label: 'Golden, CO' },
  'golden, colorado': { lat: 39.7555, lon: -105.2211, label: 'Golden, CO' },
  'boulder, co': { lat: 40.015, lon: -105.2705, label: 'Boulder, CO' },
  'boulder, colorado': { lat: 40.015, lon: -105.2705, label: 'Boulder, CO' },
  'denver, co': { lat: 39.7392, lon: -104.9903, label: 'Denver, CO' },
  'denver, colorado': { lat: 39.7392, lon: -104.9903, label: 'Denver, CO' },
  'colorado springs, co': { lat: 38.8339, lon: -104.8214, label: 'Colorado Springs, CO' },
  'colorado springs, colorado': { lat: 38.8339, lon: -104.8214, label: 'Colorado Springs, CO' },
  'fort collins, co': { lat: 40.5853, lon: -105.0844, label: 'Fort Collins, CO' },
  'fort collins, colorado': { lat: 40.5853, lon: -105.0844, label: 'Fort Collins, CO' },
  'broomfield, co': { lat: 39.9205, lon: -105.0867, label: 'Broomfield, CO' },
  'arvada, co': { lat: 39.8028, lon: -105.0875, label: 'Arvada, CO' },
  'lakewood, co': { lat: 39.7047, lon: -105.0814, label: 'Lakewood, CO' },
  'aurora, co': { lat: 39.7294, lon: -104.8319, label: 'Aurora, CO' },
  'littleton, co': { lat: 39.6133, lon: -105.0166, label: 'Littleton, CO' },
  'longmont, co': { lat: 40.1672, lon: -105.1019, label: 'Longmont, CO' },
  'louisville, co': { lat: 39.9778, lon: -105.1319, label: 'Louisville, CO' },
  'lafayette, co': { lat: 39.9936, lon: -105.0897, label: 'Lafayette, CO' },
  'thornton, co': { lat: 39.868, lon: -104.9719, label: 'Thornton, CO' },
  'loveland, co': { lat: 40.3978, lon: -105.075, label: 'Loveland, CO' },
  'pueblo, co': { lat: 38.2544, lon: -104.6091, label: 'Pueblo, CO' },
  'grand junction, co': { lat: 39.0639, lon: -108.5506, label: 'Grand Junction, CO' },
  'durango, co': { lat: 37.2753, lon: -107.8801, label: 'Durango, CO' },
  'aspen, co': { lat: 39.1911, lon: -106.8175, label: 'Aspen, CO' },
  'vail, co': { lat: 39.6403, lon: -106.3742, label: 'Vail, CO' },
  'steamboat springs, co': { lat: 40.485, lon: -106.8317, label: 'Steamboat Springs, CO' },
  'idaho springs, co': { lat: 39.7425, lon: -105.5136, label: 'Idaho Springs, CO' },
  'seattle, wa': { lat: 47.6062, lon: -122.3321, label: 'Seattle, WA' },
  'portland, or': { lat: 45.5152, lon: -122.6784, label: 'Portland, OR' },
  'san francisco, ca': { lat: 37.7749, lon: -122.4194, label: 'San Francisco, CA' },
  'los angeles, ca': { lat: 34.0522, lon: -118.2437, label: 'Los Angeles, CA' },
  'san diego, ca': { lat: 32.7157, lon: -117.1611, label: 'San Diego, CA' },
  'austin, tx': { lat: 30.2672, lon: -97.7431, label: 'Austin, TX' },
  'chicago, il': { lat: 41.8781, lon: -87.6298, label: 'Chicago, IL' },
  'new york, ny': { lat: 40.7128, lon: -74.006, label: 'New York, NY' },
  'boston, ma': { lat: 42.3601, lon: -71.0589, label: 'Boston, MA' },
  'minneapolis, mn': { lat: 44.9778, lon: -93.265, label: 'Minneapolis, MN' },
  'salt lake city, ut': { lat: 40.7608, lon: -111.891, label: 'Salt Lake City, UT' },
  'washington, dc': { lat: 38.9072, lon: -77.0369, label: 'Washington, DC' },
  'atlanta, ga': { lat: 33.749, lon: -84.388, label: 'Atlanta, GA' },
  'miami, fl': { lat: 25.7617, lon: -80.1918, label: 'Miami, FL' },
  'phoenix, az': { lat: 33.4484, lon: -112.074, label: 'Phoenix, AZ' },
  'tucson, az': { lat: 32.2226, lon: -110.9747, label: 'Tucson, AZ' },
  'boise, id': { lat: 43.615, lon: -116.2023, label: 'Boise, ID' },
  'missoula, mt': { lat: 46.8721, lon: -113.994, label: 'Missoula, MT' },
  'bend, or': { lat: 44.0582, lon: -121.3153, label: 'Bend, OR' },
};

interface GeoPoint {
  lat: number;
  lon: number;
  label: string;
}

interface NwsAlert {
  event: string;
  severity: string;
  headline: string;
}

interface DailyForecast {
  date: string;
  tempMaxF: number;
  tempMinF: number;
  windMaxMph: number;
  precipProbPct: number;
  weatherLabel: string;
  sunsetTime: string;
}

interface CityWeatherPayload {
  cityLabel: string;
  tempF: number;
  windMph: number;
  windDir: string;
  weatherLabel: string;
  sunsetTime: string;
  daily: Record<string, DailyForecast>;
  alerts: NwsAlert[];
  fetchedAt: number;
  source: 'nws';
}

interface RideDateWeatherPayload {
  available: boolean;
  reason?: string;
  date?: string;
  cityLabel?: string;
  tempF?: number;
  windMph?: number;
  windDir?: string;
  weatherLabel?: string;
  summary?: string;
  source?: 'nws';
}

interface QuantitativeValue {
  unitCode?: string;
  value?: number | null;
}

interface NwsPeriod {
  name?: string;
  startTime: string;
  endTime?: string;
  isDaytime?: boolean;
  temperature?: number;
  temperatureUnit?: string;
  windSpeed?: string;
  windDirection?: string;
  shortForecast?: string;
  probabilityOfPrecipitation?: { value?: number | null };
}

interface NwsObservationProps {
  timestamp?: string;
  textDescription?: string | null;
  temperature?: QuantitativeValue;
  windSpeed?: QuantitativeValue;
  windDirection?: QuantitativeValue;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': CACHE_CONTROL,
      'CDN-Cache-Control': CACHE_CONTROL,
      'Vercel-CDN-Cache-Control': CACHE_CONTROL,
    },
  });
}

function normalizeCityKey(cityLabel: string): string {
  return cityLabel.trim().toLowerCase().replace(/\s+/g, ' ');
}

function parseCityState(cityLabel: string): { city: string; stateAbbr?: string; stateFull?: string } {
  const parts = cityLabel.split(',').map((p) => p.trim()).filter(Boolean);
  const city = parts[0] ?? cityLabel.trim();
  const stateToken = parts[1];
  if (!stateToken) return { city };
  const upper = stateToken.toUpperCase();
  if (US_STATE_MAP[upper]) {
    return { city, stateAbbr: upper, stateFull: US_STATE_MAP[upper] };
  }
  const abbr = Object.entries(US_STATE_MAP).find(([, name]) => name.toLowerCase() === stateToken.toLowerCase())?.[0];
  return { city, stateAbbr: abbr, stateFull: abbr ? US_STATE_MAP[abbr] : stateToken };
}

function roundCoord(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function celsiusToF(c: number): number {
  return Math.round((c * 9) / 5 + 32);
}

function kmhToMph(kmh: number): number {
  return Math.round(kmh * 0.621371);
}

function windCardinal(degrees: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

function parseWindMph(windSpeed: string | undefined): number {
  if (!windSpeed) return 0;
  const nums = windSpeed.match(/\d+(\.\d+)?/g);
  if (!nums || nums.length === 0) return 0;
  return Math.round(Math.max(...nums.map(Number)));
}

function isoDateInZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function daysBetween(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const from = Date.UTC(fy, fm - 1, fd);
  const to = Date.UTC(ty, tm - 1, td);
  return Math.round((to - from) / 86400000);
}

function formatClockInZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

/** NOAA sunrise/sunset approximation. Returns sunset as a Date (UTC instant). */
function computeSunsetUtc(lat: number, lon: number, isoDate: string): Date | null {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return null;
  const rad = Math.PI / 180;
  const n1 = Math.floor(275 * month / 9);
  const n2 = Math.floor((month + 9) / 12);
  const n3 = 1 + Math.floor((year - 4 * Math.floor(year / 4) + 2) / 3);
  const n = n1 - n2 * n3 + day - 30;
  const lngHour = lon / 15;
  const t = n + (18 - lngHour) / 24;
  const m = 0.9856 * t - 3.289;
  let l = m + 1.916 * Math.sin(m * rad) + 0.02 * Math.sin(2 * m * rad) + 282.634;
  l = ((l % 360) + 360) % 360;
  let ra = Math.atan(0.91764 * Math.tan(l * rad)) / rad;
  ra = ((ra % 360) + 360) % 360;
  const lQuad = Math.floor(l / 90) * 90;
  const raQuad = Math.floor(ra / 90) * 90;
  ra = (ra + (lQuad - raQuad)) / 15;
  const sinDec = 0.39782 * Math.sin(l * rad);
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosH = (Math.cos(90.833 * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad));
  if (cosH > 1 || cosH < -1) return null;
  const h = Math.acos(cosH) / rad / 15;
  const localT = h + ra - 0.06571 * t - 6.622;
  let ut = localT - lngHour;
  ut = ((ut % 24) + 24) % 24;
  const hours = Math.floor(ut);
  const minutes = Math.round((ut - hours) * 60);
  return new Date(Date.UTC(year, month - 1, day, hours, minutes, 0));
}

function sunsetLabel(lat: number, lon: number, isoDate: string, timeZone: string): string {
  const instant = computeSunsetUtc(lat, lon, isoDate);
  if (!instant) return '';
  return formatClockInZone(instant, timeZone);
}

async function fetchJson(url: string, headers: Record<string, string>): Promise<unknown> {
  const res = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    throw new Error(`Request failed (${res.status}) for ${url}`);
  }
  return res.json();
}

async function nwsJson(url: string): Promise<unknown> {
  return fetchJson(url, {
    'User-Agent': NWS_USER_AGENT,
    Accept: NWS_ACCEPT,
  });
}

async function geocodeCity(cityLabel: string): Promise<GeoPoint | null> {
  const key = normalizeCityKey(cityLabel);
  const local = LOCAL_CITY_COORDS[key];
  if (local) return local;

  const { city, stateAbbr, stateFull } = parseCityState(cityLabel);
  if (!city) return null;
  const query = stateAbbr ? `${city}, ${stateAbbr}` : cityLabel.trim();

  try {
    const nominatimUrl =
      `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=us&q=${encodeURIComponent(query)}`;
    const nominatim = (await fetchJson(nominatimUrl, {
      'User-Agent': NWS_USER_AGENT,
      Accept: 'application/json',
    })) as Array<{ lat?: string; lon?: string; display_name?: string }>;
    const hit = nominatim.find((row) => row.lat && row.lon);
    if (hit?.lat && hit.lon) {
      return {
        lat: Number(hit.lat),
        lon: Number(hit.lon),
        label: cityLabel.trim(),
      };
    }
  } catch {
    // Fall through to the Census geocoder.
  }

  try {
    const censusQuery = stateFull ? `${city}, ${stateFull}` : query;
    const censusUrl =
      `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?address=${encodeURIComponent(
        censusQuery
      )}&benchmark=Public_AR_Current&format=json`;
    const census = (await fetchJson(censusUrl, { Accept: 'application/json' })) as {
      result?: { addressMatches?: Array<{ coordinates?: { x?: number; y?: number } }> };
    };
    const match = census.result?.addressMatches?.[0]?.coordinates;
    if (match && typeof match.y === 'number' && typeof match.x === 'number') {
      return { lat: match.y, lon: match.x, label: cityLabel.trim() };
    }
  } catch {
    // Geocoding failed.
  }

  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function observationTempF(obs: NwsObservationProps | undefined): number | null {
  const raw = obs?.temperature?.value;
  if (typeof raw !== 'number' || Number.isNaN(raw)) return null;
  const unit = obs?.temperature?.unitCode ?? '';
  if (unit.includes('degF')) return Math.round(raw);
  return celsiusToF(raw);
}

function observationWindMph(obs: NwsObservationProps | undefined): number | null {
  const raw = obs?.windSpeed?.value;
  if (typeof raw !== 'number' || Number.isNaN(raw)) return null;
  const unit = obs?.windSpeed?.unitCode ?? '';
  if (unit.includes('mi_h') || unit.includes('mph')) return Math.round(raw);
  if (unit.includes('m_s')) return Math.round(raw * 2.23694);
  return kmhToMph(raw);
}

function observationWindDir(obs: NwsObservationProps | undefined): string {
  const raw = obs?.windDirection?.value;
  if (typeof raw !== 'number' || Number.isNaN(raw)) return '';
  return windCardinal(raw);
}

function skyLabel(text: string | null | undefined, fallback = 'Fair'): string {
  const cleaned = text?.trim();
  return cleaned ? cleaned : fallback;
}

function periodDate(period: NwsPeriod): string {
  return period.startTime.slice(0, 10);
}

function buildDailyForecasts(
  periods: NwsPeriod[],
  hourly: NwsPeriod[],
  lat: number,
  lon: number,
  timeZone: string
): Record<string, DailyForecast> {
  const daily: Record<string, DailyForecast> = {};

  for (const period of periods) {
    const date = periodDate(period);
    const existing = daily[date] ?? {
      date,
      tempMaxF: period.temperature ?? 0,
      tempMinF: period.temperature ?? 0,
      windMaxMph: parseWindMph(period.windSpeed),
      precipProbPct: Math.round(period.probabilityOfPrecipitation?.value ?? 0),
      weatherLabel: period.shortForecast || 'Fair',
      sunsetTime: sunsetLabel(lat, lon, date, timeZone),
    };

    const temp = period.temperature ?? existing.tempMaxF;
    if (period.isDaytime) {
      existing.tempMaxF = temp;
      existing.weatherLabel = period.shortForecast || existing.weatherLabel;
    } else {
      existing.tempMinF = temp;
      if (!daily[date]) {
        existing.tempMaxF = temp;
        existing.weatherLabel = period.shortForecast || existing.weatherLabel;
      }
    }
    existing.windMaxMph = Math.max(existing.windMaxMph, parseWindMph(period.windSpeed));
    existing.precipProbPct = Math.max(
      existing.precipProbPct,
      Math.round(period.probabilityOfPrecipitation?.value ?? 0)
    );
    daily[date] = existing;
  }

  const hourlyByDate = new Map<string, NwsPeriod[]>();
  for (const hour of hourly) {
    const date = periodDate(hour);
    const list = hourlyByDate.get(date) ?? [];
    list.push(hour);
    hourlyByDate.set(date, list);
  }
  for (const [date, hours] of hourlyByDate) {
    const temps = hours.map((h) => h.temperature).filter((t): t is number => typeof t === 'number');
    if (temps.length === 0) continue;
    const existing = daily[date];
    if (!existing) {
      daily[date] = {
        date,
        tempMaxF: Math.max(...temps),
        tempMinF: Math.min(...temps),
        windMaxMph: Math.max(...hours.map((h) => parseWindMph(h.windSpeed))),
        precipProbPct: Math.max(...hours.map((h) => Math.round(h.probabilityOfPrecipitation?.value ?? 0))),
        weatherLabel: hours[0]?.shortForecast || 'Fair',
        sunsetTime: sunsetLabel(lat, lon, date, timeZone),
      };
    } else {
      existing.tempMaxF = Math.max(existing.tempMaxF, ...temps);
      existing.tempMinF = Math.min(existing.tempMinF, ...temps);
    }
  }

  return daily;
}

function formatStamp(tempF: number, weatherLabel: string, windMph: number): string {
  return `${tempF}°F · ${weatherLabel} · ${windMph} mph wind`;
}

async function loadStations(stationsUrl: string): Promise<string[]> {
  const json = asRecord(await nwsJson(stationsUrl));
  const features = Array.isArray(json?.features) ? json!.features : [];
  const ids: string[] = [];
  for (const feature of features) {
    const rec = asRecord(feature);
    const props = asRecord(rec?.properties);
    const id = typeof props?.stationIdentifier === 'string' ? props.stationIdentifier : null;
    if (id) ids.push(id);
    if (ids.length >= MAX_STATION_ATTEMPTS) break;
  }
  if (ids.length === 0 && Array.isArray(json?.observationStations)) {
    for (const stationUrl of json!.observationStations as unknown[]) {
      if (typeof stationUrl !== 'string') continue;
      const id = stationUrl.split('/').pop();
      if (id) ids.push(id);
      if (ids.length >= MAX_STATION_ATTEMPTS) break;
    }
  }
  return ids;
}

async function latestUsableObservation(stationIds: string[]): Promise<NwsObservationProps | null> {
  for (const stationId of stationIds) {
    try {
      const json = asRecord(await nwsJson(`${NWS_BASE}/stations/${encodeURIComponent(stationId)}/observations/latest`));
      const props = asRecord(json?.properties) as NwsObservationProps | null;
      if (props && observationTempF(props) !== null) return props;
    } catch {
      // Try the next nearest station.
    }
  }
  return null;
}

async function loadAlerts(lat: number, lon: number): Promise<NwsAlert[]> {
  try {
    const json = asRecord(
      await nwsJson(`${NWS_BASE}/alerts/active?point=${roundCoord(lat)},${roundCoord(lon)}`)
    );
    const features = Array.isArray(json?.features) ? json!.features : [];
    const alerts: NwsAlert[] = [];
    for (const feature of features) {
      const props = asRecord(asRecord(feature)?.properties);
      const event = typeof props?.event === 'string' ? props.event : '';
      if (!event) continue;
      alerts.push({
        event,
        severity: typeof props?.severity === 'string' ? props.severity : 'Unknown',
        headline: typeof props?.headline === 'string' ? props.headline : event,
      });
    }
    return alerts;
  } catch {
    return [];
  }
}

interface PointBundle {
  forecastUrl: string;
  hourlyUrl: string;
  stationsUrl: string;
  timeZone: string;
}

async function loadPoint(lat: number, lon: number): Promise<PointBundle> {
  const json = asRecord(await nwsJson(`${NWS_BASE}/points/${roundCoord(lat)},${roundCoord(lon)}`));
  const props = asRecord(json?.properties);
  const forecastUrl = typeof props?.forecast === 'string' ? props.forecast : '';
  const hourlyUrl = typeof props?.forecastHourly === 'string' ? props.forecastHourly : '';
  const stationsUrl = typeof props?.observationStations === 'string' ? props.observationStations : '';
  const timeZone = typeof props?.timeZone === 'string' ? props.timeZone : 'America/Denver';
  if (!forecastUrl || !hourlyUrl) {
    throw new Error('NWS point lookup did not return forecast URLs');
  }
  return { forecastUrl, hourlyUrl, stationsUrl, timeZone };
}

function periodsFrom(json: unknown): NwsPeriod[] {
  const props = asRecord(asRecord(json)?.properties);
  return Array.isArray(props?.periods) ? (props!.periods as NwsPeriod[]) : [];
}

async function buildCityWeather(cityLabel: string, point: GeoPoint): Promise<CityWeatherPayload> {
  const bundle = await loadPoint(point.lat, point.lon);
  const [forecastJson, hourlyJson, stationIds, alerts] = await Promise.all([
    nwsJson(bundle.forecastUrl),
    nwsJson(bundle.hourlyUrl),
    bundle.stationsUrl ? loadStations(bundle.stationsUrl) : Promise.resolve([] as string[]),
    loadAlerts(point.lat, point.lon),
  ]);

  const forecastPeriods = periodsFrom(forecastJson);
  const hourlyPeriods = periodsFrom(hourlyJson);
  const observation = stationIds.length > 0 ? await latestUsableObservation(stationIds) : null;
  const hourlyNow = hourlyPeriods[0];

  let tempF: number;
  let windMph: number;
  let windDir: string;
  let weatherLabel: string;

  const obsTemp = observationTempF(observation ?? undefined);
  if (obsTemp !== null) {
    tempF = obsTemp;
    windMph = observationWindMph(observation ?? undefined) ?? parseWindMph(hourlyNow?.windSpeed);
    windDir = observationWindDir(observation ?? undefined) || hourlyNow?.windDirection || '';
    weatherLabel = skyLabel(observation?.textDescription, hourlyNow?.shortForecast || 'Fair');
  } else if (hourlyNow && typeof hourlyNow.temperature === 'number') {
    tempF = Math.round(hourlyNow.temperature);
    windMph = parseWindMph(hourlyNow.windSpeed);
    windDir = hourlyNow.windDirection || '';
    weatherLabel = hourlyNow.shortForecast || 'Fair';
  } else if (forecastPeriods[0] && typeof forecastPeriods[0].temperature === 'number') {
    tempF = Math.round(forecastPeriods[0].temperature);
    windMph = parseWindMph(forecastPeriods[0].windSpeed);
    windDir = forecastPeriods[0].windDirection || '';
    weatherLabel = forecastPeriods[0].shortForecast || 'Fair';
  } else {
    throw new Error('NWS returned no usable current conditions');
  }

  const todayIso = isoDateInZone(new Date(), bundle.timeZone);
  const daily = buildDailyForecasts(
    forecastPeriods,
    hourlyPeriods,
    point.lat,
    point.lon,
    bundle.timeZone
  );

  return {
    cityLabel: cityLabel.trim(),
    tempF,
    windMph,
    windDir,
    weatherLabel,
    sunsetTime: daily[todayIso]?.sunsetTime || sunsetLabel(point.lat, point.lon, todayIso, bundle.timeZone),
    daily,
    alerts,
    fetchedAt: Date.now(),
    source: 'nws',
  };
}

function observationMs(obs: NwsObservationProps): number | null {
  if (!obs.timestamp) return null;
  const ms = Date.parse(obs.timestamp);
  return Number.isFinite(ms) ? ms : null;
}

function pickRideObservation(observations: NwsObservationProps[], targetMs: number): NwsObservationProps | null {
  const withTemp = observations.filter((obs) => observationTempF(obs) !== null && observationMs(obs) !== null);
  const pool = withTemp.length > 0 ? withTemp : observations.filter((obs) => observationMs(obs) !== null);
  if (pool.length === 0) return null;
  return pool.reduce((best, obs) => {
    const bestDelta = Math.abs((observationMs(best) ?? 0) - targetMs);
    const delta = Math.abs((observationMs(obs) ?? 0) - targetMs);
    return delta < bestDelta ? obs : best;
  });
}

function nearestNonEmptySky(observations: NwsObservationProps[], targetMs: number): string {
  const withSky = observations.filter((obs) => obs.textDescription && obs.textDescription.trim());
  if (withSky.length === 0) return '';
  const best = withSky.reduce((acc, obs) => {
    const accDelta = Math.abs((observationMs(acc) ?? 0) - targetMs);
    const delta = Math.abs((observationMs(obs) ?? 0) - targetMs);
    return delta < accDelta ? obs : acc;
  });
  return best.textDescription?.trim() ?? '';
}

function nearestWind(observations: NwsObservationProps[], targetMs: number): { mph: number; dir: string } {
  const withWind = observations.filter((obs) => observationWindMph(obs) !== null);
  if (withWind.length === 0) return { mph: 0, dir: '' };
  const best = withWind.reduce((acc, obs) => {
    const accDelta = Math.abs((observationMs(acc) ?? 0) - targetMs);
    const delta = Math.abs((observationMs(obs) ?? 0) - targetMs);
    return delta < accDelta ? obs : acc;
  });
  return { mph: observationWindMph(best) ?? 0, dir: observationWindDir(best) };
}

async function loadDayObservations(
  stationIds: string[],
  startIso: string,
  endIso: string
): Promise<NwsObservationProps[]> {
  for (const stationId of stationIds) {
    try {
      const url =
        `${NWS_BASE}/stations/${encodeURIComponent(stationId)}/observations` +
        `?start=${encodeURIComponent(startIso)}&end=${encodeURIComponent(endIso)}`;
      const json = asRecord(await nwsJson(url));
      const features = Array.isArray(json?.features) ? json!.features : [];
      const observations = features
        .map((feature) => asRecord(asRecord(feature)?.properties) as NwsObservationProps | null)
        .filter((props): props is NwsObservationProps => Boolean(props));
      if (observations.some((obs) => observationTempF(obs) !== null)) {
        return observations;
      }
    } catch {
      // Try the next station.
    }
  }
  return [];
}

function zonedLocalToUtcIso(isoDate: string, hour: number, timeZone: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const desiredAsUtc = Date.UTC(year, month - 1, day, hour, 0, 0);
  let utc = desiredAsUtc;
  for (let i = 0; i < 3; i += 1) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(utc));
    const read = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value ?? '0');
    const hourValue = read('hour') === 24 ? 0 : read('hour');
    const zonedAsUtc = Date.UTC(read('year'), read('month') - 1, read('day'), hourValue, read('minute'), read('second'));
    utc += desiredAsUtc - zonedAsUtc;
  }
  return new Date(utc).toISOString();
}

async function buildRideDateWeather(
  cityLabel: string,
  isoDate: string,
  point: GeoPoint
): Promise<RideDateWeatherPayload> {
  const bundle = await loadPoint(point.lat, point.lon);
  const todayIso = isoDateInZone(new Date(), bundle.timeZone);
  const ageDays = daysBetween(isoDate, todayIso);

  if (ageDays < 0) {
    if (ageDays < -FORECAST_WINDOW_DAYS) {
      return { available: false, reason: 'NWS forecasts cover the next 7 days' };
    }
    const weather = await buildCityWeather(cityLabel, point);
    const day = weather.daily[isoDate];
    if (!day) {
      return { available: false, reason: 'NWS forecasts cover the next 7 days' };
    }
    return {
      available: true,
      date: isoDate,
      cityLabel: cityLabel.trim(),
      tempF: day.tempMaxF,
      windMph: day.windMaxMph,
      weatherLabel: day.weatherLabel,
      summary: formatStamp(day.tempMaxF, day.weatherLabel, day.windMaxMph),
      source: 'nws',
    };
  }

  if (ageDays === 0) {
    const weather = await buildCityWeather(cityLabel, point);
    return {
      available: true,
      date: isoDate,
      cityLabel: weather.cityLabel,
      tempF: weather.tempF,
      windMph: weather.windMph,
      windDir: weather.windDir,
      weatherLabel: weather.weatherLabel,
      summary: formatStamp(weather.tempF, weather.weatherLabel, weather.windMph),
      source: 'nws',
    };
  }

  if (ageDays > OBSERVATION_WINDOW_DAYS) {
    return { available: false, reason: 'NWS observations cover the last 7 days' };
  }

  const stationIds = bundle.stationsUrl ? await loadStations(bundle.stationsUrl) : [];
  const startIso = zonedLocalToUtcIso(isoDate, 0, bundle.timeZone);
  const endIso = zonedLocalToUtcIso(addDaysIso(isoDate, 1), 0, bundle.timeZone);
  const observations = await loadDayObservations(stationIds, startIso, endIso);
  const targetMs = Date.parse(zonedLocalToUtcIso(isoDate, RIDE_HOUR_LOCAL, bundle.timeZone));
  const picked = pickRideObservation(observations, targetMs);
  const tempF = observationTempF(picked ?? undefined);
  if (!picked || tempF === null) {
    return { available: false, reason: 'No NWS observation was available for that ride date' };
  }
  const wind = observationWindMph(picked) !== null
    ? { mph: observationWindMph(picked) ?? 0, dir: observationWindDir(picked) }
    : nearestWind(observations, targetMs);
  const weatherLabel = skyLabel(picked.textDescription, nearestNonEmptySky(observations, targetMs) || 'Fair');

  return {
    available: true,
    date: isoDate,
    cityLabel: cityLabel.trim(),
    tempF,
    windMph: wind.mph,
    windDir: wind.dir,
    weatherLabel,
    summary: formatStamp(tempF, weatherLabel, wind.mph),
    source: 'nws',
  };
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export async function GET(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const city = url.searchParams.get('city')?.trim() ?? '';
    const date = url.searchParams.get('date')?.trim() ?? '';

    if (!city) {
      return jsonResponse({ error: 'city is required' }, 400);
    }
    if (date && !isIsoDate(date)) {
      return jsonResponse({ error: 'date must be YYYY-MM-DD' }, 400);
    }

    const point = await geocodeCity(city);
    if (!point) {
      return jsonResponse({ error: 'Could not geocode that US city' }, 404);
    }

    if (date) {
      const payload = await buildRideDateWeather(city, date, point);
      return jsonResponse(payload, payload.available ? 200 : 200);
    }

    const weather = await buildCityWeather(city, point);
    return jsonResponse(weather);
  } catch (err) {
    console.error('NWS weather proxy failed', err);
    return jsonResponse({ error: 'Weather is unavailable right now' }, 502);
  }
}
