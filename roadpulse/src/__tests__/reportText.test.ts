import { decideAuthority } from '../services/resolveAuthority';
import { scoreLabels } from '../services/recognition';
import { buildBody, buildSubject, googleMapsUrl } from '../services/reportText';

const facts = { lat: 47.3769, lng: 8.5417, countryCode: 'ch', canton: 'ZH', municipality: 'Zürich', road: 'Bahnhofstrasse' };

describe('report text', () => {
  const draft = { facts, resolved: decideAuthority(facts), damage: 'pothole' as const, note: 'right lane', takenAt: new Date(2026, 11, 9, 10, 27), positionSource: 'device' as const, accuracyM: 6 };

  it('has a bilingual subject', () => {
    expect(buildSubject(draft)).toBe('Strassenschaden / Road damage: Schlagloch – Bahnhofstrasse, Zürich, ZH');
  });

  it('includes coordinates, map links, time and note', () => {
    const b = buildBody(draft);
    expect(b).toContain('47.376900, 8.541700 (±6 m)');
    expect(b).toContain(googleMapsUrl(47.3769, 8.5417));
    expect(b).toContain('09.12.2026 10:27');
    expect(b).toContain('Bemerkung: right lane');
    expect(b).toContain('Jeeson Augustine');
  });
});

describe('scoreLabels', () => {
  it('recognises a road scene and suggests pothole', () => {
    const r = scoreLabels([{ text: 'Road', confidence: 0.9 }, { text: 'Asphalt', confidence: 0.8 }, { text: 'Puddle', confidence: 0.7 }]);
    expect(r.isRoadScene).toBe(true);
    expect(r.suggested).toBe('pothole');
  });
  it('flags non-road photos', () => {
    expect(scoreLabels([{ text: 'Cat', confidence: 0.95 }]).isRoadScene).toBe(false);
  });
  it('suggests a sign when ML Kit sees one', () => {
    expect(scoreLabels([{ text: 'Road', confidence: 0.8 }, { text: 'Traffic light', confidence: 0.85 }]).suggested).toBe('sign');
  });
});

describe('report text abroad', () => {
  const facts = { lat: 51.5072, lng: -0.1276, countryCode: 'gb', municipality: 'London', road: 'Whitehall' };
  const draft = { facts, resolved: decideAuthority(facts), damage: 'pothole' as const, note: '', takenAt: new Date(2026, 11, 9, 10, 27), positionSource: 'photo' as const };
  it('is English only outside German-speaking countries', () => {
    expect(buildSubject(draft)).toBe('Road damage report: Pothole – Whitehall, London');
    const b = buildBody(draft);
    expect(b).toContain('I would like to report road damage: Pothole.');
    expect(b).not.toContain('Guten Tag');
    expect(b).toContain('openstreetmap.org/?mlat=51.507200');
  });
});
