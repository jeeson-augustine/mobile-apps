import { gpsFromExif } from '../services/exif';

describe('gpsFromExif', () => {
  it('reads Android flat decimal keys', () => {
    expect(gpsFromExif({ GPSLatitude: 47.3769, GPSLatitudeRef: 'N', GPSLongitude: 8.5417, GPSLongitudeRef: 'E' })).toEqual({ lat: 47.3769, lng: 8.5417 });
  });
  it('reads iOS nested {GPS} keys', () => {
    expect(gpsFromExif({ '{GPS}': { Latitude: 33.9, LatitudeRef: 'S', Longitude: 151.2, LongitudeRef: 'E' } })).toEqual({ lat: -33.9, lng: 151.2 });
  });
  it('reads rational DMS strings', () => {
    const r = gpsFromExif({ GPSLatitude: '47/1,22/1,3684/100', GPSLatitudeRef: 'N', GPSLongitude: '8/1,32/1,3012/100', GPSLongitudeRef: 'E' })!;
    expect(r.lat).toBeCloseTo(47.3769, 3);
    expect(r.lng).toBeCloseTo(8.5417, 3);
  });
  it('rejects missing or zero positions', () => {
    expect(gpsFromExif({})).toBeNull();
    expect(gpsFromExif({ GPSLatitude: 0, GPSLongitude: 0 })).toBeNull();
    expect(gpsFromExif(null)).toBeNull();
  });
});
