import { describe, expect, it } from 'vitest';
import { photoKeyframes, type PhotoPosition } from './photo-transition.js';

const position: PhotoPosition = { x: 200, y: 300, width: 300, height: 200, angle: 0 };
const identity = { a: 1, b: 0, c: 0, d: 1 };

describe('photo-only navigation motion', () => {
  it('moves and resizes from the source without animating opacity or the page', () => {
    const frames = photoKeyframes({ ...position, x: 180, y: 200, width: 360, height: 240, angle: 2 }, position, identity, 'none');
    expect(frames).toEqual([
      { transform: 'translate(-20px, -100px) rotate(2deg) scale(1.2, 1.2)' },
      { transform: 'translate(0px, 0px) rotate(0deg) scale(1, 1)' },
    ]);
  });

  it('compensates for a scaled and rotated feed parent on return', () => {
    const frames = photoKeyframes({ ...position, x: 240, y: 320 }, position,
      { a: 0, b: 2, c: -2, d: 0 }, 'rotate(-1deg)');
    expect(frames?.[0]?.transform).toBe('translate(10px, -20px) rotate(0deg) scale(1, 1) rotate(-1deg)');
    expect(frames?.[1]?.transform).toBe('translate(0px, 0px) rotate(0deg) scale(1, 1) rotate(-1deg)');
  });

  it('skips hidden or collapsed photos instead of generating invalid transforms', () => {
    expect(photoKeyframes({ ...position, width: 0 }, position, identity, 'none')).toBeNull();
    expect(photoKeyframes(position, position, { a: 0, b: 0, c: 0, d: 0 }, 'none')).toBeNull();
  });
});
