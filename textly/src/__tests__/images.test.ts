import { fromShared } from '../services/images';

describe('fromShared', () => {
  it('accepts shared images and normalises plain paths', () => {
    expect(fromShared({ path: '/data/x.jpg', mimeType: 'image/jpeg', width: 800, height: 600 })).toEqual({
      uri: 'file:///data/x.jpg', width: 800, height: 600,
    });
    expect(fromShared({ path: 'file:///tmp/y.png', mimeType: 'image/png' })?.uri).toBe('file:///tmp/y.png');
  });

  it('rejects non-images and empty shares', () => {
    expect(fromShared({ path: '/a.pdf', mimeType: 'application/pdf' })).toBeNull();
    expect(fromShared({ path: '' })).toBeNull();
  });
});
