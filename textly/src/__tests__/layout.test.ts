import { linesToText, tidy } from '../services/layout';
import type { OcrLine } from '../../modules/textly-ocr';

const line = (text: string, y: number, block = -1, height = 0.03): OcrLine => ({
  text, confidence: 0.9, x: 0.1, y, width: 0.8, height, block,
});

describe('linesToText', () => {
  it('joins ML Kit lines and separates blocks with a blank line', () => {
    const t = linesToText([line('Dear Anna,', 0.1, 0), line('Thank you', 0.2, 1), line('for the book.', 0.24, 1)]);
    expect(t).toBe('Dear Anna,\n\nThank you\nfor the book.');
  });

  it('finds Vision paragraphs from a large vertical gap', () => {
    const t = linesToText([line('Line one', 0.1), line('Line two', 0.135), line('New paragraph', 0.25)]);
    expect(t).toBe('Line one\nLine two\n\nNew paragraph');
  });

  it('skips empty lines and handles nothing found', () => {
    expect(linesToText([])).toBe('');
    expect(linesToText([line('  ', 0.1), line('Hi', 0.2)])).toBe('Hi');
  });
});

describe('tidy', () => {
  it('trims trailing spaces and extra blank lines', () => {
    expect(tidy('a  \r\nb\n\n\n\nc\n')).toBe('a\nb\n\nc');
  });
});
