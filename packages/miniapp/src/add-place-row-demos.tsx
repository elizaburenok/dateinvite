import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@invite/shared/styles/tokens.css';
import '@invite/shared/styles/base.css';
import './styles/add-place-row-demos.css';
import firstPhoto from './assets/places-feed/preview-first.jpg';
import secondPhoto from './assets/places-feed/preview-second.png';
import thirdPhoto from './assets/place-previews/moscow-terrace.png';

const options = [
  { title: 'Строка списка', detail: 'Прозрачная карточка размером с фото места, плюс по центру.' },
  { title: 'Стеклянная кнопка', detail: 'Отдельное действие в стиле основной кнопки приложения.' },
  { title: 'Светлая плашка', detail: 'Текст слева, круглый плюс справа — заметно, но спокойно.' },
] as const;

const initialPlaces = [
  { name: 'Kooperative Chorny', address: '5 Lyalin Lane', image: firstPhoto },
  { name: 'Atelier de tartelettes', address: '5 Lyalin Lane', image: secondPhoto },
  ...Array.from({ length: 8 }, (_, index) => ({
    name: `Place ${index + 3}`,
    address: 'No address provided',
    image: [secondPhoto, thirdPhoto, firstPhoto][index % 3]!,
  })),
];

function Plus() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>;
}

function AddRow({ variant, onClick }: { variant: number; onClick: () => void }) {
  return <div className={`add-row-demo__fixed add-row-demo__fixed--${variant}`}>
    <button className="add-row-demo__add" type="button" onClick={onClick}>
      <span className="add-row-demo__plus"><Plus /></span>
      <span className="add-row-demo__add-label">Add place</span>
    </button>
  </div>;
}

function Preview({ variant }: { variant: number }) {
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [places, setPlaces] = useState(initialPlaces);
  const [tagged, setTagged] = useState(false);

  const addPlace = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setPlaces(current => [{ name: trimmed, address: 'No address provided', image: thirdPhoto }, ...current]);
    setName('');
    setFormOpen(false);
  };

  return <article className="add-row-demo__option">
    <div className="add-row-demo__caption">
      <span className="add-row-demo__number">0{variant + 1}</span>
      <div><h2>{options[variant]!.title}</h2><p>{options[variant]!.detail}</p></div>
    </div>
    <div className="add-row-demo__screen">
      <div className="add-row-demo__modal">
        <div className="add-row-demo__header">
          <strong>Saved places</strong>
          <button type="button" aria-label="Close preview" className="add-row-demo__close" onClick={() => setFormOpen(false)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
        </div>
        <div className="add-row-demo__tags">
          <button type="button" aria-pressed={tagged} onClick={() => setTagged(current => !current)}>
            Tag <span className="add-row-demo__chevron" aria-hidden="true" />
          </button>
        </div>
        <AddRow variant={variant} onClick={() => setFormOpen(true)} />
        <ul className="add-row-demo__list" aria-label="Saved places">
          {places.map((place, index) => <li key={`${place.name}-${index}`}>
            <button type="button" className="add-row-demo__place" onClick={() => {}}>
              <img src={place.image} alt="" />
              <span><strong>{place.name}</strong><small>{place.address}</small></span>
            </button>
          </li>)}
        </ul>
        <div className="add-row-demo__bottom"><button type="button">Select places</button></div>
        {formOpen && <div className="add-row-demo__form-backdrop">
          <form className="add-row-demo__form" onSubmit={(event) => { event.preventDefault(); addPlace(); }}>
            <button className="add-row-demo__form-close" type="button" onClick={() => setFormOpen(false)} aria-label="Close form">×</button>
            <h3>Add place</h3>
            <label htmlFor={`place-name-${variant}`}>Place name</label>
            <input id={`place-name-${variant}`} value={name} onChange={(event) => setName(event.target.value)} autoFocus placeholder="Name" />
            <button className="add-row-demo__save" type="submit">Save place</button>
          </form>
        </div>}
      </div>
    </div>
  </article>;
}

function App() {
  return <main className="add-row-demo">
    <header className="add-row-demo__intro">
      <span>Saved places · demo</span>
      <h1>Новая строка для добавления места</h1>
      <p>Три варианта в контексте экрана. Строка остаётся на месте, пока список прокручивается. Плюс открывает пробную форму.</p>
    </header>
    <div className="add-row-demo__grid">{options.map((option, index) => <Preview key={option.title} variant={index} />)}</div>
  </main>;
}

createRoot(document.getElementById('root')!).render(<App />);
