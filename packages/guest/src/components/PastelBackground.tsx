import { useEffect, useRef, useState } from 'react';
import textureUrl from '../assets/pastel-background.webp';
import { preparePastelBackground } from '../lib/prepare-pastel-background.js';
import { usePrefersReducedMotion } from './envelope/usePrefersReducedMotion.js';
import '../styles/pastel-background.css';

/** Prepare offscreen, then reveal the complete background in one render. */
export function PastelBackground({ paused = false, onReady }: { paused?: boolean; onReady?: () => void }) {
  const image = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const readyCallback = useRef(onReady);
  readyCallback.current = onReady;
  const [decoded, setDecoded] = useState(false);
  const [available, setAvailable] = useState(false);
  const [ready, setReady] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const poster = image.current;
    const surface = canvas.current;
    if (!poster || !surface) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    return preparePastelBackground(poster, surface,
      !paused && !reducedMotion && !connection?.saveData,
      (animated, imageDecoded) => {
        setDecoded(imageDecoded);
        setAvailable(animated);
        setReady(true);
        readyCallback.current?.();
      });
  }, [paused, reducedMotion]);

  return <div className="pastel-background" data-ready={ready || undefined} aria-hidden="true">
    <img ref={image} src={textureUrl} alt="" width={1920} height={1491}
      loading="eager" fetchPriority="high" decoding="async" data-decoded={decoded || undefined} />
    <canvas ref={canvas} data-ready={available && !paused && !reducedMotion || undefined} />
  </div>;
}
