import type { GuestPlace } from '@invite/shared';
import { PhotoFrame } from './PhotoFrame.js';
import { SelectedPlaceHeading } from './SelectedPlaceHeading.js';
import { OutlinedText } from './OutlinedText.js';
import backCircleUrl from '../assets/back-circle.svg';

interface SelectedPlaceProps {
  place: GuestPlace;
  sending: boolean;
  appStyle?: boolean;
  onBack(): void;
}

export function SelectedPlace({ place, sending, onBack, appStyle }: SelectedPlaceProps) {
  return (
    <section className="selected-place" aria-label={place.name}>
      <button type="button" className="selected-place__back" onClick={onBack}
        disabled={sending} aria-label="Back to all places">
        <img src={backCircleUrl} width="44" height="44" alt="" aria-hidden="true" />
      </button>
      {appStyle ? <header className="selected-place__heading selected-place__heading--app">
        <h1><OutlinedText text={place.name} /></h1>
        {(place.address || place.district) && <p><OutlinedText text={place.address || place.district || ''} /></p>}
      </header> : <SelectedPlaceHeading name={place.name} address={place.address || place.district} />}
      <div className="selected-place__card">
        <div className="selected-place__photo"
          style={appStyle ? { viewTransitionName: 'selected-place-photo' } : undefined}>
          <PhotoFrame key={place.id} photos={place.photos.slice(0, 1)} alt={place.name}
            seed={place.id} category={place.category} />
        </div>
        {place.note && (
          <div className="selected-place__caption"
            style={appStyle ? { viewTransitionName: 'selected-place-caption' } : undefined}>
            <h2>Note from Eliza</h2>
            <p>{place.note}</p>
          </div>
        )}
      </div>
    </section>
  );
}
