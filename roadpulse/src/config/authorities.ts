/**
 * Verified contact channels for Swiss road authorities.
 *
 * Each entry was checked against the authority's own website (see `source`) in December 2026.
 * Add new cities or cantons here; the resolver picks them up automatically.
 */

export type ChannelKind = 'webform' | 'email' | 'platform' | 'website' | 'search';

export interface AuthorityContact {
  id: string;
  /** Short name shown in the app. */
  name: string;
  /** What this authority looks after, in one line. */
  responsibility: string;
  email?: string;
  phone?: string;
  /** Online reporting form. `{lat}` and `{lng}` are replaced with the photo position. */
  webFormUrl?: string;
  website?: string;
  /** Where the contact details were verified. */
  source?: string;
}

/** Federal Roads Office (ASTRA/OFROU/USTRA). Owns every national road (motorways, A-roads). */
export const ASTRA: AuthorityContact = {
  id: 'astra',
  name: 'Federal Roads Office (ASTRA)',
  responsibility: 'National roads (motorways and national expressways) across Switzerland',
  website: 'https://www.astra.admin.ch/de/kontaktadressen-der-filialen',
  source: 'https://www.astra.admin.ch/de/gebietseinheiten',
};

/**
 * ASTRA delegates day-to-day maintenance of national roads to 11 territorial units
 * ("Gebietseinheiten"). GE VII is run by the Canton of Zurich's civil engineering office.
 */
export const ASTRA_UNITS: Record<string, AuthorityContact> = {
  GE_VII: {
    id: 'astra-ge7',
    name: 'Gebietseinheit VII – national road maintenance (for ASTRA)',
    responsibility: 'Operation and maintenance of national roads in the cantons of Zurich, Schaffhausen and Schwyz',
    email: 'ge7.tba@bd.zh.ch',
    phone: '+41 43 258 78 00',
    website: 'https://www.zh.ch/de/baudirektion/tiefbauamt/organisation.html',
    source: 'https://www.zh.ch/de/baudirektion/tiefbauamt/organisation.html',
  },
};

/** Canton → ASTRA territorial unit. Only verified units are listed. */
export const CANTON_TO_ASTRA_UNIT: Record<string, keyof typeof ASTRA_UNITS> = {
  ZH: 'GE_VII',
  SH: 'GE_VII',
  SZ: 'GE_VII',
};

/** Cantonal road offices, keyed by canton code. */
export const CANTONS: Record<string, AuthorityContact> = {
  ZH: {
    id: 'zh-tba',
    name: 'Canton of Zurich – Tiefbauamt, Strasseninspektorat',
    responsibility: 'Cantonal roads (Staatsstrassen) in the canton of Zurich, outside the cities of Zurich and Winterthur',
    email: 'tba.strassen@bd.zh.ch',
    phone: '+41 43 259 31 24',
    website: 'https://www.zh.ch/de/mobilitaet/strassennetz/strassenunterhalt/strassenreparaturen.html',
    source: 'https://www.zh.ch/de/mobilitaet/strassennetz/strassenunterhalt/strassenreparaturen.html',
  },
};

/**
 * Cities that run their own reporting channel. Inside the cities of Zurich and Winterthur
 * the city also looks after the cantonal roads, see
 * https://www.zh.ch/de/mobilitaet/strassennetz/staedte-zuerich-und-winterthur.html
 */
export const CITIES: Record<string, AuthorityContact & { maintainsCantonalRoads: boolean }> = {
  'ZH:Zürich': {
    id: 'stadt-zuerich',
    name: 'City of Zurich – «Züri wie neu»',
    responsibility: 'All non-national roads, pavements and squares in the city of Zurich',
    webFormUrl: 'https://www.zueriwieneu.ch/report/new?latitude={lat}&longitude={lng}',
    website: 'https://www.zueriwieneu.ch/',
    source: 'https://www.zueriwieneu.ch/',
    maintainsCantonalRoads: true,
  },
  'ZH:Winterthur': {
    id: 'stadt-winterthur',
    name: 'City of Winterthur – Tiefbauamt',
    responsibility: 'All non-national roads in the city of Winterthur',
    website: 'https://stadt.winterthur.ch/',
    source: 'https://www.zh.ch/de/mobilitaet/strassennetz/staedte-zuerich-und-winterthur.html',
    maintainsCantonalRoads: true,
  },
};

/** Fill `{lat}`/`{lng}` placeholders in a form URL. */
export function fillFormUrl(template: string, lat: number, lng: number): string {
  return template.replace('{lat}', lat.toFixed(6)).replace('{lng}', lng.toFixed(6));
}
