import { APP_NAME, AUTHOR } from '../config/credits';
import { DAMAGE_TYPES, DamageType } from './recognition';
import type { LocationFacts, ResolvedAuthority } from './resolveAuthority';

export interface ReportDraft {
  facts: LocationFacts;
  resolved: ResolvedAuthority;
  damage: DamageType;
  note: string;
  takenAt: Date;
  positionSource: 'photo' | 'device' | 'none';
  accuracyM?: number;
  reporterName?: string;
}

export function googleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function swissMapUrl(lat: number, lng: number): string {
  return `https://map.geo.admin.ch/?lang=de&swisssearch=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export function formatLocalTime(d: Date): string {
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function placeLabel(f: LocationFacts): string {
  return [f.road, f.municipality, f.canton].filter(Boolean).join(', ') || `${f.lat.toFixed(5)}, ${f.lng.toFixed(5)}`;
}

export function buildSubject(d: ReportDraft): string {
  const type = DAMAGE_TYPES.find((t) => t.id === d.damage)!;
  if (!GERMAN_SPEAKING.has((d.facts.countryCode ?? 'ch').toLowerCase())) return `Road damage report: ${type.en} – ${placeLabel(d.facts)}`;
  return `Strassenschaden / Road damage: ${type.de} – ${placeLabel(d.facts)}`;
}

const GERMAN_SPEAKING = new Set(['ch', 'de', 'at', 'li']);

function englishBody(d: ReportDraft): string {
  const { lat, lng } = d.facts;
  const type = DAMAGE_TYPES.find((t) => t.id === d.damage)!;
  const acc = d.accuracyM ? ` (±${Math.round(d.accuracyM)} m)` : '';
  const note = d.note.trim();
  const name = d.reporterName?.trim();
  return [
    'Hello,',
    '',
    `I would like to report road damage: ${type.en}.`,
    '',
    `Location: ${placeLabel(d.facts)}`,
    `Road: ${d.facts.roadRef ?? d.facts.road ?? '–'}`,
    `Coordinates (WGS84): ${lat.toFixed(6)}, ${lng.toFixed(6)}${acc}`,
    `Google Maps: ${googleMapsUrl(lat, lng)}`,
    `OpenStreetMap: https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=19/${lat.toFixed(6)}/${lng.toFixed(6)}`,
    `Taken: ${formatLocalTime(d.takenAt)}`,
    note ? `Note: ${note}` : null,
    '',
    'A photo is attached. If you are not responsible for this road, I would be grateful if you could forward this report. Thank you.',
    '',
    name ? `Kind regards\n${name}` : 'Kind regards',
    '',
    `Sent with ${APP_NAME}, an app by ${AUTHOR}.`,
  ]
    .filter((l) => l !== null)
    .join('\n');
}

/** Plain-text report: German and English in German-speaking countries, English elsewhere. */
export function buildBody(d: ReportDraft): string {
  if (!GERMAN_SPEAKING.has((d.facts.countryCode ?? 'ch').toLowerCase())) return englishBody(d);
  const { lat, lng } = d.facts;
  const type = DAMAGE_TYPES.find((t) => t.id === d.damage)!;
  const when = formatLocalTime(d.takenAt);
  const coords = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  const acc = d.accuracyM ? ` (±${Math.round(d.accuracyM)} m)` : '';
  const road = d.facts.nationalRoad ? `${d.facts.nationalRoad.number}${d.facts.road ? ` / ${d.facts.road}` : ''}` : d.facts.road ?? '–';
  const note = d.note.trim();
  const name = d.reporterName?.trim();

  return [
    'Guten Tag',
    '',
    `Ich möchte folgenden Strassenschaden melden: ${type.de}.`,
    '',
    `Ort: ${placeLabel(d.facts)}`,
    `Strasse: ${road}`,
    `Koordinaten (WGS84): ${coords}${acc}`,
    `Google Maps: ${googleMapsUrl(lat, lng)}`,
    `map.geo.admin.ch: ${swissMapUrl(lat, lng)}`,
    `Aufgenommen: ${when}`,
    note ? `Bemerkung: ${note}` : null,
    '',
    'Ein Foto ist angehängt. Vielen Dank für die Behebung.',
    '',
    '---',
    '',
    `Hello, I would like to report road damage: ${type.en}.`,
    `Location: ${placeLabel(d.facts)} · ${coords}${acc}`,
    `Taken: ${when}${note ? ` · Note: ${note}` : ''}`,
    'A photo is attached. Thank you for fixing it.',
    '',
    name ? `Freundliche Grüsse / Kind regards\n${name}` : 'Freundliche Grüsse / Kind regards',
    '',
    `Gesendet mit ${APP_NAME}, einer App von ${AUTHOR}.`,
  ]
    .filter((l) => l !== null)
    .join('\n');
}

/** Short text to paste into a web form or a Google Maps note. */
export function buildShortText(d: ReportDraft): string {
  const type = DAMAGE_TYPES.find((t) => t.id === d.damage)!;
  const note = d.note.trim();
  return `${type.de} / ${type.en} – ${placeLabel(d.facts)} (${d.facts.lat.toFixed(6)}, ${d.facts.lng.toFixed(6)}), ${formatLocalTime(d.takenAt)}.${note ? ` ${note}` : ''}`;
}
