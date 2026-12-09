import { callButtons, emergencyNumbersFor } from '../config/emergencyNumbers';

describe('emergency numbers', () => {
  it('knows Switzerland, with Rega', () => {
    const { numbers, known } = emergencyNumbersFor('ch');
    expect(known).toBe(true);
    expect(callButtons(numbers).map((b) => b.number)).toEqual(['112', '144', '118', '117', '1414']);
  });

  it('uses 911 in North America and 000 in Australia', () => {
    expect(emergencyNumbersFor('US').numbers.general).toBe('911');
    expect(emergencyNumbersFor('AU').numbers.general).toBe('000');
    expect(emergencyNumbersFor('JP').numbers.general).toBe('119');
  });

  it('falls back to 112 when the country is unknown', () => {
    expect(emergencyNumbersFor(undefined)).toEqual({ numbers: { general: '112' }, known: false });
    expect(emergencyNumbersFor('ZZ').known).toBe(false);
  });

  it('does not repeat numbers', () => {
    const b = callButtons(emergencyNumbersFor('JP').numbers);
    expect(b.map((x) => x.number)).toEqual(['119', '110']);
  });
});
