import { distanceKm, feltRadiusKm, parseEmsc, parseUsgs, pickLikelyEvent, QuakeEvent } from '../services/quakes';

const T = Date.parse('2026-12-09T10:00:00Z');
const ev = (over: Partial<QuakeEvent>): QuakeEvent => ({
  source: 'USGS', id: 'x', time: T - 60_000, lat: 47.37, lng: 8.54, magnitude: 4, place: '', url: '', ...over,
});

describe('distance and felt radius', () => {
  it('measures Zurich to Bern at about 95 km', () => {
    expect(distanceKm(47.3769, 8.5417, 46.948, 7.4474)).toBeGreaterThan(90);
    expect(distanceKm(47.3769, 8.5417, 46.948, 7.4474)).toBeLessThan(100);
  });
  it('grows with magnitude', () => {
    expect(feltRadiusKm(3)).toBeLessThan(feltRadiusKm(5));
    expect(feltRadiusKm(9)).toBe(3000);
  });
});

describe('pickLikelyEvent', () => {
  it('picks a nearby event from a minute ago', () => {
    expect(pickLikelyEvent([ev({ id: 'a' })], 47.4, 8.5, T)?.id).toBe('a');
  });
  it('ignores events too far away for their magnitude', () => {
    expect(pickLikelyEvent([ev({ lat: 40, lng: 8.5, magnitude: 3 })], 47.4, 8.5, T)).toBeUndefined();
  });
  it('ignores events from hours before or after the report', () => {
    expect(pickLikelyEvent([ev({ time: T - 3 * 3600_000 })], 47.4, 8.5, T)).toBeUndefined();
    expect(pickLikelyEvent([ev({ time: T + 10 * 60_000 })], 47.4, 8.5, T)).toBeUndefined();
  });
  it('prefers the closer, more recent event', () => {
    const far = ev({ id: 'far', lat: 46.5, lng: 9.8, magnitude: 5, time: T - 40 * 60_000 });
    const near = ev({ id: 'near', time: T - 30_000 });
    expect(pickLikelyEvent([far, near], 47.4, 8.5, T)?.id).toBe('near');
  });
});

describe('FDSN parsing', () => {
  it('reads USGS GeoJSON', () => {
    const [e] = parseUsgs({
      features: [{ id: 'aka2026xkdmxl', geometry: { coordinates: [-151.927, 62.002, 111.8] }, properties: { time: 1795673338832, mag: 1.7, place: '27 km W of Skwentna, Alaska', url: 'https://earthquake.usgs.gov/earthquakes/eventpage/aka2026xkdmxl' } }],
    });
    expect(e).toMatchObject({ source: 'USGS', id: 'aka2026xkdmxl', lat: 62.002, lng: -151.927, magnitude: 1.7 });
  });
  it('reads EMSC seismicportal JSON', () => {
    const [e] = parseEmsc({
      features: [{ id: '20261209_0000042', geometry: { coordinates: [8.6, 47.3, -10] }, properties: { unid: '20261209_0000042', time: '2026-12-09T09:59:00.0Z', lat: 47.3, lon: 8.6, mag: 3.1, flynn_region: 'SWITZERLAND', source_id: '1941093' } }],
    });
    expect(e).toMatchObject({ source: 'EMSC', id: '20261209_0000042', magnitude: 3.1, place: 'Switzerland' });
    expect(e.url).toBe('https://www.emsc-csem.org/Earthquake_information/earthquake_data.php?id=1941093');
  });
  it('skips malformed features', () => {
    expect(parseUsgs({ features: [{ properties: {} }] })).toEqual([]);
    expect(parseEmsc({})).toEqual([]);
  });
});
