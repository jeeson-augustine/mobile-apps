/**
 * Display names for the languages Apple Vision can read, and the ML Kit scripts on Android.
 * The actual list comes from the device at runtime (it grows with each iOS release);
 * unknown codes are shown as the raw code.
 */
export const VISION_LANGUAGE_NAMES: Record<string, string> = {
  'en-US': 'English',
  'fr-FR': 'French',
  'it-IT': 'Italian',
  'de-DE': 'German',
  'es-ES': 'Spanish',
  'pt-BR': 'Portuguese',
  'zh-Hans': 'Chinese (Simplified)',
  'zh-Hant': 'Chinese (Traditional)',
  'yue-Hans': 'Cantonese (Simplified)',
  'yue-Hant': 'Cantonese (Traditional)',
  'ko-KR': 'Korean',
  'ja-JP': 'Japanese',
  'ru-RU': 'Russian',
  'uk-UA': 'Ukrainian',
  'th-TH': 'Thai',
  'vi-VT': 'Vietnamese',
  'vi-VN': 'Vietnamese',
  'ar-SA': 'Arabic',
  'ars-SA': 'Arabic (Najdi)',
  'tr-TR': 'Turkish',
  'id-ID': 'Indonesian',
  'cs-CZ': 'Czech',
  'da-DK': 'Danish',
  'nl-NL': 'Dutch',
  'no-NO': 'Norwegian',
  'nn-NO': 'Norwegian Nynorsk',
  'nb-NO': 'Norwegian Bokmål',
  'ms-MY': 'Malay',
  'pl-PL': 'Polish',
  'ro-RO': 'Romanian',
  'sv-SE': 'Swedish',
};

export const MLKIT_SCRIPT_NAMES: Record<string, string> = {
  latin: 'Latin alphabet (English, German, French, Spanish, Polish, Turkish… 100+ languages)',
  chinese: 'Chinese',
  devanagari: 'Devanagari (Hindi, Marathi, Nepali, Sanskrit…)',
  japanese: 'Japanese',
  korean: 'Korean',
};

export function languageName(code: string): string {
  return VISION_LANGUAGE_NAMES[code] ?? MLKIT_SCRIPT_NAMES[code]?.split(' (')[0] ?? code;
}
