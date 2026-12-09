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
  extratags?: Record<string, string>;
}

function nominatimUrl(lat: number, lng: number, zoom: number): string {
  const params = new URLSearchParams({
    format: 'jsonv2',
    lat: String(lat),
    lon: String(lng),
    zoom: String(zoom),
    addressdetails: '1',
    extratags: '1',
    'accept-language': 'en',
  });
  return `${NOMINATIM_REVERSE}?${params.toString()}`;
}

/** Street, road class/number and the admin hierarchy from OpenStreetMap. Works worldwide. */
export function parseOsmRoad(data: NominatimReverse) {
  const a = data.address ?? {};
  const isRoad = data.category === 'highway';
  return {
    road: a.road ?? (isRoad ? data.name : undefined),
    roadClass: isRoad ? data.type : undefined,
    roadRef: isRoad ? data.extratags?.ref : undefined,
    countryCode: a.country_code,
    country: a.country,
    state: a.state ?? a.region ?? a.province,
    county: a.county ?? a.state_district ?? a.district,
    municipality: a.city ?? a.town ?? a.village ?? a.municipality ?? a.hamlet,
  };
}

export async function osmRoad(lat: number, lng: number) {
  return parseOsmRoad(await getJson<NominatimReverse>(nominatimUrl(lat, lng, 17)));
}

/** The municipality's own OSM object carries a Wikidata id and sometimes a website/email. */
export async function osmMunicipality(lat: number, lng: number) {
  const data = await getJson<NominatimReverse>(nominatimUrl(lat, lng, 10));
  const t = data.extratags ?? {};
  return {
    wikidata: t.wikidata,
    website: t.website ?? t['contact:website'],
    email: t.email ?? t['contact:email'],
  };
}

interface WikidataEntity {
  entities: Record<string, { claims?: Record<string, { mainsnak?: { datavalue?: { value?: unknown } } }[]> }>;
}

/** Official website (P856), email (P968) and phone (P1329) of a place from Wikidata. */
export function parseWikidataContacts(data: WikidataEntity, qid: string) {
  const claims = data.entities[qid]?.claims ?? {};
  const first = (prop: string) => {
    const v = claims[prop]?.[0]?.mainsnak?.datavalue?.value;
    return typeof v === 'string' ? v : undefined;
  };
  const email = first('P968')?.replace(/^mailto:/i, '');
  return { website: first('P856'), email, phone: first('P1329') };
}

export async function wikidataContacts(qid: string) {
  if (!/^Q\d+$/.test(qid)) return {};
  const data = await getJson<WikidataEntity>(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`);
  return parseWikidataContacts(data, qid);
}

/** Municipality website/email from OSM, filled in from Wikidata. */
export async function municipalityContacts(lat: number, lng: number) {
  const osm = await osmMunicipality(lat, lng);
  let wd: { website?: string; email?: string; phone?: string } = {};
  if (osm.wikidata) wd = await wikidataContacts(osm.wikidata).catch(() => ({}));
  return {
    website: osm.website ?? wd.website,
    email: osm.email ?? wd.email,
    phone: wd.phone,
  };
}

/**
 * Gather location facts from all sources in parallel. Each source can fail on its own
 * (offline, rate limit) and the app still gives a best-effort answer.
 */
export async function gatherLocationFacts(lat: number, lng: number): Promise<LocationFacts & { warnings: string[] }> {
  const warnings: string[] = [];
  const swiss = isRoughlyInSwitzerland(lat, lng);
  const [muni, national, osm, contacts] = await Promise.allSettled([
    swiss ? swissMunicipality(lat, lng) : Promise.resolve(null),
    swiss ? nearbyNationalRoad(lat, lng) : Promise.resolve(null),
    osmRoad(lat, lng),
    municipalityContacts(lat, lng),
  ]);
  if (muni.status === 'rejected') warnings.push('Could not reach swisstopo for the municipality.');
  if (national.status === 'rejected') warnings.push('Could not check the national road network.');
  if (osm.status === 'rejected') warnings.push('Could not reach OpenStreetMap for the street name.');

  const m = muni.status === 'fulfilled' ? muni.value : null;
  const n = national.status === 'fulfilled' ? national.value : null;
  const o = osm.status === 'fulfilled' ? osm.value : null;
  const c = contacts.status === 'fulfilled' ? contacts.value : null;

  return {
    lat,
    lng,
    countryCode: o?.countryCode ?? (m ? 'ch' : undefined),
    country: o?.country,
    state: o?.state,
    county: o?.county,
    canton: m?.canton,
    municipality: m?.municipality ?? o?.municipality,
    road: o?.road,
    roadClass: o?.roadClass,
    roadRef: o?.roadRef,
    nationalRoad: n ?? undefined,
    officialWebsite: c?.website,
    officialEmail: c?.email,
    officialPhone: c?.phone,
    warnings,
  };
}
