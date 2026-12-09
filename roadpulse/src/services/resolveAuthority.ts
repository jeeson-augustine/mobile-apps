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
import { PLATFORMS_BY_COUNTRY } from '../config/platforms';
import type { FinderResult } from './finder';
import type { SiteScanResult } from './siteScan';

/** Everything we know about the spot where the photo was taken. */
export interface LocationFacts {
  lat: number;
  lng: number;
  /** ISO country code in lower case, e.g. "ch". */
  countryCode?: string;
  country?: string;
  /** State / region / province (outside Switzerland). */
  state?: string;
  county?: string;
  /** Two-letter Swiss canton code, e.g. "ZH". */
  canton?: string;
  municipality?: string;
  /** Street name from OpenStreetMap, if any. */
  road?: string;
  /** OpenStreetMap highway class: motorway, trunk, primary, secondary, tertiary, residential, … */
  roadClass?: string;
  /** Road number such as "A1", "M25", "US 101". */
  roadRef?: string;
  /** Swiss national road found within a few metres, e.g. { number: "N1", name: "Genève - St. Margrethen" }. */
  nationalRoad?: { number: string; name?: string };
  /** Municipality contacts from OpenStreetMap / Wikidata (any country). */
  officialWebsite?: string;
  officialEmail?: string;
  officialPhone?: string;
  /** What the on-device scan of the official website found (no API key needed). */
  siteScan?: SiteScanResult;
  /** Result of the online authority search (Claude + web search), when it has run. */
  online?: FinderResult;
  /** Set when the user corrects the automatic guess. */
  ownerOverride?: Exclude<RoadOwner, 'unknown'>;
}

export type RoadOwner = 'national' | 'cantonal' | 'city' | 'municipal' | 'unknown';

export interface ReportChannel {
  kind: ChannelKind;
  label: string;
  /** Email address, or form / platform / website / search URL. */
  target: string;
}

export interface ResolvedAuthority {
  owner: RoadOwner;
  authority: AuthorityContact;
  /** Plain-language reason, shown to the user so they can double-check it. */
  reasoning: string;
  /** True when the contact comes from RoadPulse's checked directory. */
  verified: boolean;
  /** Where the details came from, for the user to check. */
  sources: string[];
  /** Best channel first. */
  channels: ReportChannel[];
}

/** OSM classes that in Switzerland are almost always cantonal ("Kantonsstrasse"/"Staatsstrasse"). */
const CANTONAL_ROAD_CLASSES = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link']);
const NATIONAL_ROAD_CLASSES = new Set(['motorway', 'motorway_link']);

export function googleSearchUrl(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query.replace(/\s+/g, ' ').trim())}`;
}

function hostOf(url: string): string | undefined {
  const m = /^https?:\/\/([^/?#]+)/i.exec(url);
  return m ? m[1].replace(/^www\./i, '') : undefined;
}

function placeName(f: LocationFacts): string {
  return [f.municipality, f.state ?? f.canton, f.country].filter(Boolean).join(', ');
}

/**
 * Collect every way to reach the authority, best first:
 * verified form → verified email → form/email found online → national platform →
 * municipality email/website from Wikidata → web search.
 */
function buildChannels(a: AuthorityContact, f: LocationFacts, opts: { useLocalContacts: boolean; searchQuery: string }): ReportChannel[] {
  const out: ReportChannel[] = [];
  const add = (c: ReportChannel) => {
    if (!out.some((o) => o.kind === c.kind && o.target === c.target)) out.push(c);
  };
  if (a.webFormUrl) add({ kind: 'webform', label: 'Report on the official form', target: fillFormUrl(a.webFormUrl, f.lat, f.lng) });
  if (a.email) add({ kind: 'email', label: `Email ${a.email}`, target: a.email });

  if (f.online && opts.useLocalContacts) {
    if (f.online.reportFormUrl) add({ kind: 'webform', label: 'Report on their online form', target: f.online.reportFormUrl });
    if (f.online.email) add({ kind: 'email', label: `Email ${f.online.email}`, target: f.online.email });
  }

  const platform = f.countryCode ? PLATFORMS_BY_COUNTRY[f.countryCode.toLowerCase()] : undefined;
  if (platform && opts.useLocalContacts) {
    add({ kind: 'platform', label: `Report via ${platform.name}`, target: fillFormUrl(platform.url, f.lat, f.lng) });
  }

  const scan = opts.useLocalContacts ? f.siteScan : undefined;
  if (scan) {
    const host = hostOf(scan.site) ?? 'their website';
    const report = scan.reportLinks[0];
    if (report) add({ kind: 'webform', label: `${report.text || 'Report a problem'} (${host})`, target: report.url });
    const email = scan.emails[0];
    if (email) add({ kind: 'email', label: `Email ${email.email}`, target: email.email });
  }

  if (opts.useLocalContacts) {
    if (f.officialEmail) add({ kind: 'email', label: `Email ${f.officialEmail} (town hall)`, target: f.officialEmail });
    const page = scan?.roadPages[0] ?? scan?.contactPage;
    if (page) add({ kind: 'website', label: `Open “${page.text || 'roads page'}” on ${hostOf(page.url) ?? 'their site'}`, target: page.url });
    else if (f.officialWebsite) add({ kind: 'website', label: `Open ${hostOf(f.officialWebsite) ?? 'the official website'}`, target: f.officialWebsite });
  }

  const host = opts.useLocalContacts && f.officialWebsite ? hostOf(f.officialWebsite) : undefined;
  add({
    kind: 'search',
    label: 'Search online for the contact',
    target: googleSearchUrl(host ? `site:${host} report road damage pothole` : opts.searchQuery),
  });
  return out;
}

function fromOnline(f: LocationFacts, owner: RoadOwner): ResolvedAuthority {
  const r = f.online!;
  const authority: AuthorityContact = {
    id: 'online',
    name: r.authorityName,
    responsibility: r.reasoning,
    email: undefined,
    phone: r.phone ?? undefined,
  };
  return {
    owner,
    authority,
    reasoning: `${r.reasoning} (Found online, ${r.confidence} confidence – please check the sources.)`,
    verified: false,
    sources: r.sources,
    channels: buildChannels(authority, f, { useLocalContacts: true, searchQuery: `${r.authorityName} report pothole` }),
  };
}

const ONLINE_OWNER: Record<FinderResult['roadOwner'], RoadOwner> = {
  national: 'national',
  regional: 'cantonal',
  municipal: 'municipal',
  private: 'unknown',
  unknown: 'unknown',
};

/**
 * Decide which authority looks after the road at this spot.
 *
 * Switzerland (checked directory):
 * 1. National roads (N1, N3, …) belong to the Confederation (ASTRA). Maintenance is done by
 *    a territorial unit; for ZH/SH/SZ that is Gebietseinheit VII.
 * 2. In the cities of Zurich and Winterthur the city maintains every other road, cantonal ones included.
 * 3. Elsewhere, main roads (OSM trunk/primary/secondary) are usually cantonal roads.
 * 4. Everything else is a municipal road.
 *
 * Anywhere else in the world: the online search result when there is one, otherwise the
 * road class decides between national / regional / municipal, with the town hall's
 * website and email from Wikidata, any national reporting platform, and a web search.
 */
export function decideAuthority(facts: LocationFacts): ResolvedAuthority {
  const canton = facts.canton?.toUpperCase();
  const muni = facts.municipality;
  const inSwitzerland = facts.countryCode ? facts.countryCode.toLowerCase() === 'ch' : Boolean(canton);
  const override = facts.ownerOverride;

  if (!inSwitzerland) return decideWorldwide(facts);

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
      verified: true,
      sources: authority.source ? [authority.source] : [],
      channels: buildChannels(authority, facts, {
        useLocalContacts: false,
        searchQuery: `ASTRA Gebietseinheit ${canton ?? ''} Nationalstrasse Schaden melden`,
      }),
    };
  }

  if (city) {
    return {
      owner: 'city',
      authority: city,
      reasoning: `The photo is inside the city of ${muni}, which maintains all non-national roads there.`,
      verified: true,
      sources: city.source ? [city.source] : [],
      channels: buildChannels(city, facts, { useLocalContacts: !city.webFormUrl && !city.email, searchQuery: `Stadt ${muni} Strassenschaden melden` }),
    };
  }

  const looksCantonal = facts.roadClass ? CANTONAL_ROAD_CLASSES.has(facts.roadClass) : false;
  if (canton && (override === 'cantonal' || (!override && looksCantonal))) {
    const known = CANTONS[canton];
    const authority: AuthorityContact = known ?? {
      id: `canton-${canton.toLowerCase()}`,
      name: `Canton ${canton} – Tiefbauamt (civil engineering office)`,
      responsibility: `Cantonal roads in canton ${canton}`,
    };
    return {
      owner: 'cantonal',
      authority,
      reasoning: `${facts.road ?? 'This road'} is a main road outside a big city, so it is most likely a cantonal road of canton ${canton}.`,
      verified: Boolean(known),
      sources: known?.source ? [known.source] : [],
      channels: buildChannels(authority, facts, { useLocalContacts: false, searchQuery: `Kanton ${canton} Tiefbauamt Strassenschaden melden` }),
    };
  }

  if (facts.online && !override) return fromOnline(facts, 'municipal');

  const authority: AuthorityContact = {
    id: `muni-${(muni ?? 'unknown').toLowerCase()}`,
    name: muni ? `Municipality of ${muni} – roads department` : 'Local municipality – roads department',
    responsibility: 'Municipal roads and local streets',
    phone: facts.officialPhone,
  };
  return {
    owner: 'municipal',
    authority,
    reasoning: `${facts.road ?? 'This street'} is a local road, so the municipality${muni ? ` of ${muni}` : ''} is responsible.`,
    verified: false,
    sources: [],
    channels: buildChannels(authority, facts, { useLocalContacts: true, searchQuery: `Gemeinde ${muni ?? ''} ${canton ?? ''} Strassenschaden melden` }),
  };
}

function decideWorldwide(facts: LocationFacts): ResolvedAuthority {
  const override = facts.ownerOverride;
  if (facts.online && !override) return fromOnline(facts, ONLINE_OWNER[facts.online.roadOwner]);

  const cls = facts.roadClass ?? '';
  const owner: RoadOwner =
    override === 'national' || (!override && NATIONAL_ROAD_CLASSES.has(cls))
      ? 'national'
      : override === 'cantonal' || (!override && CANTONAL_ROAD_CLASSES.has(cls))
        ? 'cantonal'
        : facts.municipality || override
          ? 'municipal'
          : 'unknown';

  const place = placeName(facts) || `${facts.lat.toFixed(4)}, ${facts.lng.toFixed(4)}`;
  const road = facts.roadRef ?? facts.road;
  const names: Record<RoadOwner, string> = {
    national: `National road authority${facts.country ? ` – ${facts.country}` : ''}`,
    cantonal: `Regional road authority${facts.state ? ` – ${facts.state}` : facts.county ? ` – ${facts.county}` : ''}`,
    city: `City of ${facts.municipality ?? 'unknown'}`,
    municipal: facts.municipality ? `${facts.municipality} – local council / roads department` : 'Local council – roads department',
    unknown: 'Local road authority',
  };
  const reasons: Record<RoadOwner, string> = {
    national: `${road ?? 'This road'} looks like a motorway, which in most countries a national roads agency maintains.`,
    cantonal: `${road ?? 'This road'} is a main road, which is usually looked after by the ${facts.state ? 'state or region' : 'regional authority'}, not the town.`,
    city: '',
    municipal: `${facts.road ?? 'This street'} is a local street, so the local council${facts.municipality ? ` of ${facts.municipality}` : ''} is usually responsible.`,
    unknown: 'RoadPulse could not tell who maintains this road.',
  };
  const queries: Record<RoadOwner, string> = {
    national: `${facts.country ?? ''} national highways agency report pothole ${road ?? ''}`,
    cantonal: `${facts.state ?? facts.county ?? ''} ${facts.country ?? ''} report pothole state road ${road ?? ''}`,
    city: '',
    municipal: `${place} report pothole road damage`,
    unknown: `${place} report pothole road damage`,
  };
  const authority: AuthorityContact = {
    id: `world-${owner}`,
    name: names[owner],
    responsibility: reasons[owner],
    phone: owner === 'municipal' ? facts.officialPhone : undefined,
  };
  return {
    owner,
    authority,
    reasoning: reasons[owner] + ' Use “Find the authority online” for the exact contact.',
    verified: false,
    sources: [],
    channels: buildChannels(authority, facts, { useLocalContacts: owner === 'municipal' || owner === 'unknown', searchQuery: queries[owner] }),
  };
}
