/**
 * On-device scene recognition with Google ML Kit Image Labeling.
 *
 * Why not Google Lens? Lens has no public API. ML Kit is Google's on-device vision SDK:
 * it runs offline on both iOS and Android, is free, and the photo never leaves the phone
 * until the user chooses to send a report.
 *
 * ML Kit's base model knows ~400 general labels (e.g. "Road", "Asphalt", "Soil", "Puddle"),
 * not "pothole" itself. We use it to (1) check the photo shows a road surface and
 * (2) suggest a damage type. `scoreLabels` is pure, so a custom pothole model can replace
 * the label source later without touching the UI (see docs/ON_DEVICE_ML.md).
 */

export interface Label {
  text: string;
  confidence: number;
}

export type DamageType = 'pothole' | 'crack' | 'manhole' | 'marking' | 'sign' | 'other';

export const DAMAGE_TYPES: { id: DamageType; en: string; de: string }[] = [
  { id: 'pothole', en: 'Pothole', de: 'Schlagloch' },
  { id: 'crack', en: 'Cracked or broken surface', de: 'Risse / beschädigter Belag' },
  { id: 'manhole', en: 'Loose or sunken manhole cover', de: 'Loser oder abgesenkter Schachtdeckel' },
  { id: 'marking', en: 'Faded road markings', de: 'Abgenutzte Markierung' },
  { id: 'sign', en: 'Damaged sign or traffic light', de: 'Beschädigte Signalisation' },
  { id: 'other', en: 'Other road damage', de: 'Anderer Strassenschaden' },
];

export interface Recognition {
  available: boolean;
  isRoadScene: boolean;
  /** 0..1 */
  roadScore: number;
  suggested: DamageType;
  labels: Label[];
}

const ROAD_WORDS = ['road', 'asphalt', 'street', 'tarmac', 'pavement', 'sidewalk', 'lane', 'highway', 'crosswalk', 'concrete', 'parking', 'infrastructure'];
const HOLE_WORDS = ['soil', 'puddle', 'mud', 'rock', 'gravel', 'pothole', 'hole', 'water'];
const CRACK_WORDS = ['crack', 'pattern', 'texture', 'brick', 'stone'];
const MANHOLE_WORDS = ['manhole', 'drain', 'metal', 'circle', 'grate'];
const MARKING_WORDS = ['line', 'zebra crossing', 'crosswalk', 'paint'];
const SIGN_WORDS = ['sign', 'traffic light', 'pole', 'signage'];

function score(labels: Label[], words: string[]): number {
  return labels.reduce((acc, l) => {
    const t = l.text.toLowerCase();
    return words.some((w) => t.includes(w)) ? Math.max(acc, l.confidence) : acc;
  }, 0);
}

export function scoreLabels(labels: Label[]): Omit<Recognition, 'available'> {
  const road = score(labels, ROAD_WORDS);
  const candidates: [DamageType, number][] = [
    ['sign', score(labels, SIGN_WORDS)],
    ['manhole', score(labels, MANHOLE_WORDS)],
    ['marking', score(labels, MARKING_WORDS) * 0.8],
    ['crack', score(labels, CRACK_WORDS) * 0.7],
    ['pothole', score(labels, HOLE_WORDS)],
  ];
  const best = candidates.reduce((a, b) => (b[1] > a[1] ? b : a), ['pothole', 0] as [DamageType, number]);
  return {
    isRoadScene: road >= 0.5,
    roadScore: road,
    // Potholes are by far the most common report, so they win ties and weak signals.
    suggested: best[1] >= 0.6 ? best[0] : 'pothole',
    labels: [...labels].sort((a, b) => b.confidence - a.confidence).slice(0, 8),
  };
}

type Labeler = { label: (uri: string) => Promise<Label[]> };

function loadLabeler(): Labeler | null {
  try {
    // Native module: present in development and store builds, absent in Expo Go.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-ml-kit/image-labeling');
    return (mod.default ?? mod) as Labeler;
  } catch {
    return null;
  }
}

export async function recognise(uri: string): Promise<Recognition> {
  const labeler = loadLabeler();
  if (!labeler) {
    return { available: false, isRoadScene: true, roadScore: 0, suggested: 'pothole', labels: [] };
  }
  try {
    const labels = await labeler.label(uri);
    return { available: true, ...scoreLabels(labels) };
  } catch {
    return { available: false, isRoadScene: true, roadScore: 0, suggested: 'pothole', labels: [] };
  }
}
