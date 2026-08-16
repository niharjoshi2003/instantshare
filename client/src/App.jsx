import React, { useCallback, useEffect, useState } from 'react';
import useSocket from './hooks/useSocket.js';
import RoomJoin from './components/RoomJoin.jsx';
import Room from './components/Room.jsx';
import Landing from './components/Marketing/Landing.jsx';

/**
 * Two surfaces:
 *   - "marketing"  → public landing page
 *   - "app"        → the actual room flow (RoomJoin → Room)
 * Persisted via the `?app=1` query string so refresh keeps you in the app.
 */
function readInitialView() {
  if (typeof window === 'undefined') return 'marketing';
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('app') === '1' ? 'app' : 'marketing';
  } catch {
    return 'marketing';
  }
}

function setQueryParam(view) {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (view === 'app') {
    url.searchParams.set('app', '1');
  } else {
    url.searchParams.delete('app');
  }
  window.history.replaceState({}, '', url);
}

export default function App() {
  const [view, setView] = useState(readInitialView);
  const s = useSocket();

  useEffect(() => {
    setQueryParam(view);
  }, [view]);

  // Browser back/forward keeps us in sync
  useEffect(() => {
    const onPop = () => setView(readInitialView());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const launchApp = useCallback(() => {
    setView('app');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const backToMarketing = useCallback(() => {
    if (s.roomCode) {
      s.leaveRoom();
    }
    setView('marketing');
  }, [s]);

  if (view === 'marketing') {
    return <Landing onLaunch={launchApp} />;
  }

  // A refresh or a dropped link resumes the room from the stored session token,
  // so hold the screen briefly instead of flashing the join form.
  if (!s.roomCode && s.resuming) {
    return <ResumingScreen waking={s.waking} />;
  }

  if (!s.roomCode) {
    return (
      <RoomJoin
        connected={s.connected}
        waking={s.waking}
        codeWords={s.codeWords}
        limits={s.limits}
        onCreate={s.createRoom}
        onJoin={s.joinRoom}
        error={s.error}
        clearError={s.clearError}
        onBack={backToMarketing}
      />
    );
  }

  return (
    <Room
      socket={s.socket}
      roomCode={s.roomCode}
      label={s.label}
      peerStatus={s.peerStatus}
      peerGraceUntil={s.peerGraceUntil}
      history={s.history}
      sendShareRequest={s.sendShareRequest}
      sendFile={s.sendFile}
      cancelTransfer={s.cancelTransfer}
      limits={s.limits}
      fetchPayload={s.fetchPayload}
      leaveRoom={s.leaveRoom}
      latency={s.latency}
      sessionStart={s.sessionStart}
      logs={s.logs}
      connected={s.connected}
      waking={s.waking}
    />
  );
}

function ResumingScreen({ waking }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-ink px-6">
      <div className="font-mono text-center">
        <div className="flex items-center justify-center gap-1.5 mb-4">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-2 w-2 rounded-full bg-cyan shadow-glow-cyan-soft animate-pulseDot"
              style={{ animationDelay: `${i * 160}ms` }}
            />
          ))}
        </div>
        <p className="text-text-primary text-sm">restoring session…</p>
        <p className="text-text-dim text-[11px] mt-2">
          {waking
            ? '// server is waking up, this can take a minute'
            : '// reclaiming your room'}
        </p>
      </div>
    </div>
  );
}
