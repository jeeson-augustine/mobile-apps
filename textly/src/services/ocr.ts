import { Platform } from 'react-native';
import { TextlyOcr } from '../../modules/textly-ocr';
import { cloudRecognize } from './cloudVision';
import { toCloudJpeg, type PickedImage } from './images';
import { linesToText, tidy } from './layout';
import { pickBest } from './pickResult';

export type OcrOutcome = {
  text: string;
  /** Plain-language description of what read the text, shown under the result. */
  engineLabel: string;
  /** Script or language that won (Android) / was requested (iOS). */
  detail?: string;
};

export function onDeviceAvailable(): boolean {
  return TextlyOcr != null;
}

export async function supportedLanguages(): Promise<string[]> {
  if (!TextlyOcr) return [];
  try {
    return await TextlyOcr.supportedLanguages();
  } catch {
    return [];
  }
}

/** Reads the text in the image on the phone. `languages`: iOS language codes or one Android script. */
export async function recognizeOnDevice(img: PickedImage, languages: string[]): Promise<OcrOutcome> {
  if (!TextlyOcr) {
    throw new Error(
      'On-device text recognition is not in this build. Expo Go cannot run it: install a development or store build (see README).',
    );
  }
  const ios = Platform.OS === 'ios';
  const raw = await TextlyOcr.recognize(img.uri, ios ? { languages } : { scripts: languages });
  const best = pickBest(raw.results);
  const text = tidy(best ? linesToText(best.lines) : '');
  return {
    text,
    engineLabel: raw.engine === 'apple-vision' ? 'Apple Vision, on this iPhone' : 'Google ML Kit, on this phone',
    detail: best?.script && best.script !== 'auto' ? best.script : undefined,
  };
}

export async function recognizeInCloud(img: PickedImage, apiKey: string, languages: string[]): Promise<OcrOutcome> {
  const base64 = await toCloudJpeg(img);
  // ML Kit script names are not language codes; only pass real codes as hints.
  const hints = languages.filter((l) => /^[a-z]{2,3}(-|$)/.test(l) && !['latin', 'chinese', 'devanagari', 'japanese', 'korean'].includes(l));
  const text = tidy(await cloudRecognize(base64, apiKey, hints));
  return { text, engineLabel: 'Google Cloud Vision (your key)' };
}
