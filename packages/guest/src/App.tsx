import { useEffect, useState } from 'react';
import type { InviteResponse } from '@invite/shared';
import { fetchInvite, sendAnswer, tokenFromLocation, type LoadState } from './api.js';
import { InvitePage } from './InvitePage.js';
import { StylePicker, lookFromSearch, type GuestLook } from './components/StylePicker.js';
import './styles/guest-looks.css';
import { PastelBackground } from './components/PastelBackground.js';
import { WaxSeal } from './components/WaxSeal.js';
import { DEMO_INVITE, isDemo } from './demo/fixture.js';
import { entryFromLocation } from './entry.js';

function Message({ title, text }: { title: string; text: string }) {
  return (
    <main className="page page--center">
      <div className="notice">
        <WaxSeal size={52} />
        <h1 className="notice__title">{title}</h1>
        <p className="notice__text">{text}</p>
      </div>
    </main>
  );
}

export function App() {
  const token = tokenFromLocation();
  const demo = isDemo();
  const entry = entryFromLocation();
  const [look, setLook] = useState(() => lookFromSearch(window.location.search));
  const [backgroundReady, setBackgroundReady] = useState(false);
  const showStyles = demo && new URLSearchParams(window.location.search).has('styles');
  const previewPlaceId = demo ? new URLSearchParams(window.location.search).get('place') : null;
  function changeLook(next: GuestLook) {
    if (next !== look) setBackgroundReady(false);
    setLook(next);
    const url = new URL(window.location.href);
    url.searchParams.set('look', next);
    window.history.replaceState(null, '', url);
  }
  const [state, setState] = useState<LoadState>(
    demo ? { kind: 'ready', invite: DEMO_INVITE } : { kind: 'loading' },
  );
  // Сброс сценария — инструмент для примерки, а не часть гостевого пути: в
  // демо-режиме ответ живёт только в состоянии страницы, и вернуть его к началу
  // можно, не трогая бэкенд. У настоящего приглашения ответ лежит на сервере —
  // там кнопке нечего сбрасывать, и гостю она не нужна, поэтому её нет.
  //
  // resetKey перемонтирует InvitePage целиком: заодно с ответом обнуляются и
  // выбор с заметкой, и внутренние хуки входа (конверт/кучка), так что анимация
  // проигрывается с первого кадра — ровно «с самого начала».
  const [resetKey, setResetKey] = useState(0);
  function resetScenario() {
    setState({ kind: 'ready', invite: DEMO_INVITE });
    setResetKey((n) => n + 1);
    window.scrollTo({ top: 0 });
  }
  useEffect(() => {
    if (demo) return;
    if (!token) {
      setState({ kind: 'not_found' });
      return;
    }
    let cancelled = false;
    fetchInvite(token).then((result) => {
      if (!cancelled) setState(result);
    });
    return () => {
      cancelled = true;
    };
  }, [token, demo]);

  // Keep a neutral surface until the data and complete background are ready.
  if (state.kind === 'loading') {
    return entry === 'scene'
      ? <div className="guest-experience" data-look={look} aria-busy="true" />
      : <main className="page page--center" />;
  }

  if (state.kind === 'not_found') {
    return (
      <Message
        title="Invitation not found"
        text="The link may be incomplete. Ask the sender to share it again."
      />
    );
  }

  if (state.kind === 'error') {
    return <Message title="Could not open" text={state.message} />;
  }

  return (
    <div className={entry === 'scene' ? 'guest-experience' : undefined}
      aria-busy={entry === 'scene' && look === 'glass' && !backgroundReady || undefined}
      data-look={entry === 'scene' ? look : undefined} data-style-preview={showStyles || undefined}>
      {entry === 'scene' && look === 'glass' && <PastelBackground
        paused={state.invite.answer !== null} onReady={() => setBackgroundReady(true)} />}
      {(entry !== 'scene' || look !== 'glass' || backgroundReady) && <InvitePage
        key={resetKey}
        invite={state.invite}
        entry={entry}
        previewPlaceId={resetKey === 0 ? previewPlaceId : null}
        onSubmit={demo ? answerLocally : (placeId, message) => sendAnswer(token!, placeId, message)}
        onUpdate={updateInvite(setState)}
      />}
      {showStyles && <StylePicker look={look} onChange={changeLook} onReset={resetScenario} />}
    </div>
  );
}

/** В демо-режиме бэкенда нет, но экран «ответ отправлен» посмотреть надо. */
async function answerLocally(chosenPlaceId: string, message: string | null) {
  return { chosen_place_id: chosenPlaceId, message, answered_at: new Date().toISOString() };
}

/** Ответ гостя меняет конверт локально — перезагружать страницу незачем. */
function updateInvite(setState: (next: LoadState) => void) {
  return (invite: InviteResponse) => setState({ kind: 'ready', invite });
}
