import type { OcrLine } from '../../modules/textly-ocr';

/**
 * Turns recognised lines into plain text: one line per line, and a blank line between
 * paragraphs. ML Kit gives paragraphs (blocks); for Vision a paragraph break is assumed when
 * the vertical gap to the next line is clearly larger than a normal line gap.
 */
export function linesToText(lines: OcrLine[]): string {
  const clean = lines.filter((l) => l.text.trim().length > 0);
  if (clean.length === 0) return '';

  const heights = clean.map((l) => l.height).filter((h) => h > 0).sort((a, b) => a - b);
  const medianHeight = heights.length ? heights[Math.floor(heights.length / 2)] : 0;

  let out = clean[0].text.trim();
  for (let i = 1; i < clean.length; i++) {
    const prev = clean[i - 1];
    const cur = clean[i];
    out += isParagraphBreak(prev, cur, medianHeight) ? '\n\n' : '\n';
    out += cur.text.trim();
  }
  return out;
}

function isParagraphBreak(prev: OcrLine, cur: OcrLine, medianHeight: number): boolean {
  if (prev.block >= 0 && cur.block >= 0) return prev.block !== cur.block;
  if (medianHeight <= 0) return false;
  const gap = cur.y - (prev.y + prev.height);
  return gap > medianHeight * 0.9;
}

/** Tidies text for copying: trims trailing spaces and collapses 3+ blank lines. */
export function tidy(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
