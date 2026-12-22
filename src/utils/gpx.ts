/**
 * Lightweight client-side GPX parser using browser DOMParser (no external libraries).
 * Extracts track metadata, computes distance/duration/elevation, and downsamples routePoints.
 */

export interface ParsedGpxRide {
  title: string;
  date: string; // YYYY-MM-DD
  distanceMiles: number;
  durationMinutes: number;
  elevationFeet?: number;
  routePoints: [number, number][]; // [lat, lon], max 120 points
  pointCount: number;
  durationEstimated: boolean;
}

const MAX_ROUTE_POINTS = 120;
const EARTH_RADIUS_MILES = 3958.7613;
const METERS_TO_FEET = 3.28084;
const FALLBACK_AVG_MPH = 13.5;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_MILES * c;
}

function downsamplePoints(points: [number, number][], maxPoints: number): [number, number][] {
  if (points.length <= maxPoints) return points;
  const result: [number, number][] = [];
  const step = (points.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints - 1; i++) {
    result.push(points[Math.round(i * step)]);
  }
  result.push(points[points.length - 1]);
  return result;
}

function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseGpxText(xmlText: string, fallbackFileName?: string): ParsedGpxRide {
  if (!xmlText || !xmlText.trim()) {
    throw new Error('The selected .gpx file is empty.');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');

  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('Could not parse this file. Please choose a valid XML .gpx track file.');
  }

  const gpxRoot = doc.querySelector('gpx');
  if (!gpxRoot) {
    throw new Error('This XML file does not appear to be a valid GPX file (missing <gpx> tag).');
  }

  const rawTitle =
    doc.querySelector('trk > name')?.textContent?.trim() ||
    doc.querySelector('rte > name')?.textContent?.trim() ||
    doc.querySelector('metadata > name')?.textContent?.trim() ||
    fallbackFileName?.replace(/\.gpx$/i, '').replace(/[_-]+/g, ' ').trim() ||
    'Imported GPX Ride';

  let pointElements = Array.from(doc.querySelectorAll('trkpt'));
  if (pointElements.length < 2) {
    pointElements = Array.from(doc.querySelectorAll('rtept'));
  }

  if (pointElements.length < 2) {
    throw new Error('This GPX file needs at least 2 track points (<trkpt>) to calculate a ride.');
  }

  const coords: [number, number][] = [];
  let distanceMiles = 0;
  let elevGainMeters = 0;
  let prevEle: number | null = null;
  let validEleCount = 0;
  let firstTimeMs: number | null = null;
  let lastTimeMs: number | null = null;

  for (const el of pointElements) {
    const latStr = el.getAttribute('lat');
    const lonStr = el.getAttribute('lon');
    if (latStr === null || lonStr === null) continue;

    const lat = Number(latStr);
    const lon = Number(lonStr);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) continue;

    if (coords.length > 0) {
      const prev = coords[coords.length - 1];
      distanceMiles += haversineMiles(prev[0], prev[1], lat, lon);
    }
    coords.push([lat, lon]);

    const eleText = el.querySelector('ele')?.textContent?.trim();
    if (eleText !== undefined && eleText !== '') {
      const ele = Number(eleText);
      if (Number.isFinite(ele)) {
        validEleCount += 1;
        if (prevEle !== null && ele > prevEle) {
          elevGainMeters += ele - prevEle;
        }
        prevEle = ele;
      }
    }

    const timeText = el.querySelector('time')?.textContent?.trim();
    if (timeText) {
      const ms = Date.parse(timeText);
      if (Number.isFinite(ms)) {
        if (firstTimeMs === null || ms < firstTimeMs) firstTimeMs = ms;
        if (lastTimeMs === null || ms > lastTimeMs) lastTimeMs = ms;
      }
    }
  }

  if (coords.length < 2) {
    throw new Error('Could not find at least 2 valid latitude/longitude points in this GPX file.');
  }

  const roundedDistance = Math.max(0.1, Number(distanceMiles.toFixed(1)));

  let durationMinutes: number;
  let durationEstimated = false;
  if (firstTimeMs !== null && lastTimeMs !== null && lastTimeMs > firstTimeMs) {
    durationMinutes = Math.max(1, Math.round((lastTimeMs - firstTimeMs) / 60000));
  } else {
    durationMinutes = Math.max(1, Math.round((roundedDistance / FALLBACK_AVG_MPH) * 60));
    durationEstimated = true;
  }

  const date =
    firstTimeMs !== null ? formatLocalIsoDate(new Date(firstTimeMs)) : formatLocalIsoDate(new Date());

  const elevationFeet =
    validEleCount >= 2 ? Math.round(elevGainMeters * METERS_TO_FEET) : undefined;

  return {
    title: rawTitle,
    date,
    distanceMiles: roundedDistance,
    durationMinutes,
    elevationFeet,
    routePoints: downsamplePoints(coords, MAX_ROUTE_POINTS),
    pointCount: coords.length,
    durationEstimated,
  };
}

export async function parseGpxFile(file: File): Promise<ParsedGpxRide> {
  if (!file.name.toLowerCase().endsWith('.gpx')) {
    throw new Error('Please choose a .gpx file.');
  }
  const text = await file.text();
  return parseGpxText(text, file.name);
}
