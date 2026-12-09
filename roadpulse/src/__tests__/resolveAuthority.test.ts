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

  it('handles places outside Switzerland', () => {
    const r = decideAuthority({ lat: 48.14, lng: 11.58, countryCode: 'de', municipality: 'München' });
    expect(r.owner).toBe('unknown');
    expect(r.channels[0].kind).toBe('search');
  });
});
