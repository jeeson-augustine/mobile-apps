import type { LocationFacts } from './resolveAuthority';

/**
 * Client for the optional RoadPulse authority finder (see ../../finder). It asks Claude to
 * search the web for the body that maintains the road and its official reporting channel,
 * which makes RoadPulse work in any town in the world.
 *
 * Configure with EXPO_PUBLIC_FINDER_URL (and EXPO_PUBLIC_FINDER_TOKEN if the server uses APP_TOKEN).
 */
export interface FinderResult {
  authorityName: string;
  roadOwner: 'national' | 'regional' | 'municipal' | 'private' | 'unknown';
  reasoning: string;
  reportFormUrl: string | null;
  email: string | null;
  phone: string | null;
  appName: string | null;
  language: string;
  confidence: 'high' | 'medium' | 'low';
  sources: string[];
}

export const FINDER_URL = process.env.EXPO_PUBLIC_FINDER_URL;
const FINDER_TOKEN = process.env.EXPO_PUBLIC_FINDER_TOKEN;

export function finderAvailable(): boolean {
  return Boolean(FINDER_URL);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Keep only well-formed https links and emails from the server answer. */
export function sanitiseFinderResult(r: FinderResult): FinderResult {
  const https = (u: string | null) => (u && /^https:\/\/[^\s]+$/i.test(u) ? u : null);
  return {
    ...r,
    reportFormUrl: https(r.reportFormUrl),
    email: r.email && EMAIL_RE.test(r.email.trim()) ? r.email.trim() : null,
    sources: (r.sources ?? []).filter((s) => /^https:\/\//i.test(s)).slice(0, 5),
  };
}

export async function findAuthorityOnline(facts: LocationFacts): Promise<FinderResult> {
  if (!FINDER_URL) throw new Error('Online authority search is not configured.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  try {
    const res = await fetch(`${FINDER_URL.replace(/\/$/, '')}/find-authority`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(FINDER_TOKEN ? { 'x-roadpulse-token': FINDER_TOKEN } : {}) },
      body: JSON.stringify({
        lat: facts.lat,
        lng: facts.lng,
        countryCode: facts.countryCode,
        country: facts.country,
        state: facts.state ?? facts.canton,
        county: facts.county,
        municipality: facts.municipality,
        road: facts.road,
        roadClass: facts.roadClass,
        roadRef: facts.roadRef ?? facts.nationalRoad?.number,
        officialWebsite: facts.officialWebsite,
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Search failed (${res.status}).`);
    return sanitiseFinderResult((await res.json()) as FinderResult);
  } finally {
    clearTimeout(timer);
  }
}
