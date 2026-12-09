import { buildEmergencyText, buildReportText, formatTimes } from '../services/reportText';
import { upsert } from '../services/history';
import { parseNominatim } from '../services/location';

const feltAt = Date.parse('2026-12-09T10:58:03Z');

describe('report text', () => {
  it('formats local and UTC time', () => {
    expect(formatTimes(feltAt, 60)).toEqual({ local: '9 Dec 2026, 11:58:03 (UTC+01:00)', utc: '2026-12-09 10:58:03 UTC' });
    expect(formatTimes(feltAt, -300).local).toBe('9 Dec 2026, 05:58:03 (UTC-05:00)');
  });

  it('contains everything an agency needs', () => {
    const t = buildReportText(
      {
        id: 'r1',
        feltAt,
        place: { lat: 47.37689, lng: 8.54169, accuracyM: 12, label: 'Bahnhofstrasse 1, 8001 Zürich, Switzerland' },
        intensity: 4,
        situation: 'Indoors, upper floor',
        observations: ['Rattling dishes / windows'],
        note: ' about 5 seconds ',
        voiceUri: 'file:///v.m4a',
        voiceSeconds: 20,
      },
      60,
    );
    expect(t).toContain('Time felt: 9 Dec 2026, 11:58:03 (UTC+01:00) = 2026-12-09 10:58:03 UTC');
    expect(t).toContain('Coordinates: 47.37689, 8.54169 (±12 m)');
    expect(t).toContain('IV – Clearly felt');
    expect(t).toContain('Where I was: Indoors, upper floor');
    expect(t).toContain('Notes: about 5 seconds');
    expect(t).toContain('Voice message: recorded (20 s)');
  });

  it('still works without a position', () => {
    expect(buildReportText({ id: 'r', feltAt, place: null, observations: [], note: '' })).toContain('position not available');
    expect(buildEmergencyText(null, feltAt, 0)).toContain('EARTHQUAKE');
  });
});

describe('history', () => {
  it('replaces a report with the same id and keeps newest first', () => {
    const a = { id: 'a', feltAt: 1, place: null, observations: [], note: '', sentTo: [] };
    const b = { ...a, id: 'b' };
    expect(upsert(upsert([a], b), { ...a, note: 'x' }).map((r) => `${r.id}${r.note}`)).toEqual(['ax', 'b']);
  });
});

describe('OpenStreetMap fallback', () => {
  it('reads town and country', () => {
    expect(parseNominatim({ display_name: 'X', address: { town: 'Visp', country: 'Schweiz', country_code: 'ch' } })).toEqual({
      label: 'X', city: 'Visp', countryCode: 'CH', country: 'Schweiz',
    });
  });
});
