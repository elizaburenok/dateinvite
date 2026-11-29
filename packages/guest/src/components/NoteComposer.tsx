import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from './envelope/usePrefersReducedMotion.js';
import sendUrl from '../assets/selected-send.svg';
import { flyPlane } from './planeFlight.js';
import { isDemo } from '../demo/fixture.js';

/** The design's prompt leads the existing rotating reply examples. */
const EXAMPLES = ['Let’s go there!', 'Sounds great! See you at seven', 'Looking forward to it. Can I bring a friend?'];

interface NoteComposerProps {
  value: string;
  /** Панель появляется вместе с выбором places: до него отправлять нечего. */
  open: boolean;
  sending: boolean;
  error: string | null;
  onChange(value: string): void;
  onSubmit(revealAt: Promise<void>): Promise<boolean>;
}

/** Reply and confirm the place in one step. The typewriter is only a hint;
 * its text is never included in the submitted value. */
export function NoteComposer({
  value,
  open,
  sending,
  error,
  onChange,
  onSubmit,
}: NoteComposerProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const example = useRef<HTMLSpanElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  const icon = useRef<HTMLImageElement>(null);
  const submitting = useRef(false);
  const [departing, setDeparting] = useState(false);

  async function send() {
    if (sending || submitting.current) return;
    submitting.current = true;
    setDeparting(true);
    let flight: ReturnType<typeof flyPlane> | undefined;
    let plane: HTMLImageElement | undefined;
    const lastLine = icon.current?.closest('.page')?.querySelector('.done[data-measuring] span');
    if (!reducedMotion && icon.current && lastLine) {
      plane = document.createElement('img');
      plane.src = sendUrl;
      plane.className = 'reply-plane';
      plane.alt = '';
      plane.setAttribute('aria-hidden', 'true');
      document.body.append(plane);
      flight = flyPlane(plane, icon.current.getBoundingClientRect(), lastLine.getBoundingClientRect());
    }
    const revealAt = flight?.revealAt ?? Promise.resolve();
    const sent = await onSubmit(revealAt);
    if (sent) {
      flight?.leave();
    } else {
      flight?.cancel();
      plane?.remove();
      submitting.current = false;
      setDeparting(false);
    }
  }

  const [focused, setFocused] = useState(false);
  const [pressedStyle, setPressedStyle] = useState<'design' | 'warm' | 'rose' | 'ink'>('design');
  const showPressedDemo = isDemo() && new URLSearchParams(window.location.search).has('pressedDemo');
  const showKeyboardPreview = isDemo() && new URLSearchParams(window.location.search).has('keyboardPreview');
  // Что сейчас «напечатано» в примере. Пустая строка — поле выглядит пустым.
  const [ghost, setGhost] = useState('');

  // Пример крутится, только пока писать ещё не начали и поле не тронули: после
  // фокуса за курсор отвечает браузер, с первой буквой подсказывать нечего.
  const showExample = open && !focused && value === '';

  // Поле растёт под текст. Высоту сбрасываем перед замером: scrollHeight у
  // растянутого поля равен его же высоте, и без сброса оно умеет только расти.
  //
  // useLayoutEffect, а не useEffect: замер и запись высоты обязаны попасть в тот
  // же кадр, что и новый текст, иначе на длинной строке видно, как поле
  // догоняет её отдельным движением.
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    const resize = () => {
      el.style.height = '0px';
      el.style.height = `${Math.max(el.scrollHeight, example.current?.offsetHeight ?? 0)}px`;
    };
    resize();
    // Refit wrapped text when the viewport changes, including after typing.
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      resize();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [value, ghost, showExample]);

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const form = field.current?.closest('form');
    if (!open || !viewport || !form) return;
    const fitKeyboard = () => {
      // Anchor to the visible bottom directly. iOS can include the home-indicator
      // inset in innerHeight but not in the fixed-position containing block;
      // subtracting from innerHeight then applying bottom counts that inset twice.
      const bottom = viewport.height + viewport.offsetTop;
      form.style.setProperty('--visible-viewport-bottom', `${bottom}px`);
      form.style.setProperty('--visible-viewport-height', `${viewport.height}px`);
      const keyboardOpen = focused && viewport.scale === 1
        && document.documentElement.clientHeight - viewport.height > 120;
      form.toggleAttribute('data-keyboard-open', keyboardOpen);
    };
    fitKeyboard();
    viewport.addEventListener('resize', fitKeyboard);
    viewport.addEventListener('scroll', fitKeyboard);
    window.addEventListener('resize', fitKeyboard);
    return () => {
      viewport.removeEventListener('resize', fitKeyboard);
      viewport.removeEventListener('scroll', fitKeyboard);
      window.removeEventListener('resize', fitKeyboard);
      form.style.removeProperty('--visible-viewport-bottom');
      form.style.removeProperty('--visible-viewport-height');
      form.removeAttribute('data-keyboard-open');
    };
  }, [open, focused]);

  // Печатная машинка. Один рекурсивный таймер вместо интервала: паузы между
  // буквой, концом фразы и её стиранием разной длины, интервалом их не свести.
  //
  // Просьбу не анимировать выполняем буквально — не печатаем, а показываем
  // первый пример целиком: подсказка остаётся, движения нет.
  useEffect(() => {
    if (!showExample) {
      setGhost('');
      return;
    }
    if (reducedMotion) {
      setGhost(EXAMPLES[0] ?? '');
      return;
    }

    let phrase = 0;
    let char = 0;
    let deleting = false;
    let timer: number;

    const tick = () => {
      const full = EXAMPLES[phrase] ?? '';
      char += deleting ? -1 : 1;
      setGhost(full.slice(0, char));

      let delay = deleting ? 30 : 55;
      if (!deleting && char === full.length) {
        // Фраза набрана — держим её, чтобы успели прочитать, потом стираем.
        deleting = true;
        delay = 1800;
      } else if (deleting && char === 0) {
        // Стёрли — короткая пауза на пустом поле и следующая фраза по кругу.
        deleting = false;
        phrase = (phrase + 1) % EXAMPLES.length;
        delay = 500;
      }

      timer = window.setTimeout(tick, delay);
    };

    timer = window.setTimeout(tick, 650);
    return () => window.clearTimeout(timer);
  }, [showExample, reducedMotion]);

  return (
    <>
    {showPressedDemo && open && (
      <div className="note-pressed-demo" role="group" aria-label="Field outline options">
        {([
          ['design', 'Design'],
          ['warm', '#F2F2C3'],
          ['rose', 'Pink'],
          ['ink', 'Graphite'],
        ] as const).map(([style, label]) => (
          <button
            key={style}
            type="button"
            aria-pressed={pressedStyle === style}
            onClick={() => {
              setPressedStyle(style);
              field.current?.focus();
            }}
          >{label}</button>
        ))}
      </div>
    )}
    <form
      className={`note${open ? ' note--open' : ''}${showKeyboardPreview && focused ? ' note--keyboard-preview' : ''}`}
      data-pressed-style={pressedStyle}
      data-departing={departing || undefined}
      inert={!open}
      aria-hidden={!open || undefined}
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <label className="visually-hidden" htmlFor="guest-message">
        Note to the host
      </label>
      {/* Поле подписано скрытым label для экранного диктора. */}

      {/* Обёртка держит пример: он лежит поверх начала строки, а не в потоке,
          поэтому высоту поля (её задаёт текст) не трогает. */}
      <div className="note__input">
        {/* Пример с курсором на конце. Печатается только пока поле пустое и не
            в фокусе; курсор — часть примера, поэтому всегда стоит вплотную к
            последней букве, а не в стороне. aria-hidden: для голоса поле
            подписано настоящим <label>, а бегущий текст читать вслух незачем. */}
        {showExample && (
          <span ref={example} className="note__ghost" aria-hidden="true">
            {ghost}
            <span className="note__caret" />
          </span>
        )}

        <textarea
          id="guest-message"
          ref={field}
          className="note__field"
          rows={1}
          maxLength={500}
          enterKeyHint="send"
          // Плейсхолдер нужен только для фокуса на пустом поле: до фокуса его
          // закрывает пример, а показывать оба разом — двойная подсказка.
          placeholder={focused ? 'Write something…' : undefined}
          value={value}
          disabled={sending}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(event) => onChange(event.target.value)}
          // У <textarea> Enter — это перенос строки, и форма его не ловит. Здесь
          // заметка в одну-две строки, поэтому Enter отправляет, а перенос — по
          // Shift+Enter, как в мессенджерах, откуда на эту страницу и приходят.
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            void send();
          }}
        />
      </div>

      <button type="submit" className="note__send" disabled={sending || departing}
        data-departing={departing || undefined}
        aria-label={sending ? 'Sending…' : 'Send reply'} aria-busy={sending}>
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
          <filter id="note-send-thin">
            <feMorphology in="SourceAlpha" operator="erode" radius="0.2" />
          </filter>
        </svg>
        <img ref={icon} src={sendUrl} width="24" height="24" alt="" aria-hidden="true" />
      </button>

      {error && <p className="note__error" role="alert">{error}</p>}
    </form>
    {showKeyboardPreview && open && focused && (
      <div className="keyboard-preview" aria-hidden="true">
        <div className="keyboard-preview__toolbar"><span>‹</span><span>English (US)</span><span>🎙</span></div>
        {['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map((row, index) => (
          <div className="keyboard-preview__row" key={row}>
            {index === 2 && <span className="keyboard-preview__key keyboard-preview__key--control">⇧</span>}
            {[...row].map((key) => <span className="keyboard-preview__key" key={key}>{key}</span>)}
            {index === 2 && <span className="keyboard-preview__key keyboard-preview__key--control">⌫</span>}
          </div>
        ))}
        <div className="keyboard-preview__row">
          <span className="keyboard-preview__key keyboard-preview__key--control">123</span>
          <span className="keyboard-preview__key keyboard-preview__key--control">☺</span>
          <span className="keyboard-preview__key keyboard-preview__key--space">space</span>
          <span className="keyboard-preview__key keyboard-preview__key--action">send</span>
        </div>
        <div className="keyboard-preview__home" />
      </div>
    )}
    </>
  );
}
