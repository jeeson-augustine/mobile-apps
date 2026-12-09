import {
  ASTRA,
  ASTRA_UNITS,
  AuthorityContact,
  CANTONS,
  CANTON_TO_ASTRA_UNIT,
  CITIES,
  ChannelKind,
  fillFormUrl,
} from '../config/authorities';

/** Everything we know about the spot where the photo was taken. */
export interface LocationFacts {
  lat: number;
  lng: number;
  /** ISO country code in lower case, e.g. "ch". */
  countryCode?: string;
  /** Two-letter Swiss canton code, e.g. "ZH". */
  canton?: string;
  municipality?: string;
  /** Street name from OpenStreetMap, if any. */
  road?: string;
  /** OpenStreetMap highway class: motorway, trunk, primary, secondary, tertiary, residential, … */
  roadClass?: string;
  /** National road found within a few metres, e.g. { number: "N1", name: "Genève - St. Margrethen" }. */
  nationalRoad?: { number: string; name?: string };
  /** Set when the user corrects the automatic guess. */
  ownerOverride?: Exclude<RoadOwner, 'unknown'>;
}

export type RoadOwner = 'national' | 'cantonal' | 'city' | 'municipal' | 'unknown';

export interface ReportChannel {
  kind: ChannelKind;
  label: string;
  /** mailto address, form URL or search URL. */
  target: string;
}

export interface ResolvedAuthority {
  owner: RoadOwner;
  authority: AuthorityContact;
  /** Plain-language reason, shown to the user so they can double-check it. */
  reasoning: string;
  /** Best channel first. */
  channels: ReportChannel[];
}

/** OSM classes that in Switzerland are almost always cantonal ("Kantonsstrasse"/"Staatsstrasse"). */
const CANTONAL_ROAD_CLASSES = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link']);

export function googleSearchUrl(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

function channelsFor(a: AuthorityContact, facts: LocationFacts, searchQuery: string): ReportChannel[] {
  const channels: ReportChannel[] = [];
  if (a.webFormUrl) {
    channels.push({ kind: 'webform', label: 'Open the official report form', target: fillFormUrl(a.webFormUrl, facts.lat, facts.lng) });
  }
  if (a.email) {
    channels.push({ kind: 'email', label: `Email ${a.email}`, target: a.email });
  }
  // Always offer an online search so the user can verify or find a better channel.
  channels.push({ kind: 'search', label: 'Search online for the contact', target: googleSearchUrl(searchQuery) });
  return channels;
}

/**
 * Decide which authority looks after the road at this spot.
 *
 * Swiss rules used here:
 * 1. National roads (N1, N3, …) belong to the Confederation (ASTRA). Maintenance is done by
 *    a territorial unit; for ZH/SH/SZ that is Gebietseinheit VII.
 * 2. In the cities of Zurich and Winterthur the city maintains every other road, cantonal ones included.
 * 3. Elsewhere, main roads (OSM trunk/primary/secondary) are usually cantonal roads.
 * 4. Everything else is a municipal road.
 */
export function decideAuthority(facts: LocationFacts): ResolvedAuthority {
  const canton = facts.canton?.toUpperCase();
  const muni = facts.municipality;
  const inSwitzerland = facts.countryCode ? facts.countryCode.toLowerCase() === 'ch' : Boolean(canton);

  if (!inSwitzerland) {
    const place = muni ?? 'local';
    const authority: AuthorityContact = {
      id: 'unknown-abroad',
      name: `${place} road authority`,
      responsibility: 'Roads outside Switzerland are not in RoadPulse’s directory yet',
    };
    return {
      owner: 'unknown',
      authority,
      reasoning: 'This spot is outside Switzerland, so RoadPulse searches online for the local road authority.',
      channels: channelsFor(authority, facts, `${place} report pothole road damage`),
    };
  }

  const override = facts.ownerOverride;
  const city = canton && muni ? CITIES[`${canton}:${muni}`] : undefined;

  if (override === 'national' || (!override && facts.nationalRoad)) {
    const unitKey = canton ? CANTON_TO_ASTRA_UNIT[canton] : undefined;
    const authority = unitKey ? ASTRA_UNITS[unitKey] : ASTRA;
    return {
      owner: 'national',
      authority,
      reasoning:
        (facts.nationalRoad
          ? `The photo is on national road ${facts.nationalRoad.number}` +
            (facts.nationalRoad.name ? ` (${facts.nationalRoad.name})` : '')
          : 'You marked this as a national road') +
        ', which belongs to the Federal Roads Office (ASTRA)' +
        (unitKey ? ` and is maintained by ${authority.name.split(' – ')[0]}.` : '.'),
      channels: channelsFor(authority, facts, `ASTRA Gebietseinheit ${canton ?? ''} Nationalstrasse Schaden melden`),
    };
  }

  if (city) {
    return {
      owner: 'city',
      authority: city,
      reasoning: `The photo is inside the city of ${muni}, which maintains all non-national roads there.`,
      channels: channelsFor(city, facts, `Stadt ${muni} Strassenschaden melden`),
    };
  }

  const looksCantonal = facts.roadClass ? CANTONAL_ROAD_CLASSES.has(facts.roadClass) : false;
  if (canton && (override === 'cantonal' || (!override && looksCantonal))) {
    const authority: AuthorityContact = CANTONS[canton] ?? {
      id: `canton-${canton.toLowerCase()}`,
      name: `Canton ${canton} – Tiefbauamt (civil engineering office)`,
      responsibility: `Cantonal roads in canton ${canton}`,
    };
    return {
      owner: 'cantonal',
      authority,
      reasoning: `${facts.road ?? 'This road'} is a main road outside a big city, so it is most likely a cantonal road of canton ${canton}.`,
      channels: channelsFor(authority, facts, `Kanton ${canton} Tiefbauamt Strassenschaden melden`),
    };
  }

  const authority: AuthorityContact = {
    id: `muni-${(muni ?? 'unknown').toLowerCase()}`,
    name: muni ? `Municipality of ${muni} – roads department` : 'Local municipality – roads department',
    responsibility: 'Municipal roads and local streets',
  };
  return {
    owner: 'municipal',
    authority,
    reasoning: `${facts.road ?? 'This street'} is a local road, so the municipality${muni ? ` of ${muni}` : ''} is responsible.`,
    channels: channelsFor(authority, facts, `Gemeinde ${muni ?? ''} ${canton ?? ''} Strassenschaden melden`.replace(/\s+/g, ' ').trim()),
  };
}
