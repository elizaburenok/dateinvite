import type { startPastelAnimation } from './pastel-renderer.js';

type Renderer = typeof startPastelAnimation;

/** Reveal one complete frame, or a decoded fallback, never a partial image. */
export function preparePastelBackground(
  image: HTMLImageElement,
  canvas: HTMLCanvasElement,
  animate: boolean,
  reveal: (animated: boolean, decoded: boolean) => void,
  loadRenderer: () => Promise<{ startPastelAnimation: Renderer }> = () => import('./pastel-renderer.js'),
): () => void {
  let disposed = false;
  let settled = false;
  let decoded = false;
  let stop: (() => void) | undefined;
  // A failed or stalled image must not block access to the invitation forever.
  let deadline = setTimeout(fallback, 10_000);

  function fallback() {
    if (disposed) return;
    settled = true;
    clearTimeout(deadline);
    stop?.();
    stop = undefined;
    reveal(false, decoded);
  }

  async function prepare() {
    try {
      await image.decode();
      if (disposed || settled) return;
      decoded = true;
      clearTimeout(deadline);
      if (!animate) { fallback(); return; }
      // Wait for the first shader frame. If it takes too long, keep the poster
      // for this mount rather than swapping in a late animation afterwards.
      deadline = setTimeout(fallback, 2000);
      const renderer = await loadRenderer();
      if (disposed || settled) return;
      stop = renderer.startPastelAnimation(canvas, image, () => {
        if (disposed || settled) return;
        settled = true;
        clearTimeout(deadline);
        reveal(true, true);
      }, fallback);
      if (!stop) fallback();
    } catch {
      if (!disposed && !settled) fallback();
    }
  }
  void prepare();
  return () => {
    disposed = true;
    clearTimeout(deadline);
    stop?.();
  };
}
