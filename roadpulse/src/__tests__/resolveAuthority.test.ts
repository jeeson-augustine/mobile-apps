import { decideAuthority } from '../services/resolveAuthority';

const zurichHb = { lat: 47.3769, lng: 8.5417, countryCode: 'ch', canton: 'ZH', municipality: 'Zürich', road: 'Bahnhofstrasse', roadClass: 'pedestrian' };

describe('decideAuthority', () => {
  it('sends city of Zurich roads to Züri wie neu with the position filled in', () => {
    const r = decideAuthority(zurichHb);
    expect(r.owner).toBe('city');
    expect(r.channels[0].kind).toBe('webform');
    expect(r.channels[0].target).toBe('https://www.zueriwieneu.ch/report/new?latitude=47.376900&longitude=8.541700');
  });

  it('keeps cantonal main roads inside the city with the city', () => {
    expect(decideAuthority({ ...zurichHb, roadClass: 'primary' }).owner).toBe('city');
  });

  it('sends national roads in Zurich to ASTRA unit GE VII', () => {
    const r = decideAuthority({ ...zurichHb, municipality: 'Wallisellen', nationalRoad: { number: 'N1', name: 'Genève - St. Margrethen' } });
    expect(r.owner).toBe('national');
    expect(r.authority.email).toBe('ge7.tba@bd.zh.ch');
    expect(r.reasoning).toContain('N1');
  });

  it('national road wins even inside the city', () => {
    expect(decideAuthority({ ...zurichHb, nationalRoad: { number: 'N1' } }).owner).toBe('national');
  });

  it('falls back to ASTRA for national roads in cantons without a verified unit', () => {
    const r = decideAuthority({ lat: 46.95, lng: 7.44, countryCode: 'ch', canton: 'BE', municipality: 'Bern', nationalRoad: { number: 'N6' } });
    expect(r.authority.id).toBe('astra');
    expect(r.channels.map((c) => c.kind)).toEqual(['search']);
  });

  it('sends main roads elsewhere in canton Zurich to the cantonal Strasseninspektorat', () => {
    const r = decideAuthority({ lat: 47.36, lng: 8.72, countryCode: 'ch', canton: 'ZH', municipality: 'Uster', road: 'Zürichstrasse', roadClass: 'secondary' });
    expect(r.owner).toBe('cantonal');
    expect(r.authority.email).toBe('tba.strassen@bd.zh.ch');
  });

  it('sends local streets to the municipality with a search channel', () => {
    const r = decideAuthority({ lat: 47.36, lng: 8.72, countryCode: 'ch', canton: 'ZH', municipality: 'Uster', road: 'Florastrasse', roadClass: 'residential' });
    expect(r.owner).toBe('municipal');
    expect(r.authority.name).toContain('Uster');
    expect(r.channels[0].target).toContain('Gemeinde%20Uster%20ZH');
  });

  it('respects a user override', () => {
    const r = decideAuthority({ lat: 47.36, lng: 8.72, countryCode: 'ch', canton: 'ZH', municipality: 'Uster', roadClass: 'residential', ownerOverride: 'cantonal' });
    expect(r.owner).toBe('cantonal');
  });

  it('adds the town hall website and email from Wikidata for Swiss municipal roads', () => {
    const r = decideAuthority({ lat: 47.36, lng: 8.72, countryCode: 'ch', canton: 'ZH', municipality: 'Uster', roadClass: 'residential', officialWebsite: 'https://www.uster.ch/', officialEmail: 'stadt@uster.ch' });
    expect(r.channels.map((c) => c.kind)).toEqual(['email', 'website', 'search']);
    expect(r.channels[2].target).toContain(encodeURIComponent('site:uster.ch'));
  });
});

describe('decideAuthority worldwide', () => {
  const munich = { lat: 48.137, lng: 11.575, countryCode: 'de', country: 'Germany', state: 'Bavaria', municipality: 'Munich', road: 'Sendlinger Straße', roadClass: 'residential', officialWebsite: 'https://stadt.muenchen.de/' };

  it('treats a local street abroad as the local council and offers its website', () => {
    const r = decideAuthority(munich);
    expect(r.owner).toBe('municipal');
    expect(r.authority.name).toContain('Munich');
    expect(r.channels.some((c) => c.kind === 'website' && c.target === 'https://stadt.muenchen.de/')).toBe(true);
  });

  it('treats a motorway abroad as national', () => {
    const r = decideAuthority({ ...munich, road: 'A 9', roadRef: 'A 9', roadClass: 'motorway' });
    expect(r.owner).toBe('national');
    expect(r.channels.some((c) => c.kind === 'website')).toBe(false);
  });

  it('offers FixMyStreet in the UK at the photo position', () => {
    const r = decideAuthority({ lat: 51.5072, lng: -0.1276, countryCode: 'gb', country: 'United Kingdom', municipality: 'London', roadClass: 'residential' });
    const p = r.channels.find((c) => c.kind === 'platform')!;
    expect(p.label).toContain('FixMyStreet');
    expect(p.target).toBe('https://www.fixmystreet.com/around?latitude=51.507200&longitude=-0.127600');
  });

  it('puts what the online search found first', () => {
    const r = decideAuthority({
      ...munich,
      online: {
        authorityName: 'Baureferat München',
        roadOwner: 'municipal',
        reasoning: 'Munich city roads are maintained by the Baureferat.',
        reportFormUrl: 'https://example.org/form',
        email: 'roads@example.org',
        phone: null,
        appName: null,
        language: 'de',
        confidence: 'high',
        sources: ['https://example.org/source'],
      },
    });
    expect(r.authority.name).toBe('Baureferat München');
    expect(r.verified).toBe(false);
    expect(r.channels[0]).toEqual({ kind: 'webform', label: 'Report on their online form', target: 'https://example.org/form' });
    expect(r.channels[1].target).toBe('roads@example.org');
    expect(r.sources).toEqual(['https://example.org/source']);
  });

  it('uses what the website scan found, without any API key', () => {
    const r = decideAuthority({
      lat: 51.535, lng: -0.142, countryCode: 'gb', municipality: 'Camden', roadClass: 'residential', officialWebsite: 'https://www.camden.gov.uk/',
      siteScan: {
        site: 'https://www.camden.gov.uk/',
        reportLinks: [{ url: 'https://www.camden.gov.uk/report-street-issue', text: 'Report a street problem', score: 39 }],
        roadPages: [],
        contactPage: { url: 'https://www.camden.gov.uk/contact-camden', text: 'Contact Camden', score: 1 },
        emails: [{ email: 'highways@camden.gov.uk', score: 9 }],
        pagesScanned: 5,
      },
    });
    expect(r.channels.map((c) => c.kind)).toEqual(['platform', 'webform', 'email', 'website', 'search']);
    expect(r.channels[1].target).toBe('https://www.camden.gov.uk/report-street-issue');
    expect(r.channels[1].label).toBe('Report a street problem (camden.gov.uk)');
    expect(r.channels[3].target).toBe('https://www.camden.gov.uk/contact-camden');
  });

  it('falls back to a web search when nothing is known', () => {
    const r = decideAuthority({ lat: -1.29, lng: 36.82, countryCode: 'ke' });
    expect(r.owner).toBe('unknown');
    expect(r.channels).toHaveLength(1);
    expect(r.channels[0].kind).toBe('search');
  });
});
