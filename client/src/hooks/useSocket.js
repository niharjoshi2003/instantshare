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

export default function useSocket() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [roomCode, setRoomCode] = useState(null);
  const [label, setLabel] = useState(null);
  const [peerConnected, setPeerConnected] = useState(false);
  const [peerEverConnected, setPeerEverConnected] = useState(false);
  const [history, setHistory] = useState([]);
  const [incomingRequest, setIncomingRequest] = useState(null);
  const [requestQueue, setRequestQueue] = useState([]);
  const [error, setError] = useState(null);
  const [peerLeft, setPeerLeft] = useState(false);
  const [latency, setLatency] = useState(null);
  const [sessionStart, setSessionStart] = useState(null);
  const [logs, setLogs] = useState([]);

  const log = useCallback((level, message) => {
    setLogs((l) => {
      const next = [
        ...l,
        { id: `${Date.now()}-${Math.random()}`, ts: Date.now(), level, message }
      ];
      return next.length > MAX_LOG ? next.slice(-MAX_LOG) : next;
    });
  }, []);

  useEffect(() => {
    if (!SERVER_URL) {
      log(
        'error',
        'VITE_SERVER_URL is not configured. Set it to your Socket.io server URL (e.g. https://your-app.onrender.com) at build time.'
      );
      return undefined;
    }

    const socket = io(SERVER_URL, {
      autoConnect: true,
      transports: ['websocket', 'polling']
    });
    socketRef.current = socket;

    log('info', `dial ${SERVER_URL}`);

    socket.on('connect', () => {
      setConnected(true);
      log('ok', `socket connected · id=${socket.id.slice(0, 8)}`);
    });
    socket.on('disconnect', (reason) => {
      setConnected(false);
      setLatency(null);
      log('warn', `socket disconnected · ${reason}`);
    });
    socket.on('connect_error', (err) => {
      log('err', `connect_error: ${err.message}`);
    });

    socket.on('room:joined', ({ roomCode, label, peers }) => {
      setRoomCode(roomCode);
      setLabel(label);
      setError(null);
      setPeerLeft(false);
      setSessionStart(Date.now());
      const otherExists = peers.some((p) => p.label !== label);
      setPeerConnected(otherExists);
      if (otherExists) setPeerEverConnected(true);
      log('ok', `joined room "${roomCode}" as peer ${label}`);
      if (otherExists) log('ok', 'peer already present');
    });

    socket.on('session:history', ({ history }) => {
      setHistory(history || []);
    });

    socket.on('room:peer_joined', ({ label }) => {
      setPeerConnected(true);
      setPeerEverConnected(true);
      setPeerLeft(false);
      log('ok', `peer ${label || ''} joined`);
    });

    socket.on('room:peer_left', ({ label }) => {
      setPeerConnected(false);
      setPeerLeft(true);
      setIncomingRequest(null);
      setRequestQueue([]);
      setHistory((h) =>
        h.map((it) =>
          it.status === 'pending'
            ? { ...it, status: 'cancelled' }
            : it.status === 'accepted'
            ? { ...it, status: 'failed' }
            : it
        )
      );
      log('warn', `peer ${label || ''} left · session ended`);
    });

    socket.on('room:error', ({ message }) => {
      setError(message);
      log('err', `room error: ${message}`);
    });

    socket.on('share:incoming', ({ transferItem }) => {
      setHistory((h) => {
        if (h.find((t) => t.id === transferItem.id)) return h;
        return [...h, { ...transferItem, payload: null }];
      });
      setRequestQueue((q) => [...q, transferItem]);
      const tag =
        transferItem.type === 'file'
          ? `file ${transferItem.filename}`
          : `text ${transferItem.filesize || 0}b`;
      log('rx', `incoming · ${tag}`);
    });

    socket.on('share:accepted', ({ transferId }) => {
      setHistory((h) =>
        h.map((it) => (it.id === transferId ? { ...it, status: 'accepted' } : it))
      );
      log('ok', `accepted · ${transferId.slice(0, 8)}`);
    });

    socket.on('share:declined', ({ transferId }) => {
      setHistory((h) =>
        h.map((it) => (it.id === transferId ? { ...it, status: 'declined' } : it))
      );
      log('warn', `declined · ${transferId.slice(0, 8)}`);
    });

    socket.on('share:delivered', ({ transferItem }) => {
      setHistory((h) =>
        h.map((it) =>
          it.id === transferItem.id
            ? {
                ...it,
                status: 'delivered',
                payload: transferItem.payload != null ? transferItem.payload : it.payload
              }
            : it
        )
      );
      log('ok', `delivered · ${transferItem.id.slice(0, 8)}`);
    });

    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Latency ping every 3s
  useEffect(() => {
    if (!connected) return;
    const tick = () => {
      const s = socketRef.current;
      if (!s || !s.connected) return;
      const t0 = performance.now();
      s.timeout(2000).emit('ping:rtt', () => {
        // Server may not implement; fallback uses io's engine ping below.
      });
      // Use engine.io's measured ping where available
      try {
        const ms = s.io?.engine?.pingTimeout && s.io?.engine?.lastPing
          ? Math.round(performance.now() - s.io.engine.lastPing)
          : Math.round(performance.now() - t0);
        if (Number.isFinite(ms) && ms >= 0 && ms < 10000) setLatency(ms);
      } catch {
        /* ignore */
      }
    };
    tick();
    const id = setInterval(tick, 3000);
    return () => clearInterval(id);
  }, [connected]);

  // Process queued share requests one at a time
  useEffect(() => {
    if (!incomingRequest && requestQueue.length > 0) {
      setIncomingRequest(requestQueue[0]);
      setRequestQueue((q) => q.slice(1));
    }
  }, [incomingRequest, requestQueue]);

  // Emit room:leave on tab close
  useEffect(() => {
    const handler = () => {
      if (socketRef.current && socketRef.current.connected) {
        socketRef.current.emit('room:leave');
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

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
      setHistory((h) => [...h, { ...transferItem, status: 'pending' }]);
      const tag =
        transferItem.type === 'file'
          ? `file ${transferItem.filename}`
          : `text ${transferItem.filesize || 0}b`;
      log('tx', `share:request · ${tag}`);
      socketRef.current?.emit('share:request', { transferItem });
    },
    [log]
  );

  const acceptTransfer = useCallback(
    (transferId) => {
      socketRef.current?.emit('share:accept', { transferId });
      setIncomingRequest(null);
      log('tx', `share:accept · ${transferId.slice(0, 8)}`);
    },
    [log]
  );

  const declineTransfer = useCallback(
    (transferId) => {
      socketRef.current?.emit('share:decline', { transferId });
      setHistory((h) =>
        h.map((it) => (it.id === transferId ? { ...it, status: 'declined' } : it))
      );
      setIncomingRequest(null);
      log('tx', `share:decline · ${transferId.slice(0, 8)}`);
    },
    [log]
  );

  const leaveRoom = useCallback(() => {
    socketRef.current?.emit('room:leave');
    log('info', 'left room');
    setRoomCode(null);
    setLabel(null);
    setPeerConnected(false);
    setPeerEverConnected(false);
    setPeerLeft(false);
    setHistory([]);
    setIncomingRequest(null);
    setRequestQueue([]);
    setError(null);
    setSessionStart(null);
  }, [log]);

  const clearError = useCallback(() => setError(null), []);

  return {
    socket: socketRef.current,
    connected,
    roomCode,
    label,
    peerConnected,
    peerEverConnected,
    peerLeft,
    history,
    incomingRequest,
    error,
    latency,
    sessionStart,
    logs,
    createRoom,
    joinRoom,
    sendShareRequest,
    acceptTransfer,
    declineTransfer,
    leaveRoom,
    clearError
  };
}
