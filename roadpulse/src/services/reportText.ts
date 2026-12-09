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
  return `Strassenschaden / Road damage: ${type.de} – ${placeLabel(d.facts)}`;
}

/** Bilingual (German first, English below) plain-text report. */
export function buildBody(d: ReportDraft): string {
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
