import { pickBest } from '../services/pickResult';
import type { OcrLine, OcrScriptResult } from '../../modules/textly-ocr';

const r = (script: string, texts: string[], confidence = 0.9): OcrScriptResult => ({
  script,
  lines: texts.map((text, i): OcrLine => ({ text, confidence, x: 0, y: i / 10, width: 1, height: 0.05, block: 0 })),
});

describe('pickBest', () => {
  it('keeps Latin for an English page even if CJK models echo the letters', () => {
    const best = pickBest([
      r('latin', ['Invoice number 2041', 'Total CHF 120.00']),
      r('chinese', ['Invoice number 2041', 'Total CHF 120.00'], 0.7),
      r('korean', ['lnvoice nurnber 2041'], 0.5),
    ]);
    expect(best?.script).toBe('latin');
  });

  it('picks Hindi (Devanagari) when the page is in Devanagari', () => {
    const best = pickBest([r('latin', ['?? 9 ??']), r('devanagari', ['नमस्ते दुनिया', 'यह एक परीक्षण है'])]);
    expect(best?.script).toBe('devanagari');
  });

  it('prefers Japanese over Chinese when kana are present', () => {
    const best = pickBest([
      r('chinese', ['日本語の文章です'], 0.95),
      r('japanese', ['日本語の文章です'], 0.9),
      r('latin', ['']),
    ]);
    expect(best?.script).toBe('japanese');
  });

  it('picks Korean for Hangul', () => {
    expect(pickBest([r('latin', ['Ol'], 0.3), r('korean', ['안녕하세요 반갑습니다'])])?.script).toBe('korean');
  });

  it('returns the only result (iOS) and null for none', () => {
    expect(pickBest([r('auto', ['x'])])?.script).toBe('auto');
    expect(pickBest([])).toBeNull();
  });

  it('copes with engines that report no confidence', () => {
    expect(pickBest([r('latin', ['Hello world'], 0), r('chinese', ['你好世界'], 0)])?.script).toBe('latin');
  });
});
