export const LOOKS = [
  { id: 'glass', label: 'Стекло' },
  { id: 'milk', label: 'Молочный' },
  { id: 'rose', label: 'Розовый' },
] as const;
export type GuestLook = typeof LOOKS[number]['id'];
export function lookFromSearch(search: string): GuestLook {
  const look = new URLSearchParams(search).get('look');
  return LOOKS.find(item => item.id === look)?.id ?? 'glass';
}

/** Preview controls stay outside the recipient's normal invitation. */
export function StylePicker({ look, onChange, onReset }: {
  look: GuestLook;
  onChange(look: GuestLook): void;
  onReset(): void;
}) {
  return <nav className="guest-style-picker" aria-label="Варианты оформления">
    {LOOKS.map((item, index) => <button key={item.id} type="button"
      aria-pressed={item.id === look} onClick={() => onChange(item.id)}>
      <span aria-hidden="true">0{index + 1}</span> {item.label}
    </button>)}
    <button type="button" className="guest-style-picker__reset" aria-label="Начать сначала" onClick={onReset}>↺</button>
  </nav>;
}
