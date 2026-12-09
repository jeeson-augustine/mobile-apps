import { parseOsmRoad, parseWikidataContacts } from '../services/geo';
import { sanitiseFinderResult } from '../services/finder';

describe('OpenStreetMap parsing', () => {
  it('reads road, class, ref and admin areas', () => {
    const r = parseOsmRoad({
      category: 'highway',
      type: 'primary',
      name: 'Main Street',
      extratags: { ref: 'A40' },
      address: { road: 'Main Street', town: 'Abergavenny', county: 'Monmouthshire', state: 'Wales', country: 'United Kingdom', country_code: 'gb' },
    });
    expect(r).toEqual({ road: 'Main Street', roadClass: 'primary', roadRef: 'A40', countryCode: 'gb', country: 'United Kingdom', state: 'Wales', county: 'Monmouthshire', municipality: 'Abergavenny' });
  });

  it('ignores road class when the hit is not a road', () => {
    expect(parseOsmRoad({ category: 'building', type: 'yes', address: { city: 'Paris', country_code: 'fr' } }).roadClass).toBeUndefined();
  });
});

describe('Wikidata parsing', () => {
  it('reads website, email and phone', () => {
    const r = parseWikidataContacts(
      {
        entities: {
          Q1726: {
            claims: {
              P856: [{ mainsnak: { datavalue: { value: 'https://stadt.muenchen.de/' } } }],
              P968: [{ mainsnak: { datavalue: { value: 'mailto:info@example.org' } } }],
            },
          },
        },
      },
      'Q1726',
    );
    expect(r).toEqual({ website: 'https://stadt.muenchen.de/', email: 'info@example.org', phone: undefined });
  });
});

describe('finder answer sanitising', () => {
  it('drops non-https links and malformed emails', () => {
    const r = sanitiseFinderResult({
      authorityName: 'X',
      roadOwner: 'municipal',
      reasoning: '',
      reportFormUrl: 'javascript:alert(1)',
      email: 'not an email',
      phone: null,
      appName: null,
      language: 'en',
      confidence: 'low',
      sources: ['https://ok.example', 'http://insecure.example'],
    });
    expect(r.reportFormUrl).toBeNull();
    expect(r.email).toBeNull();
    expect(r.sources).toEqual(['https://ok.example']);
  });
});
