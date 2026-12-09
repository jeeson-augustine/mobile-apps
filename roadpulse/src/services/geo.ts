import type { LocationFacts } from './resolveAuthority';

const GEO_ADMIN_IDENTIFY = 'https://api3.geo.admin.ch/rest/services/api/MapServer/identify';
const NOMINATIM_REVERSE = 'https://nominatim.openstreetmap.org/reverse';
/** Nominatim's usage policy asks for an identifying User-Agent. */
const USER_AGENT = 'RoadPulse/1.0 (mobile app by Jeeson Augustine)';

/** Rough bounding box of Switzerland, used to skip Swiss services abroad. */
export function isRoughlyInSwitzerland(lat: number, lng: number): boolean {
  return lat > 45.8 && lat < 47.85 && lng > 5.9 && lng < 10.55;
}

async function getJson<T>(url: string, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface IdentifyResult<A> {
  results: { layerBodId: string; attributes: A }[];
}

/**
 * Build an identify URL. The tolerance is in screen pixels of a virtual 1000x1000 px map,
 * so a ±0.005° extent gives roughly 0.75 m per pixel.
 */
export function identifyUrl(layer: string, lat: number, lng: number, tolerancePx: number): string {
  const d = 0.005;
  const params = new URLSearchParams({
    geometryType: 'esriGeometryPoint',
    geometry: `${lng},${lat}`,
    sr: '4326',
    layers: `all:${layer}`,
    tolerance: String(tolerancePx),
    imageDisplay: '1000,1000,96',
    mapExtent: `${lng - d},${lat - d},${lng + d},${lat + d}`,
    returnGeometry: 'false',
  });
  return `${GEO_ADMIN_IDENTIFY}?${params.toString()}`;
}

interface MunicipalityAttrs {
  gemname: string;
  kanton: string;
  jahr?: number;
  is_current_jahr?: boolean;
}

/** Official Swiss municipality + canton from swisstopo's boundaries (swissBOUNDARIES3D). */
export function pickCurrentMunicipality(data: IdentifyResult<MunicipalityAttrs>): { municipality: string; canton: string } | null {
  const rows = data.results.map((r) => r.attributes).filter((a) => a && a.gemname);
  if (rows.length === 0) return null;
  const current = rows.find((a) => a.is_current_jahr) ?? [...rows].sort((a, b) => (b.jahr ?? 0) - (a.jahr ?? 0))[0];
  return { municipality: current.gemname, canton: current.kanton };
}

export async function swissMunicipality(lat: number, lng: number) {
  const data = await getJson<IdentifyResult<MunicipalityAttrs>>(
    identifyUrl('ch.swisstopo.swissboundaries3d-gemeinde-flaeche.fill', lat, lng, 0),
  );
  return pickCurrentMunicipality(data);
}

interface NationalRoadAttrs {
  eigentuemer: string | null;
  strassennummer: string | null;
  bezeichnung: string | null;
  type_geom: string;
}

/** First national-road axis in the result, ignoring kilometre markers and junction stubs. */
export function pickNationalRoad(data: IdentifyResult<NationalRoadAttrs>): { number: string; name?: string } | null {
  const line = data.results
    .map((r) => r.attributes)
    .find((a) => a.type_geom === 'line' && a.eigentuemer === 'CH' && a.strassennummer && /^N\d+[A-Z]?$/.test(a.strassennummer));
  const any = line ?? data.results.map((r) => r.attributes).find((a) => a.type_geom === 'line' && a.eigentuemer === 'CH' && a.strassennummer);
  if (!any || !any.strassennummer) return null;
  return { number: any.strassennummer.split('_')[0], name: any.bezeichnung ?? undefined };
}

/** Is there a national road axis within ~25 m? (GPS error plus half a carriageway.) */
export async function nearbyNationalRoad(lat: number, lng: number) {
  const data = await getJson<IdentifyResult<NationalRoadAttrs>>(identifyUrl('ch.astra.nationalstrassenachsen', lat, lng, 33));
  return pickNationalRoad(data);
}

interface NominatimReverse {
  category?: string;
  type?: string;
  name?: string;
  address?: Record<string, string>;
}

/** Street name, OSM road class and country from OpenStreetMap. */
export async function osmRoad(lat: number, lng: number) {
  const params = new URLSearchParams({ format: 'jsonv2', lat: String(lat), lon: String(lng), zoom: '17', addressdetails: '1' });
  const data = await getJson<NominatimReverse>(`${NOMINATIM_REVERSE}?${params.toString()}`);
  const a = data.address ?? {};
  return {
    road: a.road ?? data.name,
    roadClass: data.category === 'highway' ? data.type : undefined,
    countryCode: a.country_code,
    municipality: a.city ?? a.town ?? a.village ?? a.municipality,
  };
}

/**
 * Gather location facts from all sources in parallel. Each source can fail on its own
 * (offline, rate limit) and the app still gives a best-effort answer.
 */
export async function gatherLocationFacts(lat: number, lng: number): Promise<LocationFacts & { warnings: string[] }> {
  const warnings: string[] = [];
  const swiss = isRoughlyInSwitzerland(lat, lng);
  const [muni, national, osm] = await Promise.allSettled([
    swiss ? swissMunicipality(lat, lng) : Promise.resolve(null),
    swiss ? nearbyNationalRoad(lat, lng) : Promise.resolve(null),
    osmRoad(lat, lng),
  ]);
  if (muni.status === 'rejected') warnings.push('Could not reach swisstopo for the municipality.');
  if (national.status === 'rejected') warnings.push('Could not check the national road network.');
  if (osm.status === 'rejected') warnings.push('Could not reach OpenStreetMap for the street name.');

  const m = muni.status === 'fulfilled' ? muni.value : null;
  const n = national.status === 'fulfilled' ? national.value : null;
  const o = osm.status === 'fulfilled' ? osm.value : null;

  return {
    lat,
    lng,
    countryCode: o?.countryCode ?? (m ? 'ch' : undefined),
    canton: m?.canton,
    municipality: m?.municipality ?? o?.municipality,
    road: o?.road,
    roadClass: o?.roadClass,
    nationalRoad: n ?? undefined,
    warnings,
  };
}
