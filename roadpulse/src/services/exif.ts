/**
 * Read GPS coordinates from the EXIF dictionary that expo-image-picker returns.
 * Android gives flat keys (GPSLatitude, GPSLatitudeRef, …); iOS nests them under "{GPS}".
 */
export interface GpsFix {
  lat: number;
  lng: number;
}

function toNumber(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    // Rational lists such as "47/1,22/1,3693/100" (degrees, minutes, seconds).
    if (v.includes('/') || v.includes(',')) {
      const parts = v.split(',').map((p) => {
        const [n, d] = p.trim().split('/').map(Number);
        return d ? n / d : n;
      });
      if (parts.some((x) => !Number.isFinite(x))) return null;
      const [deg = 0, min = 0, sec = 0] = parts;
      return deg + min / 60 + sec / 3600;
    }
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  if (Array.isArray(v) && v.length > 0) {
    const [deg = 0, min = 0, sec = 0] = v.map(Number);
    return deg + min / 60 + sec / 3600;
  }
  return null;
}

export function gpsFromExif(exif: Record<string, any> | null | undefined): GpsFix | null {
  if (!exif) return null;
  const gps = exif['{GPS}'] ?? exif;
  const lat = toNumber(gps.GPSLatitude ?? gps.Latitude);
  const lng = toNumber(gps.GPSLongitude ?? gps.Longitude);
  if (lat == null || lng == null) return null;
  const latRef = String(gps.GPSLatitudeRef ?? gps.LatitudeRef ?? 'N').toUpperCase();
  const lngRef = String(gps.GPSLongitudeRef ?? gps.LongitudeRef ?? 'E').toUpperCase();
  const fix = { lat: latRef === 'S' ? -Math.abs(lat) : lat, lng: lngRef === 'W' ? -Math.abs(lng) : lng };
  if (fix.lat === 0 && fix.lng === 0) return null;
  if (Math.abs(fix.lat) > 90 || Math.abs(fix.lng) > 180) return null;
  return fix;
}
