/**
 * Official felt-earthquake report channels. None of these agencies offers a public API for
 * submitting felt reports, so the app opens their own form (or app) and puts the report text on
 * the clipboard. Links were checked in December 2026; "source" is where each one was confirmed.
 *
 * Add a national agency: append an entry with its ISO 3166-1 alpha-2 country codes.
 */
export type AgencyContext = {
  /** ISO country code of the report position, upper case (e.g. "CH"). */
  countryCode?: string;
  /** Two-letter UI language of the phone, lower case (e.g. "de"). */
  language?: string;
  /** USGS event id when the app matched the report to a listed USGS event. */
  usgsEventId?: string;
};

export type Agency = {
  id: string;
  name: string;
  operator: string;
  /** ISO codes the agency is responsible for. "global" agencies take reports from anywhere. */
  countries: string[] | 'global';
  url: (ctx: AgencyContext) => string;
  /** One sentence shown under the button. */
  how: string;
  source: string;
};

const SED_LANGS = ['de', 'fr', 'it', 'en'];

export const AGENCIES: Agency[] = [
  {
    id: 'sed',
    name: 'Swiss Seismological Service (SED)',
    operator: 'ETH Zurich',
    countries: ['CH', 'LI'],
    url: ({ language }) =>
      `https://www.seismo.ethz.ch/${SED_LANGS.includes(language ?? '') ? language : 'en'}/earthquakes/did-you-feel-an-earthquake/`,
    how: 'Official Swiss felt-report form ("Did you feel an earthquake?"). Enter the date, time and address from your report.',
    source: 'https://www.seismo.ethz.ch/en/earthquakes/did-you-feel-an-earthquake/',
  },
  {
    id: 'usgs',
    name: 'USGS "Did You Feel It?"',
    operator: 'U.S. Geological Survey',
    countries: 'global',
    url: ({ usgsEventId }) =>
      usgsEventId
        ? `https://earthquake.usgs.gov/earthquakes/eventpage/${encodeURIComponent(usgsEventId)}/tellus`
        : 'https://earthquake.usgs.gov/earthquakes/eventpage/tellus',
    how: 'Takes reports from anywhere in the world, also for earthquakes that are not listed yet.',
    source: 'https://earthquake.usgs.gov/data/dyfi/',
  },
  {
    id: 'emsc',
    name: 'EMSC LastQuake',
    operator: 'Euro-Mediterranean Seismological Centre',
    countries: 'global',
    url: () => 'https://m.emsc.eu/',
    how: 'Tap "I felt an earthquake". EMSC detects felt quakes from reports within minutes, worldwide.',
    source: 'https://emsc-csem.org/faq/',
  },
  {
    id: 'ingv',
    name: 'INGV "Hai sentito il terremoto?"',
    operator: 'Istituto Nazionale di Geofisica e Vulcanologia',
    countries: ['IT', 'SM', 'VA'],
    url: () => 'https://www.haisentitoilterremoto.it/',
    how: 'Official Italian felt-report questionnaire.',
    source: 'https://www.haisentitoilterremoto.it/',
  },
  {
    id: 'bcsf',
    name: 'BCSF-Rénass felt report',
    operator: 'Bureau Central Sismologique Français',
    countries: ['FR', 'MC'],
    url: ({ language }) => (language === 'fr' ? 'https://www.franceseisme.fr/' : 'https://www.franceseisme.fr/english.php'),
    how: 'Official French testimony form. Pick the event or "Testify on another event".',
    source: 'https://www-dase.cea.fr/temoignage.php?lang=en',
  },
  {
    id: 'bgs',
    name: 'BGS earthquake questionnaire',
    operator: 'British Geological Survey',
    countries: ['GB', 'IM', 'JE', 'GG'],
    url: () => 'https://earthquakes.bgs.ac.uk/questionnaire/EqQuestIntro.html',
    how: 'Official UK questionnaire: "I felt an earthquake at…", date and time.',
    source: 'https://earthquakes.bgs.ac.uk/questionnaire/EqQuestIntro.html',
  },
  {
    id: 'geosphere',
    name: 'GeoSphere Austria',
    operator: 'GeoSphere Austria (formerly ZAMG)',
    countries: ['AT'],
    url: () => 'https://geosphere.at/en/data/citizen-science/reporting-earthquakes',
    how: 'Official Austrian felt-report page (web form or the QuakeWatch Austria app).',
    source: 'https://geosphere.at/en/topics/disaster-protection/earthquakes',
  },
  {
    id: 'nrcan',
    name: 'Earthquakes Canada "Did you feel it?"',
    operator: 'Natural Resources Canada',
    countries: ['CA'],
    url: () => 'https://earthquakescanada.nrcan.gc.ca/dyfi-lavr/form-en.php',
    how: 'Official Canadian felt-report form, also for earthquakes not listed yet.',
    source: 'https://earthquakescanada.nrcan.gc.ca/dyfi-lavr/index-en.php',
  },
  {
    id: 'geonet',
    name: 'GeoNet felt report',
    operator: 'GNS Science / Earth Sciences New Zealand',
    countries: ['NZ'],
    url: () => 'https://felt.geonet.org.nz/',
    how: 'Official New Zealand "Felt RAPID" report.',
    source: 'https://www.geonet.org.nz/data/types/felt',
  },
];

/** USGS "Did You Feel It?" is the national channel in the US and its territories. */
const USGS_HOME = ['US', 'PR', 'GU', 'VI', 'AS', 'MP', 'UM'];

export type RankedAgency = { agency: Agency; role: 'national' | 'international'; url: string };

/**
 * Orders the channels for a report: the country's own agency first, then the international
 * services that accept felt reports from anywhere (EMSC first in Europe, Africa and Asia,
 * USGS first in the Americas and the Pacific, where USGS is the regional reference).
 */
export function agenciesFor(ctx: AgencyContext): RankedAgency[] {
  const cc = ctx.countryCode?.toUpperCase();
  const national = AGENCIES.filter((a) => a.countries !== 'global' && cc && a.countries.includes(cc));
  const usgs = AGENCIES.find((a) => a.id === 'usgs')!;
  const emsc = AGENCIES.find((a) => a.id === 'emsc')!;
  const usgsFirst = !!cc && (USGS_HOME.includes(cc) || AMERICAS_PACIFIC.includes(cc));
  const result: RankedAgency[] = national.map((agency) => ({ agency, role: 'national', url: agency.url(ctx) }));
  if (cc && USGS_HOME.includes(cc)) {
    result.unshift({ agency: usgs, role: 'national', url: usgs.url(ctx) });
    result.push({ agency: emsc, role: 'international', url: emsc.url(ctx) });
  } else {
    const intl = usgsFirst ? [usgs, emsc] : [emsc, usgs];
    for (const agency of intl) result.push({ agency, role: 'international', url: agency.url(ctx) });
  }
  return result;
}

export function hasNationalAgency(countryCode?: string): boolean {
  const cc = countryCode?.toUpperCase();
  if (!cc) return false;
  return USGS_HOME.includes(cc) || AGENCIES.some((a) => a.countries !== 'global' && a.countries.includes(cc));
}

/**
 * Where no national channel is listed, the app looks it up online: a web search for the
 * country's seismological service and its felt-report page. EMSC and USGS still cover the report.
 */
export function nationalAgencySearchUrl(countryName: string): string {
  const q = `${countryName} national seismological service report felt earthquake`;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

const AMERICAS_PACIFIC = [
  'MX', 'GT', 'BZ', 'SV', 'HN', 'NI', 'CR', 'PA', 'CU', 'DO', 'HT', 'JM', 'BS', 'TT', 'BB',
  'CO', 'VE', 'EC', 'PE', 'BO', 'CL', 'AR', 'UY', 'PY', 'BR', 'GY', 'SR',
  'JP', 'PH', 'TW', 'KR', 'ID', 'PG', 'FJ', 'VU', 'SB', 'TO', 'WS', 'AU', 'NZ',
];
