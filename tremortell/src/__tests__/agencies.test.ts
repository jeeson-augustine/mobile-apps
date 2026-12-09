import { agenciesFor, hasNationalAgency, nationalAgencySearchUrl } from '../config/agencies';

const ids = (cc?: string, extra = {}) => agenciesFor({ countryCode: cc, ...extra }).map((a) => a.agency.id);

describe('agency routing', () => {
  it('sends Swiss reports to SED first, then EMSC and USGS', () => {
    expect(ids('CH')).toEqual(['sed', 'emsc', 'usgs']);
    expect(ids('li')).toEqual(['sed', 'emsc', 'usgs']);
  });

  it('opens the SED form in the phone language, English otherwise', () => {
    const de = agenciesFor({ countryCode: 'CH', language: 'de' })[0].url;
    expect(de).toBe('https://www.seismo.ethz.ch/de/earthquakes/did-you-feel-an-earthquake/');
    expect(agenciesFor({ countryCode: 'CH', language: 'ja' })[0].url).toContain('/en/');
  });

  it('uses USGS DYFI as the national channel in the US, with the matched event', () => {
    const list = agenciesFor({ countryCode: 'US', usgsEventId: 'ci12345' });
    expect(list.map((a) => a.agency.id)).toEqual(['usgs', 'emsc']);
    expect(list[0].role).toBe('national');
    expect(list[0].url).toBe('https://earthquake.usgs.gov/earthquakes/eventpage/ci12345/tellus');
  });

  it('uses the USGS unknown-event form without a match', () => {
    expect(agenciesFor({ countryCode: 'US' })[0].url).toBe('https://earthquake.usgs.gov/earthquakes/eventpage/tellus');
  });

  it('routes national services', () => {
    expect(ids('IT')[0]).toBe('ingv');
    expect(ids('FR')[0]).toBe('bcsf');
    expect(ids('GB')[0]).toBe('bgs');
    expect(ids('AT')[0]).toBe('geosphere');
    expect(ids('CA')[0]).toBe('nrcan');
    expect(ids('NZ')).toEqual(['geonet', 'usgs', 'emsc']);
  });

  it('falls back to the international services anywhere else', () => {
    expect(ids('NP')).toEqual(['emsc', 'usgs']);
    expect(ids('CL')).toEqual(['usgs', 'emsc']);
    expect(ids(undefined)).toEqual(['emsc', 'usgs']);
    expect(hasNationalAgency('NP')).toBe(false);
    expect(hasNationalAgency('PR')).toBe(true);
  });

  it('builds a lookup search for the national service', () => {
    expect(nationalAgencySearchUrl('Nepal')).toContain('Nepal%20national%20seismological%20service');
  });
});
