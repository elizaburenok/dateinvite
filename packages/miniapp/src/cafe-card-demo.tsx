import { createRoot } from 'react-dom/client';
import { LibraryStack } from './components/LibraryStack.js';
import photo from './assets/places-feed/preview-first.jpg';
import '@invite/shared/styles/tokens.css';
import '@invite/shared/styles/base.css';
import '@invite/shared/styles/theme-dark.css';
import './styles/app.css';
import './styles/home.css';
import './styles/cafe-card-demo.css';

/** Preserve the original Café artwork, size and motion as a separate recording canvas. */
function CafeCardDemo() {
  return <main className="cafe-card-demo" aria-label="Анимация карточки Café">
    <span className="home__saved-stack">
      <LibraryStack place={{ id: 'cafe-demo', name: 'Café', photo_url: photo }} label="Café" pinkLabel animated />
    </span>
  </main>;
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');
createRoot(root).render(<CafeCardDemo />);
