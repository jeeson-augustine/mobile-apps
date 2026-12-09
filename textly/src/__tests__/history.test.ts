import { MAX_SCANS, preview, upsert } from '../services/history';

describe('history', () => {
  it('puts newest first, updates in place and caps the list', () => {
    let list = upsert([], { id: '1', date: 'd', text: 'one' });
    list = upsert(list, { id: '2', date: 'd', text: 'two' });
    list = upsert(list, { id: '1', date: 'd', text: 'one edited' });
    expect(list.map((s) => s.text)).toEqual(['one edited', 'two']);
    for (let i = 0; i < 40; i++) list = upsert(list, { id: `x${i}`, date: 'd', text: 't' });
    expect(list).toHaveLength(MAX_SCANS);
  });

  it('drops a scan whose text was emptied', () => {
    expect(upsert([{ id: '1', date: 'd', text: 'a' }], { id: '1', date: 'd', text: ' ' })).toEqual([]);
  });

  it('makes a one-line preview', () => {
    expect(preview('a\n\nb   c')).toBe('a b c');
    expect(preview('x'.repeat(100), 10)).toBe(`${'x'.repeat(9)}…`);
  });
});
