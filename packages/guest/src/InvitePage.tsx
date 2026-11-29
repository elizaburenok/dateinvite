import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { animatePhotoFrom, readPhotoPosition } from './lib/photo-transition.js';
import type { AnswerResponse, InviteResponse } from '@invite/shared';
import { AnswerError } from './api.js';
import { LensFilter } from './components/LensFilter.js';
import { NoteComposer } from './components/NoteComposer.js';
import { SelectedPlace } from './components/SelectedPlace.js';
import { RecipientFeed } from './components/RecipientFeed.js';
import { PlaceCard } from './components/PlaceCard.js';
import { Envelope, useEnvelopeOpening } from './components/envelope/Envelope.js';
import { Pile, usePileReveal } from './components/pile/Pile.js';
import { usePrefersReducedMotion } from './components/envelope/usePrefersReducedMotion.js';
import { InvitationIntro } from './components/InvitationIntro.js';
import type { Entry } from './entry.js';
import './styles/envelope-scene.css';
import './styles/guest-envelope.css';

function ReplyHeading({ measuring = false }: { measuring?: boolean }) {
  return (
    <header className="done" aria-hidden={measuring || undefined} data-measuring={measuring || undefined}>
      <h1 className="done__lettering">
        <span className="done__first">Great choice!</span><br />
        <span className="done__second">See you soon</span>
      </h1>
    </header>
  );
}

interface InvitePageProps {
  invite: InviteResponse;
  /** Общая сцена конверта; прежние варианты входа доступны по URL. */
  entry: Entry;
  previewPlaceId?: string | null;
  /** Отправку внедряет App: у демо-режима она своя, без бэкенда. */
  onSubmit(chosenPlaceId: string, message: string | null): Promise<AnswerResponse>;
  onUpdate(invite: InviteResponse): void;
}

export function InvitePage({ invite, entry, onSubmit, onUpdate, previewPlaceId }: InvitePageProps) {
  const answered = invite.answer !== null;
  const expired = invite.status === 'expired';
  const readOnly = answered || expired;
  const reducedMotion = usePrefersReducedMotion();

  const [selected, setSelected] = useState<string | null>(invite.answer?.chosen_place_id ?? (invite.places.some(place => place.id === previewPlaceId) ? previewPlaceId! : null));
  const selectedPlace = invite.places.find((place) => place.id === selected);
  // Note необязательна: пустую отправка превращает в null. Готовые фразы,
  // которыми она набирается в один тап, живут в самом поле (NoteComposer).
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const page = useRef<HTMLElement>(null);
  const photoAnimation = useRef<Animation | undefined>(undefined);

  useEffect(() => () => photoAnimation.current?.cancel(), []);
  useEffect(() => {
    if (reducedMotion) photoAnimation.current?.cancel();
  }, [reducedMotion]);

  // Истёкшее приглашение и просьбу не анимировать открываем сразу: в первом
  // случае распечатывать нечего, во втором человек попросил не двигать интерфейс.
  //
  // Хук у каждого входа свой, и зовут их оба: условных хуков не бывает. Тот, что
  // сейчас не выбран, получает autoOpen и сразу садится в 'open' — он не держит
  // таймеров и ничего не считает, пока его не позовут.
  const skip = readOnly || reducedMotion;
  const modern = entry === 'scene';
  const envelope = useEnvelopeOpening(entry !== 'envelope' || skip, invite.places.length);
  const pile = usePileReveal(entry !== 'pile' || skip);
  const [cardState, setCardState] = useState<'sealed' | 'dealing' | 'open'>(readOnly ? 'open' : 'sealed');
  const revealCard = useCallback(() => setCardState('dealing'), []);
  const finishCard = useCallback(() => setCardState('open'), []);
  const { state, open } = modern
    ? { state: 'open' as const, open: () => {} }
    : entry === 'card'
    ? { state: cardState, open: revealCard }
    : entry === 'envelope' ? envelope : pile;
  const introVisible = entry === 'card' && cardState !== 'open' && !readOnly;
  const sceneVariant = entry === 'card' ? 'pile' : entry;

  useEffect(() => {
    if (entry !== 'card' || cardState !== 'open' || readOnly) return;
    document.querySelector<HTMLElement>('.recipient-feed')?.focus({ preventScroll: true });
  }, [entry, cardState, readOnly]);
  function close() {
    if (sending) return;
    changeSelection(null);
  }

  function changeSelection(id: string | null) {
    const feedPhoto = (placeId: string | null) => placeId
      ? page.current?.querySelector<HTMLElement>(`[data-place-id="${CSS.escape(placeId)}"] .recipient-feed__photo`)
      : null;
    const source = id ? feedPhoto(id) : page.current?.querySelector<HTMLElement>('.selected-place__photo');
    // Capture an interrupted animation before cancelling it to avoid a jump.
    const from = modern && !reducedMotion && source ? readPhotoPosition(source) : null;
    photoAnimation.current?.cancel();
    const previous = selected;
    flushSync(() => {
      setSelected(id);
      setError(null);
    });
    const destination = id ? page.current?.querySelector<HTMLElement>('.selected-place__photo') : feedPhoto(previous);
    photoAnimation.current = from && destination ? animatePhotoFrom(destination, from) : undefined;
  }

  useEffect(() => {
    if (!selected && returnFocus.current) {
      returnFocus.current.focus({ preventScroll: true });
      returnFocus.current = null;
    }
  }, [selected]);

  // Повторный клик по уже выбранному месту снимает выбор — тогда нижняя панель
  // прячется, и можно передумать, не выбирая другую карточку.
  function toggle(id: string) {
    if (selected === id) {
      close();
      return;
    }
    returnFocus.current = document.activeElement as HTMLElement | null;
    changeSelection(id);
  }

  async function submit(revealAt: Promise<void>): Promise<boolean> {
    if (!selected || sending) return false;
    setSending(true);
    setError(null);
    try {
      const answer = await onSubmit(selected, message.trim() || null);
      await revealAt;
      onUpdate({ ...invite, status: 'answered', answer });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    } catch (err) {
      setError(err instanceof AnswerError ? err.message : 'Could not send your reply');
      return false;
    } finally {
      setSending(false);
    }
  }

  if (answered) {
    return (
      <main className="page">
        <ReplyHeading />
        <p className="attribution">Place data © OpenStreetMap contributors</p>
      </main>
    );
  }

  // Голый экран: до тапа на кучке не видно ничего, кроме неё самой.
  //
  // Признак снимается в момент тапа, но раскладку он больше не меняет: шапка и
  // подпись скрыты видимостью, а место занимают всегда (разбор в invite.css).
  // Прыжка по вертикали в первый кадр после нажатия поэтому нет — прятать под
  // замутнение или уводить в середину роста больше нечего.
  //
  // Шапка при этом появляется по-прежнему вместе с ростом: её проявление ждёт
  // своей очереди задержкой (--pile-lead в invite.css), а не этим признаком.
  const bare = entry === 'pile' && state === 'sealed';

  // Просмотр places сразу открывает ответ; выбор подтверждается его отправкой.
  const picking = selected !== null && !readOnly;

  return (
    <>
      <main
        ref={page}
        className={modern ? "page guest-envelope envelope-scene" : "page"}
        data-place-count={invite.places.length}
        style={modern ? { "--preview-items": Math.min(invite.places.length, 4) } as React.CSSProperties : undefined}
        data-variant={sceneVariant}
        data-entry-covered={(introVisible && cardState === 'sealed') || undefined}
        inert={introVisible}
        data-bare={bare || undefined}
        data-picking={picking || undefined}
        data-browsing={!picking && (state === 'dealing' || state === 'open') || undefined}
      >
        <LensFilter />
        {picking && <ReplyHeading measuring />}

        {!modern && <header className="hero" />}
        {bare && (!new URLSearchParams(window.location.search).get('caption') ||
          new URLSearchParams(window.location.search).get('caption') === 'top-left-text') && (
          <div className="page-invitation">
            <p className="page-invitation__lead">I’d love to<br />meet up</p>
            <p className="page-invitation__detail">There are a few places to choose from</p>
          </div>
        )}

        <section
          className="reveal"
          data-state={state}
          data-variant={sceneVariant}
          /*
           * Размер колоды нужен самой сцене, а не только колоде: по нему кучка
           * считает свою высоту в уменьшенном виде и ставит мишень с глифом ровно
           * на верхнюю карточку. Колода объявляет его же у себя — она умеет
           * работать и вне этой сцены.
           */
          style={{ '--n': Math.max(1, invite.places.length) } as React.CSSProperties}
        >
          <div className={modern || state === 'open' || state === 'dealing' ? 'guest-envelope__feed' : undefined} hidden={picking}>
            {entry === 'envelope' ? (
              <Envelope state={state} onOpen={open} />
            ) : (
              // Кучка живёт ровно свой такт — до конца дымки, — и уходит, не
              // дожидаясь конца роста.
              //
              // Раньше она досиживала до 'open', и это стоило верхней карточке
              // отдельного, ни с чем не связанного вздрагивания в самом конце.
              // Виден там уже не блюр: к концу такта и замутнение, и пелена, и
              // мишень стоят на нуле. Виден снос слоя. Замутнение — backdrop-filter
              // (.pile__haze), а он и с нулевым радиусом снимает подложку в
              // отдельную поверхность; убирается слой — карточка растеризуется
              // заново. Пока это происходило после роста, рябь приходилась на
              // остановившуюся картинку, где её ни с чем не спутать.
              //
              // Теперь тот же снос приходится на границу тактов: движение только
              // начинается, и прятать его больше ни во что не нужно.
              entry === 'pile' && (state === 'sealed' || state === 'unsealing') && <Pile state={state} onOpen={open} />
            )}
            {modern || state === 'open' || state === 'dealing' ? (
              <RecipientFeed places={invite.places} active={!picking}
                readOnly={readOnly} onSelect={toggle} />
            ) : entry === 'pile' && invite.places[0] && (
              <div className="guest-pile-cover" aria-hidden="true" inert>
                <PlaceCard place={invite.places[0]} selected={false} readOnly onSelect={toggle} />
              </div>
            )}
          </div>

          {picking && selectedPlace && (
            <SelectedPlace
              place={selectedPlace}
              appStyle={modern}
              sending={sending}
              onBack={close}
            />
          )}

        {/* Отправка ответа подтверждает выбранное место одним действием. */}
          {!readOnly && (
            <NoteComposer
              value={message}
              open={picking}
              sending={sending}
              error={error}
              onChange={setMessage}
              onSubmit={submit}
            />
          )}
        </section>

        {modern && expired && !picking && <footer className="guest-envelope__footer">
          <p>This invitation has expired</p>
        </footer>}
        <p className="attribution">Place data © OpenStreetMap contributors</p>

      </main>
    {introVisible && <InvitationIntro onReveal={revealCard} onFinish={finishCard} />}
    </>
  );
}
