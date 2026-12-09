/**
 * Finds which listed earthquake the user probably felt, using the two free, keyless FDSN event
 * web services run by the agencies themselves:
 * - USGS: https://earthquake.usgs.gov/fdsnws/event/1/  (GeoJSON)
 * - EMSC: https://www.seismicportal.eu/fdsnws/event/1/ (GeoJSON-like JSON)
 * Right after shaking, the event is often not listed yet; the report works without a match.
 */
export type QuakeEvent = {
  source: 'USGS' | 'EMSC';
  id: string;
  time: number; // epoch ms
  lat: number;
  lng: number;
  magnitude: number;
  place: string;
  url: string;
};

const EARTH_RADIUS_KM = 6371;

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Rough distance up to which an earthquake of magnitude M is usually felt (km).
 * M3 ≈ 45 km, M4 ≈ 125 km, M5 ≈ 350 km, M6 ≈ 1000 km. Deliberately generous.
 */
export function feltRadiusKm(magnitude: number): number {
  return Math.min(3000, 10 ** (0.45 * magnitude + 0.3));
}

/** Seismic waves arrive within minutes; people report up to an hour later. */
const BEFORE_MS = 60 * 60 * 1000;
const AFTER_MS = 3 * 60 * 1000;

/** Picks the most plausible felt event for a report at (lat, lng) at feltAt, or undefined. */
export function pickLikelyEvent(events: QuakeEvent[], lat: number, lng: number, feltAt: number): QuakeEvent | undefined {
  let best: { e: QuakeEvent; score: number } | undefined;
  for (const e of events) {
    const dt = feltAt - e.time;
    if (dt < -AFTER_MS || dt > BEFORE_MS) continue;
    const d = distanceKm(lat, lng, e.lat, e.lng);
    const reach = feltRadiusKm(e.magnitude);
    if (d > reach) continue;
    // Closer in time and relatively closer in space is better.
    const score = Math.abs(dt) / BEFORE_MS + d / reach;
    if (!best || score < best.score) best = { e, score };
  }
  return best?.e;
}

type GeoJsonFeature = {
  id?: string;
  geometry?: { coordinates?: number[] };
  properties?: Record<string, unknown>;
};

export function parseUsgs(json: { features?: GeoJsonFeature[] }): QuakeEvent[] {
  return (json.features ?? []).flatMap((f) => {
    const p = f.properties ?? {};
    const [lng, lat] = f.geometry?.coordinates ?? [];
    if (typeof f.id !== 'string' || typeof p.time !== 'number' || typeof lat !== 'number' || typeof lng !== 'number') return [];
    return [
      {
        source: 'USGS' as const,
        id: f.id,
        time: p.time,
        lat,
        lng,
        magnitude: typeof p.mag === 'number' ? p.mag : 0,
        place: typeof p.place === 'string' ? p.place : '',
        url: typeof p.url === 'string' ? p.url : `https://earthquake.usgs.gov/earthquakes/eventpage/${f.id}`,
      },
    ];
  });
}

export function parseEmsc(json: { features?: GeoJsonFeature[] }): QuakeEvent[] {
  return (json.features ?? []).flatMap((f) => {
    const p = f.properties ?? {};
    const lat = typeof p.lat === 'number' ? p.lat : f.geometry?.coordinates?.[1];
    const lng = typeof p.lon === 'number' ? p.lon : f.geometry?.coordinates?.[0];
    const time = typeof p.time === 'string' ? Date.parse(p.time) : NaN;
    const id = typeof p.unid === 'string' ? p.unid : f.id;
    if (typeof id !== 'string' || Number.isNaN(time) || typeof lat !== 'number' || typeof lng !== 'number') return [];
    const sourceId = typeof p.source_id === 'string' ? p.source_id : undefined;
    return [
      {
        source: 'EMSC' as const,
        id,
        time,
        lat,
        lng,
        magnitude: typeof p.mag === 'number' ? p.mag : 0,
        place: typeof p.flynn_region === 'string' ? titleCase(p.flynn_region) : '',
        url: sourceId
          ? `https://www.emsc-csem.org/Earthquake_information/earthquake_data.php?id=${encodeURIComponent(sourceId)}`
          : 'https://www.emsc-csem.org/',
      },
    ];
  });
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function iso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 19);
}

async function getJson(url: string, timeoutMs: number): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return {}; // 204 = no events
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Asks USGS and EMSC for recent events near the report. Never throws. */
export async function findRecentEvents(lat: number, lng: number, feltAt: number): Promise<QuakeEvent[]> {
  const start = iso(feltAt - BEFORE_MS);
  const end = iso(feltAt + AFTER_MS);
  const usgsUrl =
    `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${start}&endtime=${end}` +
    `&latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&maxradiuskm=3000&minmagnitude=1.5&orderby=time&limit=50`;
  const emscUrl =
    `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&starttime=${start}&endtime=${end}` +
    `&lat=${lat.toFixed(3)}&lon=${lng.toFixed(3)}&maxradius=27&minmag=1.5&limit=50`;
  const [usgs, emsc] = await Promise.allSettled([getJson(usgsUrl, 8000), getJson(emscUrl, 8000)]);
  const events: QuakeEvent[] = [];
  if (usgs.status === 'fulfilled') events.push(...parseUsgs(usgs.value as { features?: GeoJsonFeature[] }));
  if (emsc.status === 'fulfilled') events.push(...parseEmsc(emsc.value as { features?: GeoJsonFeature[] }));
  return events;
}
