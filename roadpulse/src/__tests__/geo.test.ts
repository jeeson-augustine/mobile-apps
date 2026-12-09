import { identifyUrl, isRoughlyInSwitzerland, pickCurrentMunicipality, pickNationalRoad } from '../services/geo';

describe('swisstopo parsing', () => {
  it('picks the current municipality among historic versions', () => {
    const r = pickCurrentMunicipality({
      results: [
        { layerBodId: 'x', attributes: { gemname: 'Altstetten', kanton: 'ZH', jahr: 1871, is_current_jahr: false } },
        { layerBodId: 'x', attributes: { gemname: 'Zürich', kanton: 'ZH', jahr: 2026, is_current_jahr: true } },
      ],
    });
    expect(r).toEqual({ municipality: 'Zürich', canton: 'ZH' });
  });

  it('picks the main national road axis, not junction stubs or km points', () => {
    // Shape taken from a real identify response near Wallisellen (A1).
    const r = pickNationalRoad({
      results: [
        { layerBodId: 'ch.astra.nationalstrassenachsen', attributes: { eigentuemer: 'CH', strassennummer: 'N1_WALL', bezeichnung: '65 Wallisellen', type_geom: 'line' } },
        { layerBodId: 'ch.astra.nationalstrassenachsen', attributes: { eigentuemer: 'CH', strassennummer: 'N1', bezeichnung: 'Genève - St. Margrethen', type_geom: 'line' } },
        { layerBodId: 'ch.astra.nationalstrassenachsen', attributes: { eigentuemer: null, strassennummer: null, bezeichnung: null, type_geom: 'point' } },
      ],
    });
    expect(r).toEqual({ number: 'N1', name: 'Genève - St. Margrethen' });
  });

  it('returns null when no national road is near', () => {
    expect(pickNationalRoad({ results: [] })).toBeNull();
  });

  it('builds an identify URL with lng,lat order', () => {
    const u = new URL(identifyUrl('ch.astra.nationalstrassenachsen', 47.41, 8.58, 33));
    expect(u.searchParams.get('geometry')).toBe('8.58,47.41');
    expect(u.searchParams.get('sr')).toBe('4326');
  });

  it('knows roughly where Switzerland is', () => {
    expect(isRoughlyInSwitzerland(47.3769, 8.5417)).toBe(true);
    expect(isRoughlyInSwitzerland(48.85, 2.35)).toBe(false);
  });
});
