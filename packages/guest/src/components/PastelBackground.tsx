import textureUrl from '../assets/pastel-background.webp';
import '../styles/pastel-background.css';

/** Static Figma artwork: no WebGL startup or continuous animation. */
export function PastelBackground() {
  return <div className="pastel-background" aria-hidden="true">
    <img src={textureUrl} alt="" width={1920} height={1491}
      loading="eager" fetchPriority="high" decoding="async" />
  </div>;
}
