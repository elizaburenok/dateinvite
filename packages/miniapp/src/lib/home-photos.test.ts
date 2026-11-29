import { expect, it } from 'vitest';
import { homePhotos, originalPhotoUrl } from './home-photos.js';

const original = '/media/0123456789abcdef0123456789abcdef.jpg';
const rendered = `${original}.halftone-0123456789abcdef.png`;

it('uses saved originals for both relative and absolute legacy halftone photos', () => {
  expect(originalPhotoUrl(rendered)).toBe(original);
  expect(originalPhotoUrl(`https://invite.test${rendered}?v=1`)).toBe(`https://invite.test${original}?v=1`);
  expect(originalPhotoUrl(original)).toBe(original);
  expect(originalPhotoUrl('https://photos.test/cafe.halftone-0123456789abcdef.png')).toBe('https://photos.test/cafe.halftone-0123456789abcdef.png');
});

it('searches the whole collection, includes photos without a cover, and deduplicates originals', () => {
  expect(homePhotos([
    { photo_url: null, photos: [] }, { photo_url: null, photos: [] },
    { photo_url: rendered, photos: [rendered, original, '/other.jpg'] },
    { photo_url: null, photos: ['/last.jpg'] },
  ])).toEqual([original, '/other.jpg', '/last.jpg']);
  expect(homePhotos([])).toEqual([]);
});
