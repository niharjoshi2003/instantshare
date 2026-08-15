import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

// In production (e.g. Vercel) the Socket.io server lives on a separate host
// (Render/Railway/Fly.io etc.) and MUST be provided via VITE_SERVER_URL at build time.
// In local dev we fall back to the local server on :3001.
const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ||
  (typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3001'
    : undefined);

const MAX_LOG = 200;
const SESSION_KEY = 'instantshare:session';

// Free hosts cold-start; surface that instead of looking broken.
const WAKING_AFTER_MS = 3000;
// Don't hold the UI on the restore screen forever if the server is unreachable.
const RESUME_GIVE_UP_MS = 10000;

function readStoredSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && parsed.roomCode && parsed.token ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredSession(session) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* storage unavailable — sessions just won't survive a refresh */
  }
}

function clearStoredSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export default function useSocket() {
  const socketRef = useRef(null);
  const sessionRef = useRef(readStoredSession());

  const [connected, setConnected] = useState(false);
  const [waking, setWaking] = useState(false);
  const [resuming, setResuming] = useState(() => Boolean(sessionRef.current));
  const [roomCode, setRoomCode] = useState(null);
  const [label, setLabel] = useState(null);
  const [peerStatus, setPeerStatus] = useState('none'); // none | online | reconnecting | left
  const [peerGraceUntil, setPeerGraceUntil] = useState(null);
  const [peerEverConnected, setPeerEverConnected] = useState(false);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState(null);
  const [latency, setLatency] = useState(null);
  const [sessionStart, setSessionStart] = useState(null);
  const [logs, setLogs] = useState([]);
  const [codeWords, setCodeWords] = useState({ adjectives: [], nouns: [] });

  const log = useCallback((level, message) => {
    setLogs((l) => {
      const next = [
        ...l,
        { id: `${Date.now()}-${Math.random()}`, ts: Date.now(), level, message }
      ];
      return next.length > MAX_LOG ? next.slice(-MAX_LOG) : next;
    });
  }, []);

  const resetRoomState = useCallback(() => {
    setRoomCode(null);
    setLabel(null);
    setPeerStatus('none');
    setPeerGraceUntil(null);
    setPeerEverConnected(false);
    setHistory([]);
    setSessionStart(null);
  }, []);

  useEffect(() => {
    if (!SERVER_URL) {
      log(
        'error',
        'VITE_SERVER_URL is not configured. Set it to your Socket.io server URL (e.g. https://your-app.onrender.com) at build time.'
      );
      setResuming(false);
      return undefined;
    }

    const socket = io(SERVER_URL, {
      autoConnect: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
      randomizationFactor: 0.5,
      timeout: 20000
    });
    socketRef.current = socket;

    log('info', `dial ${SERVER_URL}`);

    socket.on('connect', () => {
      setConnected(true);
      setWaking(false);
      log(
        'ok',
        `socket connected · id=${socket.id.slice(0, 8)}${
          socket.recovered ? ' · recovered' : ''
        }`
      );

      // Reclaim the room slot: covers dropped links, sleep and page refreshes.
      const stored = sessionRef.current;
      if (stored) {
        log('info', `resuming session "${stored.roomCode}"…`);
        socket.emit('room:rejoin', stored);
      }
    });

    socket.on('disconnect', (reason) => {
      setConnected(false);
      setLatency(null);
      log('warn', `socket disconnected · ${reason}`);
      // The server closed us out deliberately; nothing to reconnect to.
      if (reason === 'io server disconnect') socket.connect();
    });

    socket.on('connect_error', (err) => {
      log('err', `connect_error: ${err.message}`);
    });

    socket.on('server:shutdown', ({ message }) => {
      log('warn', `server: ${message || 'restarting'}`);
    });

    socket.on('server:hello', ({ codeWords }) => {
      if (codeWords?.adjectives?.length) setCodeWords(codeWords);
    });

    socket.on('room:joined', ({ roomCode, label, token, peers, resumed }) => {
      sessionRef.current = { roomCode, token };
      writeStoredSession(sessionRef.current);

      setRoomCode(roomCode);
      setLabel(label);
      setError(null);
      setResuming(false);
      setSessionStart((prev) => (resumed && prev ? prev : Date.now()));

      const other = (peers || []).find((p) => p.label !== label);
      if (other) {
        setPeerEverConnected(true);
        setPeerStatus(other.status === 'online' ? 'online' : 'reconnecting');
      } else {
        setPeerStatus('none');
      }

      log(
        'ok',
        `${resumed ? 'resumed' : 'joined'} room "${roomCode}" as peer ${label}`
      );
      if (other) log('ok', `peer ${other.label} ${other.status}`);
    });

    socket.on('session:history', ({ history: incoming }) => {
      // Payloads arrive stripped; keep anything we already hold locally.
      setHistory((prev) => {
        const byId = new Map(prev.map((i) => [i.id, i]));
        return (incoming || []).map((item) => {
          const local = byId.get(item.id);
          return local && item.payload == null && local.payload != null
            ? { ...item, payload: local.payload }
            : item;
        });
      });
    });

    socket.on('room:peer_joined', ({ label }) => {
      setPeerStatus('online');
      setPeerGraceUntil(null);
      setPeerEverConnected(true);
      log('ok', `peer ${label || ''} joined`);
    });

    socket.on('room:peer_reconnected', ({ label }) => {
      setPeerStatus('online');
      setPeerGraceUntil(null);
      log('ok', `peer ${label || ''} reconnected`);
    });

    socket.on('room:peer_disconnected', ({ label, graceMs }) => {
      setPeerStatus('reconnecting');
      setPeerEverConnected(true);
      setPeerGraceUntil(Date.now() + (graceMs || 0));
      log('warn', `peer ${label || ''} dropped · waiting ${Math.round((graceMs || 0) / 1000)}s`);
    });

    socket.on('room:peer_left', ({ label }) => {
      setPeerStatus('left');
      setPeerGraceUntil(null);
      setHistory((h) =>
        h.map((it) =>
          it.status === 'pending' || it.status === 'queued'
            ? { ...it, status: 'failed' }
            : it
        )
      );
      log('warn', `peer ${label || ''} left · session ended`);
    });

    socket.on('room:error', ({ message, code }) => {
      setError(message);
      log('err', `room error: ${message}`);
      if (code === 'SESSION_EXPIRED' || code === 'SESSION_TAKEN_OVER') {
        sessionRef.current = null;
        clearStoredSession();
        resetRoomState();
        setResuming(false);
      }
    });

    socket.on('share:delivered', ({ transferItem }) => {
      setHistory((h) => {
        const existing = h.find((t) => t.id === transferItem.id);
        if (existing) {
          return h.map((it) =>
            it.id === transferItem.id
              ? {
                  ...it,
                  ...transferItem,
                  status: 'delivered',
                  payload:
                    transferItem.payload != null ? transferItem.payload : it.payload
                }
              : it
          );
        }
        return [...h, { ...transferItem, status: 'delivered' }];
      });
      const tag =
        transferItem.type === 'file'
          ? `file ${transferItem.filename}`
          : `text ${transferItem.filesize || 0}b`;
      log('ok', `delivered · ${tag}`);
    });

    socket.on('share:status', ({ ids, status }) => {
      if (!Array.isArray(ids) || !status) return;
      setHistory((h) =>
        h.map((it) => (ids.includes(it.id) ? { ...it, status } : it))
      );
      log(status === 'failed' ? 'err' : 'info', `${ids.length} transfer(s) ${status}`);
    });

    socket.on('share:expired', ({ ids }) => {
      if (!Array.isArray(ids)) return;
      setHistory((h) =>
        h.map((it) =>
          ids.includes(it.id)
            ? { ...it, hasPayload: false, payloadExpired: true }
            : it
        )
      );
      log('warn', `${ids.length} payload(s) evicted from server memory`);
    });

    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Surface slow first connects (free hosts spin down when idle).
  useEffect(() => {
    if (connected) {
      setWaking(false);
      return undefined;
    }
    const id = setTimeout(() => setWaking(true), WAKING_AFTER_MS);
    return () => clearTimeout(id);
  }, [connected]);

  // Don't strand the UI on the restore screen if the server never answers.
  useEffect(() => {
    if (!resuming) return undefined;
    const id = setTimeout(() => setResuming(false), RESUME_GIVE_UP_MS);
    return () => clearTimeout(id);
  }, [resuming]);

  // A sleeping laptop wakes with a dead socket; reconnect on the first sign of
  // life rather than waiting out the backoff delay.
  useEffect(() => {
    const nudge = () => {
      const s = socketRef.current;
      if (s && !s.connected) s.connect();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') nudge();
    };
    window.addEventListener('online', nudge);
    window.addEventListener('focus', nudge);
    window.addEventListener('pageshow', nudge);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', nudge);
      window.removeEventListener('focus', nudge);
      window.removeEventListener('pageshow', nudge);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Round-trip latency, measured against a real server ack.
  useEffect(() => {
    if (!connected) return undefined;
    let cancelled = false;
    const tick = () => {
      const s = socketRef.current;
      if (!s || !s.connected) return;
      const t0 = performance.now();
      s.timeout(5000).emit('ping:rtt', (err) => {
        if (cancelled || err) return;
        setLatency(Math.round(performance.now() - t0));
      });
    };
    tick();
    const id = setInterval(tick, 5000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [connected]);

  const createRoom = useCallback(() => {
    setError(null);
    log('info', 'creating room…');
    socketRef.current?.emit('room:create', {});
  }, [log]);

  const joinRoom = useCallback(
    (code) => {
      setError(null);
      log('info', `joining "${code}"…`);
      socketRef.current?.emit('room:join', { roomCode: code });
    },
    [log]
  );

  const sendShareRequest = useCallback(
    (transferItem) => {
      setHistory((h) => [
        ...h,
        { ...transferItem, senderLabel: label, status: 'pending' }
      ]);
      const tag =
        transferItem.type === 'file'
          ? `file ${transferItem.filename}`
          : `text ${transferItem.filesize || 0}b`;
      log('tx', `share:request · ${tag}`);
      socketRef.current?.emit('share:request', { transferItem });
    },
    [label, log]
  );

  // History travels without payloads; pull the bytes only when asked for.
  const fetchPayload = useCallback((itemId) => {
    return new Promise((resolve, reject) => {
      const s = socketRef.current;
      if (!s || !s.connected) {
        reject(new Error('Not connected'));
        return;
      }
      s.timeout(60000).emit('share:fetch', { itemId }, (err, res) => {
        if (err) {
          reject(new Error('Timed out'));
          return;
        }
        if (!res || res.error || res.payload == null) {
          reject(new Error(res?.error || 'Payload unavailable'));
          return;
        }
        setHistory((h) =>
          h.map((it) => (it.id === itemId ? { ...it, payload: res.payload } : it))
        );
        resolve(res.payload);
      });
    });
  }, []);

  const leaveRoom = useCallback(() => {
    socketRef.current?.emit('room:leave');
    sessionRef.current = null;
    clearStoredSession();
    log('info', 'left room');
    resetRoomState();
    setError(null);
  }, [log, resetRoomState]);

  const clearError = useCallback(() => setError(null), []);

  return {
    socket: socketRef.current,
    connected,
    waking,
    resuming,
    roomCode,
    label,
    peerStatus,
    peerGraceUntil,
    peerConnected: peerStatus === 'online',
    peerLeft: peerStatus === 'left',
    peerEverConnected,
    history,
    error,
    latency,
    sessionStart,
    logs,
    codeWords,
    createRoom,
    joinRoom,
    sendShareRequest,
    fetchPayload,
    leaveRoom,
    clearError
  };
}
