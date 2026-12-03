import { useEffect, useRef, useState } from 'react';
import type { PlaceWithCandidates } from '@invite/shared';
import { api, ApiError } from '../api.js';
import { Button } from '../components/Button.js';
import { GlassButton } from '../components/GlassButton.js';
import { PlaceThumb } from '../components/PlaceThumb.js';
import { envelopeCover, envelopeNotes } from '../lib/places.js';
import { haptic } from '../telegram.js';
import { springPress } from '../lib/spring-press.js';
import '../styles/envelope-ready.css';

type Props = {
  chosen: PlaceWithCandidates[];
  notes: Record<string, string>;
  captions: Record<string, string>;
  hostNote: string;
  onCancel(): void;
  sendingUnavailable?: string;
  previewLink?: string;
};

export function EnvelopeReady({ chosen, notes, captions, hostNote, onCancel, sendingUnavailable, previewLink }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const request = useRef<Promise<string> | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copying, setCopying] = useState(false);
  const [closing, setClosing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const copyLabel = copied ? 'Link copied' : 'Copy Link';
  const { place, src: coverSrc } = envelopeCover(chosen);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    const opener = document.activeElement;
    document.body.style.overflow = 'hidden';
    panel.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      clearTimeout(copyTimer.current);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  // Prepare once on entry so Copy Link writes during the user's click, including in iOS WebViews.
  // Keep the promise across StrictMode's effect replay to avoid creating two envelopes.
  useEffect(() => {
    let active = true;
    if (previewLink) {
      setLink(previewLink);
      setError(null);
      return;
    }
    if (sendingUnavailable || !chosen.length) {
      setError(sendingUnavailable ? null : 'Choose a place to create an envelope.');
      return;
    }
    setError(null);
    request.current ??= api.createEnvelope(chosen.map(item => item.id), hostNote.trim() || null,
      envelopeNotes(chosen, notes), captions).then(result => result.url);
    void request.current.then(url => { if (active) setLink(url); }).catch(err => {
      if (active) setError(err instanceof ApiError ? err.message : 'Could not create the link. Please try again.');
    });
    return () => { active = false; };
  }, [attempt, chosen, notes, captions, hostNote, sendingUnavailable, previewLink]);

  async function copy() {
    if (!link || copying) return;
    setCopying(true);
    setError(null);
    let success = false;
    try {
      await navigator.clipboard.writeText(link);
      success = true;
    } catch {
      const field = document.createElement('textarea');
      field.value = link;
      field.readOnly = true;
      field.style.cssText = 'position:fixed;opacity:0';
      panel.current?.append(field);
      field.select();
      try { success = document.execCommand('copy'); } catch { /* Show a selectable link below. */ }
      field.remove();
    }
    setCopying(false);
    if (success) {
      setCopied(true);
      haptic('success');
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2200);
    } else {
      setError('Could not copy automatically. Select the link below to copy it.');
    }
  }

  const requestBack = () => {
    if (closing) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) onCancel();
    else setClosing(true);
  };

  return <div ref={panel} className={`envelope-ready${closing ? ' envelope-ready--closing' : ''}`}
    role="dialog" aria-modal="true" aria-label="Envelope is ready" tabIndex={-1}
    onAnimationEnd={event => {
      if (event.target !== event.currentTarget) return;
      if (closing && event.animationName === 'envelope-ready-out') onCancel();
    }} onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); requestBack(); }
      if (event.key !== 'Tab') return;
      const controls = panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input');
      const first = controls?.[0];
      const last = controls?.[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        event.preventDefault(); last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first?.focus();
      }
    }}>
    <Button iconOnly size="small" className="envelope-ready__back invite-button--corner-rim" aria-label="Back to places" disabled={closing} onClick={requestBack}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m14 5-7 7 7 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </Button>
    <div className="envelope-ready__content">
      <div className="envelope-ready__art">
        <h1 className="envelope-ready__title" aria-label="Envelope is ready">
          <svg viewBox="0 0 380 100" width="380" height="100" aria-hidden="true">
            {/* Separate outline and fill so WebKit cannot paint a glyph's stroke over its neighbour. */}
            <text x="190" y="74" fontSize="64" letterSpacing="0" wordSpacing="8" textAnchor="middle" fill="none" stroke="#f8f7ed" strokeWidth="16" strokeLinejoin="round">Envelope</text>
            <text x="190" y="74" fontSize="64" letterSpacing="0" wordSpacing="8" textAnchor="middle">Envelope</text>
          </svg>
        </h1>
        {place && <div className="envelope-ready__card" aria-hidden="true">
          <PlaceThumb src={coverSrc} name={place.name} seed={place.id} size="lg" priority />
        </div>}
        <svg className="envelope-ready__second-line" viewBox="0 0 380 100" width="380" height="100" aria-hidden="true">
          <text x="190" y="74" fontSize="64" letterSpacing="0" wordSpacing="8" textAnchor="middle" fill="none" stroke="#f8f7ed" strokeWidth="16" strokeLinejoin="round">is ready</text>
          <text x="190" y="74" fontSize="64" letterSpacing="0" wordSpacing="8" textAnchor="middle">is ready</text>
        </svg>
      </div>
      {error && <div className="envelope-ready__error" role="alert">
        <p>{error}</p>
        {link ? <input aria-label="Envelope link" value={link} readOnly onFocus={event => event.target.select()} />
          : !sendingUnavailable && <Button onClick={() => { request.current = null; setAttempt(value => value + 1); }}>Try again</Button>}
      </div>}
    </div>
    <div className="envelope-ready__footer">
      <GlassButton className="envelope-ready__copy places-feed__envelope-surface glass-button--frost" disabled={!link || copying}
        aria-label={copyLabel} aria-busy={!link && !error || copying} onClick={(event) => {
          void springPress(event.currentTarget);
          void copy();
        }}>
        <span className="envelope-ready__copy-labels" aria-hidden="true">
          <span className="envelope-ready__copy-label" data-active={!copied}>Copy Link</span>
          <span className="envelope-ready__copy-label" data-active={copied}>Link copied</span>
        </span>
      </GlassButton>
      <span className="envelope-ready__status" role="status" aria-live="polite">{copied ? 'Link copied to clipboard' : ''}</span>
    </div>
  </div>;
}
