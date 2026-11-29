import { useLayoutEffect, useRef } from 'react';
import type { GuestPlace } from '@invite/shared';
import { useSmoothWheelScroll } from '../../../miniapp/src/hooks/useSmoothWheelScroll.js';
import { usePrefersReducedMotion } from './envelope/usePrefersReducedMotion.js';
import { PhotoFrame } from './PhotoFrame.js';
import { OutlinedText } from './OutlinedText.js';
import '../styles/recipient-feed.css';

const cardSpring = {
  responseMs: 85,
  restScale: .94,
  focusGain: .085,
  edgeCompression: .035,
  frequency: 13,
  damping: .60,
};
const maxTiltDegrees = 2.5;

function placeTilts(places: GuestPlace[]): number[] {
  const tilts = places.map(({ id }) => {
    let hash = 2166136261;
    for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    const magnitude = .8 + ((hash >>> 8) % 18) / 10;
    return (hash & 1 ? 1 : -1) * magnitude;
  });
  // A short invitation still needs cards leaning in both directions.
  if (tilts.length > 1 && tilts.every(tilt => Math.sign(tilt) === Math.sign(tilts[0]!))) {
    tilts[tilts.length - 1]! *= -1;
  }
  return tilts;
}

export function RecipientFeed({ places, active, readOnly, transitionPlaceId, onSelect }: {
  places: GuestPlace[];
  active: boolean;
  readOnly: boolean;
  transitionPlaceId?: string | null;
  onSelect(id: string): void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  useSmoothWheelScroll(viewport, active, places, cardSpring.responseMs);

  useLayoutEffect(() => {
    const list = viewport.current;
    if (!list || !active || reduced) return;
    const cards = Array.from(list.querySelectorAll<HTMLElement>('.recipient-feed__place'));
    let centers: number[] = [];
    let halfHeight = 0;
    let frame = 0;
    let previous = 0;
    const tilts = placeTilts(places);
    const springs = cards.map(() => ({ scale: cardSpring.restScale, scaleVelocity: 0, tilt: 0, tiltVelocity: 0 }));
    const tick = (time: number) => {
      const dt = Math.min((time - previous) / 1000, .032);
      previous = time;
      const center = list.scrollTop + halfHeight;
      const reveal = Math.min(1, Math.max(0, list.scrollTop) / Math.max(1, halfHeight * .2));
      let moving = false;
      cards.forEach((card, index) => {
        const distance = Math.min(1, Math.abs(centers[index]! - center) / halfHeight);
        const focus = (1 + Math.cos(distance * Math.PI)) / 2;
        const edgeCompression = cardSpring.edgeCompression * (1 - focus);
        const goal = cardSpring.restScale + cardSpring.focusGain * focus * reveal - edgeCompression;
        const tiltGoal = tilts[index]! * (.7 + .3 * focus);
        const spring = springs[index]!;
        // Two small integration steps keep the same damping on slower displays.
        for (let step = 0; step < 2; step++) {
          const acceleration = cardSpring.frequency ** 2 * (goal - spring.scale)
            - 2 * cardSpring.damping * cardSpring.frequency * spring.scaleVelocity;
          const tiltAcceleration = cardSpring.frequency ** 2 * (tiltGoal - spring.tilt)
            - 2 * cardSpring.damping * cardSpring.frequency * spring.tiltVelocity;
          spring.scaleVelocity += acceleration * dt / 2;
          spring.scale += spring.scaleVelocity * dt / 2;
          spring.tiltVelocity += tiltAcceleration * dt / 2;
          spring.tilt += spring.tiltVelocity * dt / 2;
        }
        if (Math.abs(goal - spring.scale) < .0001 && Math.abs(spring.scaleVelocity) < .001) {
          spring.scale = goal;
          spring.scaleVelocity = 0;
        } else moving = true;
        if (Math.abs(tiltGoal - spring.tilt) < .001 && Math.abs(spring.tiltVelocity) < .01) {
          spring.tilt = tiltGoal;
          spring.tiltVelocity = 0;
        } else moving = true;
        card.style.setProperty('--card-scale', spring.scale.toFixed(5));
        const visibleTilt = Math.max(-maxTiltDegrees, Math.min(maxTiltDegrees, spring.tilt));
        card.style.setProperty('--card-tilt', `${visibleTilt.toFixed(3)}deg`);
      });
      frame = moving ? requestAnimationFrame(tick) : 0;
    };
    const update = () => {
      if (frame || !halfHeight) return;
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const measure = () => {
      halfHeight = list.clientHeight / 2;
      centers = cards.map(card => card.offsetTop + card.offsetHeight / 2);
      update();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    cards.forEach(card => observer.observe(card));
    measure();
    list.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', update);
      cancelAnimationFrame(frame);
      cards.forEach(card => {
        card.style.removeProperty('--card-scale');
        card.style.removeProperty('--card-tilt');
      });
    };
  }, [places, active, reduced]);

  return <div ref={viewport} className="recipient-feed" tabIndex={0} role="region" aria-label="Choose a place"
    style={{ '--rest-scale': cardSpring.restScale } as React.CSSProperties}>
    <ul className="recipient-feed__list">
      {places.map(place => <li key={place.id} className="recipient-feed__row">
        <div className="recipient-feed__place">
          <div className="recipient-feed__photo"
            style={transitionPlaceId === place.id ? { viewTransitionName: 'selected-place-photo' } : undefined}>
            <PhotoFrame photos={place.photos.slice(0, 1)} alt={place.name} seed={place.id} category={place.category} />
          </div>
          <h2 className="recipient-feed__name"><OutlinedText text={place.name} /></h2>
          {!readOnly && <button type="button" className="recipient-feed__choose" aria-label={`Choose ${place.name}`}
            onClick={() => onSelect(place.id)} />}
        </div>
      </li>)}
    </ul>
  </div>;
}
