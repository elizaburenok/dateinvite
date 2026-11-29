import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { PlaceWithCandidates } from '@invite/shared';
import '@invite/shared/styles/tokens.css';
import '@invite/shared/styles/base.css';
import '@invite/shared/styles/theme-dark.css';
import './styles/app.css';
import { EnvelopeReady } from './screens/EnvelopeReady';
import { Home } from './screens/Home';
import { api } from './api';
import photo from './assets/places-feed/preview-first.jpg';
// Local visual preview: no envelope is sent to the application server.
api.createEnvelope = async () => ({ url: 'https://example.com/i/preview', token: 'preview' }) as Awaited<ReturnType<typeof api.createEnvelope>>;
const place: PlaceWithCandidates = {
  id: 'preview', name: 'Cafe', photo_url: photo, photos: [photo], note: null,
  address: '', district: null, category: null, tags: [], lat: null, lng: null,
  maps_url: null, rating: null, hours: null, source: 'manual',
  enrichment_status: 'resolved', created_at: '', candidates: [],
};
function Preview() {
  const [ready, setReady] = useState(true);
  return <div className={ready ? 'app app--composing' : 'app'}>
    <div inert={ready}><Home latestPlace={place} onCreateEnvelope={() => setReady(true)} onOpenLibrary={() => setReady(true)} /></div>
    {ready && <EnvelopeReady chosen={[place]} notes={{}} captions={{}} hostNote="" onCancel={() => setReady(false)} />}
  </div>;
}
createRoot(document.getElementById('root')!).render(<Preview />);
