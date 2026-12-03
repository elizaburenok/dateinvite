import { useRef, useState } from 'react';
import type { PlaceWithCandidates } from '@invite/shared';
import { LibraryStack } from '../components/LibraryStack.js';
import { homePhotos } from '../lib/home-photos.js';
import { GlassButton } from '../components/GlassButton.js';
import fallbackPhoto from '../assets/places-feed/preview-first.jpg';
import '../styles/home.css';
import { springPress } from '../lib/spring-press.js';

interface HomeProps {
  placesDemo?: boolean;
  latestPlace: PlaceWithCandidates | null;
  previousPlace?: PlaceWithCandidates | null;
  places?: PlaceWithCandidates[];
  onCreateEnvelope(): void;
  onOpenLibrary(): void;
}

/** Live saved-place photo and the existing library/invitation entry points. */
export function Home({ placesDemo = false, latestPlace, previousPlace = null, places, onCreateEnvelope, onOpenLibrary }: HomeProps) {
  const opening = useRef(false);
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const photos = homePhotos(places ?? [latestPlace, previousPlace].filter((place): place is PlaceWithCandidates => Boolean(place)));
  const photo = [...photos, fallbackPhoto].find(url => !failedPhotos.includes(url));
  const originalPlace = (place: PlaceWithCandidates | null) => place
    ? { ...place, photo_url: homePhotos([place])[0] ?? null }
    : null;
  return (
    <main className={`home${placesDemo ? ' home--places-demo' : ''}`}>
      <section className="home__photo-card" aria-label="Places and invitations">
        <div className="home__photo" aria-hidden="true">
          {photo && <img key={photo} className="thumb thumb--lg" src={photo} alt=""
            onError={() => setFailedPhotos(current => [...current, photo])} />}
        </div>
        <button className="home__saved-places home__library-sheet glass-button glass-button--frost" type="button"
          onClick={async (event) => {
            if (!placesDemo) return onOpenLibrary();
            if (opening.current) return;
            opening.current = true;
            await springPress(event.currentTarget);
            onOpenLibrary();
            opening.current = false;
          }} aria-label={placesDemo ? 'Create envelope' : 'Open place library'} aria-haspopup="dialog">
          {!placesDemo && <span className="home__saved-stack">
            <LibraryStack place={originalPlace(latestPlace)} previousPlace={originalPlace(previousPlace)} label="Café" pinkLabel />
          </span>}
          <span className="glass-button__label">{placesDemo ? 'Create envelope' : 'My places'}</span>
        </button>
        {!placesDemo && <GlassButton className="home__invitation-action glass-button--frost" onClick={onCreateEnvelope}>
          Create envelope
        </GlassButton>}
      </section>
    </main>
  );
}
