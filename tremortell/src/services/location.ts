import * as Location from 'expo-location';
import { getLocales } from 'expo-localization';

export type Place = {
  lat: number;
  lng: number;
  accuracyM?: number;
  /** Human-readable address or town, when the phone could resolve it. */
  label?: string;
  city?: string;
  countryCode?: string;
  country?: string;
};

/** Country of the phone's region setting. Works offline; used until GPS answers. */
export function deviceRegion(): string | undefined {
  try {
    return getLocales()[0]?.regionCode?.toUpperCase() ?? undefined;
  } catch {
    return undefined;
  }
}

export function deviceLanguage(): string {
  try {
    return getLocales()[0]?.languageCode?.toLowerCase() ?? 'en';
  } catch {
    return 'en';
  }
}

export async function ensureLocationPermission(): Promise<boolean> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted) return true;
  const asked = await Location.requestForegroundPermissionsAsync();
  return asked.granted;
}

/**
 * Fast position: the last known fix answers at once (fine for a felt report, which is about the
 * town), then a fresh fix replaces it when it arrives.
 */
export async function quickPosition(onUpdate: (p: Place) => void): Promise<Place | null> {
  if (!(await ensureLocationPermission())) return null;
  let first: Place | null = null;
  const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 }).catch(() => null);
  if (last) {
    first = { lat: last.coords.latitude, lng: last.coords.longitude, accuracyM: last.coords.accuracy ?? undefined };
    onUpdate(first);
  }
  try {
    const fresh = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 15000);
    const p = { lat: fresh.coords.latitude, lng: fresh.coords.longitude, accuracyM: fresh.coords.accuracy ?? undefined };
    onUpdate(p);
    return p;
  } catch {
    return first;
  }
}

/** Town and country from the phone's own geocoder (no API key), with OpenStreetMap as backup. */
export async function describePlace(p: Place): Promise<Place> {
  try {
    const [a] = await withTimeout(Location.reverseGeocodeAsync({ latitude: p.lat, longitude: p.lng }), 8000);
    if (a?.isoCountryCode) {
      const city = a.city ?? a.subregion ?? a.region ?? undefined;
      const street = [a.street, a.streetNumber].filter(Boolean).join(' ');
      const label = [street, [a.postalCode, city].filter(Boolean).join(' '), a.country].filter(Boolean).join(', ');
      return { ...p, label, city, countryCode: a.isoCountryCode.toUpperCase(), country: a.country ?? undefined };
    }
  } catch {
    // fall through to OpenStreetMap
  }
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&lat=${p.lat}&lon=${p.lng}`;
    const res = await withTimeout(fetch(url, { headers: { 'User-Agent': 'TremorTell/1.0 (felt earthquake reports)' } }), 8000);
    return { ...p, ...parseNominatim(await res.json()) };
  } catch {
    return p;
  }
}

export function parseNominatim(j: {
  display_name?: string;
  address?: Record<string, string | undefined>;
}): Pick<Place, 'label' | 'city' | 'countryCode' | 'country'> {
  const a = j.address ?? {};
  const city = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county;
  return {
    label: j.display_name,
    city,
    countryCode: a.country_code?.toUpperCase(),
    country: a.country,
  };
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}
