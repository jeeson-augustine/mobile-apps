/**
 * Emergency numbers by country (ISO 3166-1 alpha-2). "general" is the number to show first.
 * Compiled December 2026 from the EU's 112 page (https://digital-strategy.ec.europa.eu/en/policies/112)
 * and national services; re-check this list before each store release. 112 also works from mobile phones in the EU/EEA, Switzerland, the UK
 * and many other countries, so it is the fallback when the country is unknown.
 *
 * Keep entries short and only add numbers confirmed on an official source.
 */
export type EmergencyNumbers = {
  general: string;
  police?: string;
  ambulance?: string;
  fire?: string;
  /** Extra national services worth one tap, e.g. Swiss air rescue. */
  extra?: { label: string; number: string }[];
};

const EU112 = (police?: string, ambulance?: string, fire?: string): EmergencyNumbers => ({ general: '112', police, ambulance, fire });

export const EMERGENCY_NUMBERS: Record<string, EmergencyNumbers> = {
  // Europe
  CH: { general: '112', police: '117', ambulance: '144', fire: '118', extra: [{ label: 'Rega air rescue', number: '1414' }] },
  LI: { general: '112', police: '117', ambulance: '144', fire: '118' },
  DE: EU112('110', '112', '112'),
  AT: EU112('133', '144', '122'),
  FR: EU112('17', '15', '18'),
  MC: EU112('17', '15', '18'),
  IT: EU112('113', '118', '115'),
  ES: EU112('091', '112', '112'),
  PT: EU112(),
  NL: EU112(),
  BE: EU112('101', '112', '112'),
  LU: EU112('113', '112', '112'),
  IE: { general: '112', extra: [{ label: '999 (same service)', number: '999' }] },
  GB: { general: '999', extra: [{ label: '112 (same service)', number: '112' }] },
  DK: EU112(),
  SE: EU112(),
  NO: EU112('112', '113', '110'),
  FI: EU112(),
  IS: EU112(),
  GR: EU112('100', '166', '199'),
  CY: EU112(),
  MT: EU112(),
  TR: EU112(),
  PL: EU112('997', '999', '998'),
  CZ: EU112('158', '155', '150'),
  SK: EU112('158', '155', '150'),
  HU: EU112(),
  SI: EU112('113', '112', '112'),
  HR: EU112('192', '194', '193'),
  RO: EU112(),
  BG: EU112(),
  EE: EU112(),
  LV: EU112(),
  LT: EU112(),
  UA: EU112('102', '103', '101'),
  // Americas
  US: { general: '911' },
  CA: { general: '911' },
  MX: { general: '911' },
  CR: { general: '911' },
  EC: { general: '911' },
  AR: { general: '911', police: '101', ambulance: '107', fire: '100' },
  CL: { general: '133', police: '133', ambulance: '131', fire: '132' },
  PE: { general: '105', police: '105', ambulance: '106', fire: '116' },
  CO: { general: '123' },
  BR: { general: '190', police: '190', ambulance: '192', fire: '193' },
  // Asia and Pacific
  JP: { general: '119', police: '110', ambulance: '119', fire: '119' },
  KR: { general: '119', police: '112', ambulance: '119', fire: '119' },
  CN: { general: '110', police: '110', ambulance: '120', fire: '119' },
  TW: { general: '119', police: '110', ambulance: '119', fire: '119' },
  HK: { general: '999' },
  PH: { general: '911' },
  ID: { general: '112', police: '110', ambulance: '119', fire: '113' },
  IN: { general: '112' },
  NP: { general: '100', police: '100', ambulance: '102', fire: '101' },
  PK: { general: '1122', police: '15', ambulance: '1122', fire: '1122' },
  SG: { general: '995', police: '999', ambulance: '995', fire: '995' },
  MY: { general: '999' },
  AU: { general: '000', extra: [{ label: '112 (mobile)', number: '112' }] },
  NZ: { general: '111' },
  // Middle East and Africa
  IL: { general: '101', police: '100', ambulance: '101', fire: '102' },
  AE: { general: '999', police: '999', ambulance: '998', fire: '997' },
  SA: { general: '911' },
  EG: { general: '122', police: '122', ambulance: '123', fire: '180' },
  ZA: { general: '112', police: '10111', ambulance: '10177' },
  KE: { general: '999', extra: [{ label: '112', number: '112' }] },
};

export const FALLBACK_NUMBERS: EmergencyNumbers = { general: '112' };

export function emergencyNumbersFor(countryCode?: string | null): { numbers: EmergencyNumbers; known: boolean } {
  const cc = countryCode?.toUpperCase();
  const numbers = cc ? EMERGENCY_NUMBERS[cc] : undefined;
  return numbers ? { numbers, known: true } : { numbers: FALLBACK_NUMBERS, known: false };
}

/** Distinct one-tap buttons for the emergency screen, general number first. */
export function callButtons(n: EmergencyNumbers): { label: string; number: string }[] {
  const list: { label: string; number: string }[] = [{ label: 'Emergency', number: n.general }];
  const add = (label: string, number?: string) => {
    if (number && !list.some((b) => b.number === number)) list.push({ label, number });
  };
  add('Ambulance', n.ambulance);
  add('Fire / rescue', n.fire);
  add('Police', n.police);
  for (const e of n.extra ?? []) add(e.label, e.number);
  return list;
}
