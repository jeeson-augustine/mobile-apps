/**
 * Felt intensity, written as plain-language choices. The levels follow the European
 * Macroseismic Scale (EMS-98) used by SED, EMSC, INGV, BCSF and GeoSphere Austria; for these
 * levels the Modified Mercalli Intensity (MMI) used by USGS "Did You Feel It?" is about the same
 * number. The agencies compute the official intensity from their own questionnaire; this value
 * is the reporter's own first estimate, written into the report text.
 */
export type IntensityLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type Intensity = {
  level: IntensityLevel;
  roman: string;
  label: string;
  felt: string;
};

export const INTENSITIES: Intensity[] = [
  { level: 2, roman: 'II', label: 'Barely felt', felt: 'Only a few people at rest indoors noticed it.' },
  { level: 3, roman: 'III', label: 'Weak', felt: 'Felt indoors by a few; hanging objects swing slightly.' },
  { level: 4, roman: 'IV', label: 'Clearly felt', felt: 'Felt indoors by many; windows, doors and dishes rattle.' },
  { level: 5, roman: 'V', label: 'Strong', felt: 'Felt by most; sleepers wake; small objects shift or fall.' },
  { level: 6, roman: 'VI', label: 'Slight damage', felt: 'Many are frightened; objects fall; fine cracks in plaster.' },
  { level: 7, roman: 'VII', label: 'Damaging', felt: 'Hard to stand; furniture moves; walls crack.' },
  { level: 8, roman: 'VIII', label: 'Heavy damage', felt: 'Heavy furniture overturns; many buildings damaged.' },
  { level: 9, roman: 'IX', label: 'Destructive', felt: 'General panic; weak buildings collapse.' },
  { level: 10, roman: 'X+', label: 'Very destructive', felt: 'Many buildings destroyed.' },
];

/** Levels at which the app pushes the emergency screen first. */
export const EMERGENCY_FROM_LEVEL: IntensityLevel = 7;

export function intensityOf(level: IntensityLevel): Intensity | undefined {
  return INTENSITIES.find((i) => i.level === level);
}

export const OBSERVATIONS = [
  'Shaking',
  'Rolling / swaying',
  'Sudden jolt',
  'Rumbling sound',
  'Rattling dishes / windows',
  'Objects fell',
  'Cracks in walls',
  'People ran outside',
  'Someone injured',
  'Building damaged',
] as const;
export type Observation = (typeof OBSERVATIONS)[number];

export const SITUATIONS = ['Indoors, ground floor', 'Indoors, upper floor', 'Outdoors', 'In a vehicle'] as const;
export type Situation = (typeof SITUATIONS)[number];
