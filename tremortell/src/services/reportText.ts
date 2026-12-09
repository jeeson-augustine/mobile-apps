import { intensityOf, IntensityLevel } from '../config/intensity';
import type { QuakeEvent } from './quakes';
import type { Place } from './location';

export type FeltReport = {
  id: string;
  /** The moment the user tapped "I feel an earthquake" (epoch ms). */
  feltAt: number;
  place: Place | null;
  intensity?: IntensityLevel;
  situation?: string;
  observations: string[];
  note: string;
  voiceUri?: string;
  voiceSeconds?: number;
  event?: QuakeEvent;
};

export function osmUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lng.toFixed(5)}#map=15/${lat.toFixed(5)}/${lng.toFixed(5)}`;
}

/** "9 Dec 2026, 11:58:03 (UTC+01:00)" in the phone's time zone, plus the UTC time. */
export function formatTimes(ms: number, tzOffsetMin = -new Date(ms).getTimezoneOffset()): { local: string; utc: string } {
  const local = new Date(ms + tzOffsetMin * 60000);
  const sign = tzOffsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(tzOffsetMin);
  const off = `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hms = local.toISOString().slice(11, 19);
  return {
    local: `${local.getUTCDate()} ${months[local.getUTCMonth()]} ${local.getUTCFullYear()}, ${hms} (${off})`,
    utc: `${new Date(ms).toISOString().slice(0, 19).replace('T', ' ')} UTC`,
  };
}

export function buildReportText(r: FeltReport, tzOffsetMin?: number): string {
  const t = formatTimes(r.feltAt, tzOffsetMin);
  const lines: string[] = ['Felt earthquake report'];
  lines.push(`Time felt: ${t.local} = ${t.utc}`);
  if (r.place) {
    if (r.place.label) lines.push(`Place: ${r.place.label}`);
    const acc = r.place.accuracyM ? ` (±${Math.round(r.place.accuracyM)} m)` : '';
    lines.push(`Coordinates: ${r.place.lat.toFixed(5)}, ${r.place.lng.toFixed(5)}${acc}`);
    lines.push(`Map: ${osmUrl(r.place.lat, r.place.lng)}`);
  } else {
    lines.push('Place: position not available');
  }
  const i = r.intensity ? intensityOf(r.intensity) : undefined;
  if (i) lines.push(`Felt intensity (own estimate, EMS-98/MMI): ${i.roman} – ${i.label}. ${i.felt}`);
  if (r.situation) lines.push(`Where I was: ${r.situation}`);
  if (r.observations.length) lines.push(`Observed: ${r.observations.join(', ')}`);
  if (r.note.trim()) lines.push(`Notes: ${r.note.trim()}`);
  if (r.voiceUri) lines.push(`Voice message: recorded (${r.voiceSeconds ?? '?'} s), shared separately`);
  if (r.event) {
    const e = r.event;
    lines.push(`Possibly matching event: M${e.magnitude.toFixed(1)} ${e.place} (${e.source}, ${formatTimes(e.time, tzOffsetMin).utc}) ${e.url}`);
  }
  lines.push('', 'Sent with TremorTell');
  return lines.join('\n');
}

/** Short text for an emergency message to family or helpers. */
export function buildEmergencyText(place: Place | null, feltAt: number, tzOffsetMin?: number): string {
  const t = formatTimes(feltAt, tzOffsetMin);
  const where = place
    ? `${place.label ? place.label + ' – ' : ''}${place.lat.toFixed(5)}, ${place.lng.toFixed(5)} ${osmUrl(place.lat, place.lng)}`
    : 'position not available';
  return `EARTHQUAKE – I need help.\nMy location: ${where}\nTime: ${t.local}`;
}
