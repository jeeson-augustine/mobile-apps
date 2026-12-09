// JS bridge to the native Textly OCR module (Apple Vision on iOS, ML Kit on Android).
// Created by Jeeson Augustine · co-authored with Claude (Anthropic).
import { requireOptionalNativeModule } from 'expo';

export type OcrLine = {
  text: string;
  /** 0..1; 0 when the engine does not report it. */
  confidence: number;
  /** Normalised box, origin top-left, 0..1. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Block (paragraph) index from ML Kit; -1 when the engine has no blocks (Vision). */
  block: number;
  language?: string;
};

export type OcrScriptResult = { script: string; lines: OcrLine[] };

export type NativeOcrResult = {
  engine: 'apple-vision' | 'mlkit';
  results: OcrScriptResult[];
};

export type NativeOcrOptions = {
  /** iOS: Vision language codes in priority order; empty = automatic detection. */
  languages?: string[];
  /** Android: ML Kit scripts to run; empty = all. */
  scripts?: string[];
  languageCorrection?: boolean;
};

type TextlyOcrNative = {
  engine: 'apple-vision' | 'mlkit';
  supportedLanguages(): Promise<string[]>;
  recognize(uri: string, options: NativeOcrOptions): Promise<NativeOcrResult>;
};

/** null in Expo Go or on web: the module needs a development or store build. */
export const TextlyOcr = requireOptionalNativeModule<TextlyOcrNative>('TextlyOcr');
