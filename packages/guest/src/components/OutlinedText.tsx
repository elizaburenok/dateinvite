import { useLayoutEffect, useRef, useState } from 'react';
import '../styles/outlined-text.css';

/** The cream SVG contour from the sender's EnvelopeReady title, at live text sizes. */
export function OutlinedText({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [layout, setLayout] = useState<{ lines: string[]; width: number; lineHeight: number; baseline: number; stroke: number } | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    let disposed = false;
    const measure = () => {
      if (disposed) return;
      const width = element.clientWidth;
      if (!width) return;
      const style = getComputedStyle(element);
      const size = parseFloat(style.fontSize);
      const context = document.createElement('canvas').getContext('2d');
      if (!context) return;
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      context.letterSpacing = style.letterSpacing;
      const stroke = size * 0.65;
      const lineHeight = parseFloat(style.lineHeight) || size * 1.1;
      const lines: string[] = [];
      let line = '';
      for (const word of text.trim().split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (context.measureText(next).width <= width - stroke) { line = next; continue; }
        if (line) lines.push(line);
        line = '';
        for (const char of Array.from(word)) {
          if (line && context.measureText(line + char).width > width - stroke) {
            lines.push(line);
            line = '';
          }
          line += char;
        }
      }
      if (line) lines.push(line);
      const metrics = context.measureText('Mg');
      const baseline = (lineHeight - metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2 + metrics.actualBoundingBoxAscent;
      setLayout({ lines, width, lineHeight, baseline, stroke });
    };
    measure();
    void document.fonts.ready.then(measure);
    document.fonts.addEventListener('loadingdone', measure);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => { disposed = true; observer.disconnect(); document.fonts.removeEventListener('loadingdone', measure); };
  }, [text]);

  return <span ref={ref} className="outlined-text">
    <span className="visually-hidden">{text}</span>
    {layout && <svg className="outlined-text__art" width="100%" height={layout.lines.length * layout.lineHeight}
      viewBox={`0 0 ${layout.width} ${layout.lines.length * layout.lineHeight}`} aria-hidden="true">
      <g className="outlined-text__contour" fill="#f8f7ed" stroke="#f8f7ed" strokeWidth={layout.stroke} strokeLinejoin="round" paintOrder="stroke fill">
        {layout.lines.map((line, index) => <text key={index} x={layout.width / 2} y={layout.baseline + index * layout.lineHeight}>{line}</text>)}
      </g>
      <g fill="currentColor">
        {layout.lines.map((line, index) => <text key={index} x={layout.width / 2} y={layout.baseline + index * layout.lineHeight}>{line}</text>)}
      </g>
    </svg>}
  </span>;
}
