/**
 * Country-wide reporting platforms that forward reports to whichever council is responsible.
 * Checked in December 2026 against https://fixmystreet.org/sites and the platforms' own sites.
 * `{lat}`/`{lng}` in a URL are replaced with the photo position.
 */
export interface ReportingPlatform {
  name: string;
  url: string;
  /** What the platform does with a report. */
  note: string;
  source: string;
}

export const PLATFORMS_BY_COUNTRY: Record<string, ReportingPlatform> = {
  gb: {
    name: 'FixMyStreet',
    url: 'https://www.fixmystreet.com/around?latitude={lat}&longitude={lng}',
    note: 'Covers the whole UK and sends your report to the council responsible.',
    source: 'https://www.fixmystreet.com/',
  },
  se: {
    name: 'FixaMinGata',
    url: 'https://www.fixamingata.se/around?latitude={lat}&longitude={lng}',
    note: 'Sweden-wide FixMyStreet site that forwards reports to the municipality.',
    source: 'https://fixmystreet.org/sites',
  },
  hr: {
    name: 'Popravi.to',
    url: 'https://popravi.to/around?latitude={lat}&longitude={lng}',
    note: 'Croatia-wide FixMyStreet site that forwards reports to the responsible body.',
    source: 'https://fixmystreet.org/sites',
  },
  au: {
    name: 'Snap Send Solve',
    url: 'https://snapsendsolve.com',
    note: 'Covers all of Australia and sends your report to the responsible authority (via its app).',
    source: 'https://snapsendsolve.com',
  },
  nz: {
    name: 'Snap Send Solve',
    url: 'https://snapsendsolve.com',
    note: 'Covers all of Aotearoa New Zealand and sends your report to the responsible authority (via its app).',
    source: 'https://snapsendsolve.com',
  },
};
