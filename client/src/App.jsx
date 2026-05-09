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

  if (!s.roomCode) {
    return (
      <RoomJoin
        connected={s.connected}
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
      peerConnected={s.peerConnected}
      peerEverConnected={s.peerEverConnected}
      peerLeft={s.peerLeft}
      history={s.history}
      sendShareRequest={s.sendShareRequest}
      leaveRoom={s.leaveRoom}
      latency={s.latency}
      sessionStart={s.sessionStart}
      logs={s.logs}
      connected={s.connected}
    />
  );
}
