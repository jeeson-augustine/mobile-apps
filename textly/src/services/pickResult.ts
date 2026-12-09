import type { OcrScriptResult } from '../../modules/textly-ocr';

/** Characters that only the matching ML Kit script model reads well. */
const NATIVE_CHARS: Record<string, RegExp> = {
  chinese: /[㐀-䶿一-鿿豈-﫿]/g,
  japanese: /[぀-ヿㇰ-ㇿｦ-ﾟ]/g, // kana; kanji alone looks like Chinese
  korean: /[ᄀ-ᇿ㄰-㆏가-힯]/g,
  devanagari: /[ऀ-ॿ꣠-ꣿ]/g,
};

/** Minimum share of a result's characters that must be in its own script. */
const MIN_NATIVE_SHARE: Record<string, number> = {
  chinese: 0.1,
  japanese: 0.05,
  korean: 0.1,
  devanagari: 0.1,
};

export type ScoredResult = OcrScriptResult & { chars: number; nativeShare: number; score: number };

export function scoreResult(r: OcrScriptResult): ScoredResult {
  const text = r.lines.map((l) => l.text).join('');
  const visible = text.replace(/\s/g, '');
  const chars = visible.length;
  const re = NATIVE_CHARS[r.script];
  const native = re ? (visible.match(re) ?? []).length : chars;
  const nativeShare = chars ? native / chars : 0;
  const reportsConfidence = r.lines.some((l) => l.confidence > 0);
  const score = r.lines.reduce((sum, l) => {
    const n = l.text.replace(/\s/g, '').length;
    return sum + n * (reportsConfidence ? l.confidence : 0.8);
  }, 0);
  return { ...r, chars, nativeShare, score };
}

/**
 * ML Kit on Android has one model per script. When all of them ran, keep the one that read the
 * image best: a script model only counts if a fair share of its output is in its own script
 * (the CJK and Devanagari models also read Latin letters), then the highest
 * confidence-weighted character count wins. Japanese wins over Chinese when kana are present.
 */
export function pickBest(results: OcrScriptResult[]): OcrScriptResult | null {
  if (results.length === 0) return null;
  if (results.length === 1) return results[0];
  const scored = results.map(scoreResult);
  const candidates = scored.filter(
    (r) => r.chars > 0 && (r.script === 'latin' || !(r.script in MIN_NATIVE_SHARE) || r.nativeShare >= MIN_NATIVE_SHARE[r.script]),
  );
  if (candidates.length === 0) return scored.find((r) => r.script === 'latin') ?? scored[0];
  const japanese = candidates.find((r) => r.script === 'japanese');
  if (japanese) {
    const chinese = candidates.findIndex((r) => r.script === 'chinese');
    if (chinese >= 0) candidates.splice(chinese, 1);
  }
  candidates.sort((a, b) => b.score - a.score);
  const { chars, nativeShare, score, ...best } = candidates[0];
  return best;
}
