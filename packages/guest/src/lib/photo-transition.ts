/** Move the real photo in its normal stacking context, underneath the note.
 * No page snapshots, duplicate backgrounds, or top-layer overlays are created.
 */
export interface PhotoPosition {
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
}

function ancestorMatrix(element: HTMLElement): DOMMatrix {
  let matrix = new DOMMatrix();
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const transform = getComputedStyle(parent).transform;
    if (transform !== 'none') matrix = new DOMMatrix(transform).multiply(matrix);
  }
  return matrix;
}

export function readPhotoPosition(element: HTMLElement): PhotoPosition {
  const rect = element.getBoundingClientRect();
  const own = getComputedStyle(element).transform;
  const matrix = ancestorMatrix(element).multiply(new DOMMatrix(own === 'none' ? undefined : own));
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    width: element.offsetWidth * Math.hypot(matrix.a, matrix.b),
    height: element.offsetHeight * Math.hypot(matrix.c, matrix.d),
    angle: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI,
  };
}

export function photoKeyframes(from: PhotoPosition, to: PhotoPosition,
  parent: { a: number; b: number; c: number; d: number }, baseTransform: string): Keyframe[] | null {
  const determinant = parent.a * parent.d - parent.b * parent.c;
  if (!determinant || !from.width || !from.height || !to.width || !to.height) return null;
  // The feed card is itself tilted and scaled. Convert viewport motion back
  // into that parent's coordinates so the return path lands on the same photo.
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  const x = (parent.d * dx - parent.c * dy) / determinant;
  const y = (-parent.b * dx + parent.a * dy) / determinant;
  const base = baseTransform === 'none' ? '' : baseTransform;
  return [
    { transform: `translate(${x}px, ${y}px) rotate(${from.angle - to.angle}deg) scale(${from.width / to.width}, ${from.height / to.height}) ${base}`.trim() },
    { transform: `translate(0px, 0px) rotate(0deg) scale(1, 1) ${base}`.trim() },
  ];
}

export function animatePhotoFrom(photo: HTMLElement, from: PhotoPosition): Animation | undefined {
  if (typeof photo.animate !== 'function') return;
  const frames = photoKeyframes(from, readPhotoPosition(photo), ancestorMatrix(photo), getComputedStyle(photo).transform);
  if (!frames) return;
  return photo.animate(frames, { duration: 420, easing: 'cubic-bezier(.22, .8, .22, 1)' });
}
