import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Copy,
  CheckCheck,
  LogOut,
  Terminal as TerminalIcon,
  Hash
} from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import DropZone from './DropZone.jsx';
import SessionHistory from './SessionHistory.jsx';
import EventLog from './EventLog.jsx';
import PeerWire from './ui/PeerWire.jsx';
import MeshGradient from './ui/MeshGradient.jsx';
import Scanlines from './ui/Scanlines.jsx';

function formatUptime(ms) {
  if (!ms || ms < 0) return '00:00';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

const BURST_MS = 1200;

export default function Room({
  socket,
  roomCode,
  label,
  peerStatus,
  history,
  sendShareRequest,
  sendFile,
  cancelTransfer,
  limits,
  fetchPayload,
  leaveRoom,
  latency,
  sessionStart,
  logs,
  connected,
  waking,
  peerGraceUntil
}) {
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [showLog, setShowLog] = useState(false);
  const [burst, setBurst] = useState(null);
  const seenIds = useRef(new Set());
  const codeRef = useRef(null);
  const focusedCode = useRef(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Detect new transfers and pulse the wire in the right direction
  useEffect(() => {
    if (!history || history.length === 0) return;
    const latest = history[history.length - 1];
    if (seenIds.current.has(latest.id)) return;
    seenIds.current.add(latest.id);
    if (latest.status === 'delivered' || latest.status === 'pending') {
      const dir = latest.senderLabel === label ? 'tx' : 'rx';
      setBurst(dir);
      const t = setTimeout(() => setBurst(null), BURST_MS);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [history, label]);

  const copyCode = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked — the code is still on screen to read */
    }
  }, [roomCode]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === '`') {
        e.preventDefault();
        setShowLog((v) => !v);
      } else if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        copyCode();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [copyCode]);

  // While you're waiting to be joined, the code is the only thing you need —
  // park focus on it so Enter copies without hunting for the mouse.
  useEffect(() => {
    if (focusedCode.current || peerStatus !== 'none' || !codeRef.current) return;
    focusedCode.current = true;
    codeRef.current.focus();
  }, [peerStatus]);

  const peerConnected = peerStatus === 'online';
  const peerReconnecting = peerStatus === 'reconnecting';
  const sessionEnded = peerStatus === 'left';
  const graceSeconds = peerGraceUntil
    ? Math.max(0, Math.ceil((peerGraceUntil - now) / 1000))
    : null;
  const uptime = sessionStart ? now - sessionStart : 0;
  const myShortId = socket?.id ? socket.id.slice(0, 7) : '—';

  const transferStats = useMemo(
    () =>
      history.reduce(
        (acc, it) => {
          if (it.senderLabel === label) acc.tx++;
          else acc.rx++;
          if (it.type === 'file' && it.filesize) acc.bytes += it.filesize;
          if (it.type === 'text' && it.filesize) acc.bytes += it.filesize;
          return acc;
        },
        { tx: 0, rx: 0, bytes: 0 }
      ),
    [history, label]
  );

  return (
    <div className="relative min-h-screen flex flex-col">
      <MeshGradient intensity="soft" className="opacity-50" />
      <Scanlines opacity={0.03} />

      {/* Top bar */}
      <header className="relative z-10 border-b border-border glass-strong">
        <div className="flex items-center justify-between px-4 lg:px-6 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Logo />
              <span className="font-display text-sm font-semibold tracking-tight">
                instant<span className="text-cyan text-glow-cyan">share</span>
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim border border-border rounded px-1.5 py-0.5">
                v1.1
              </span>
            </div>
            <span className="text-text-dim font-mono text-xs">/</span>

            {/* Room code pill */}
            <button
              ref={codeRef}
              onClick={copyCode}
              className="group flex items-center gap-2 px-2.5 py-1 bg-ink/60 border border-border rounded-btn hover:border-cyan/50 hover:shadow-glow-cyan-soft focus:outline-none focus-visible:border-cyan focus-visible:shadow-glow-cyan font-mono transition-all"
              title="Copy room code (C, or Enter while focused)"
            >
              <Hash className="h-3 w-3 text-cyan" />
              <span className="text-sm text-text-primary">{roomCode}</span>
              <span className="text-[10px] uppercase tracking-[0.2em] text-text-dim group-hover:text-cyan group-focus-visible:text-cyan transition-colors flex items-center gap-1">
                {copied ? (
                  <>
                    <CheckCheck className="h-3 w-3" /> copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> copy
                  </>
                )}
              </span>
            </button>

            {peerStatus === 'none' && (
              <span className="hidden md:inline font-mono text-[10px] uppercase tracking-[0.2em] text-text-dim">
                ← {copied ? 'copied · share it' : 'press enter to copy'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <StatusBadge peerStatus={peerStatus} graceSeconds={graceSeconds} />
            <button
              onClick={() => setShowLog((v) => !v)}
              className={`px-2 py-1 rounded-btn border font-mono text-[11px] uppercase tracking-[0.2em] transition-all ${
                showLog
                  ? 'bg-card border-cyan/50 text-cyan shadow-glow-cyan-soft'
                  : 'bg-ink/60 border-border text-text-dim hover:text-text-primary'
              }`}
              title="Toggle event log (`)"
            >
              <TerminalIcon className="h-3 w-3 inline -mt-0.5 mr-1" />
              log <kbd className="ml-1">`</kbd>
            </button>
            <button
              onClick={leaveRoom}
              className="px-2 py-1 rounded-btn border bg-ink/60 border-border text-text-dim hover:text-magenta hover:border-magenta/50 hover:shadow-glow-magenta-soft font-mono text-[11px] uppercase tracking-[0.2em] transition-all flex items-center gap-1"
            >
              <LogOut className="h-3 w-3" />
              leave
            </button>
          </div>
        </div>

        {/* Sub-bar: peer wire + metrics */}
        <div className="flex items-center gap-3 px-4 lg:px-6 py-2 border-t border-border bg-ink/40 overflow-x-auto">
          {/* You */}
          <div className="flex items-center gap-2 px-2.5 py-1 bg-card/50 border border-cyan/20 rounded-btn font-mono text-[11px] shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan shadow-glow-cyan-soft" />
            <span className="text-text-dim uppercase tracking-[0.2em]">peer</span>
            <span className="text-cyan">{label}</span>
            <span className="text-text-dim">·</span>
            <span className="text-text-dim">you</span>
            <span className="text-text-dim">·</span>
            <span className="text-text-dim">#{myShortId}</span>
          </div>

          {/* Wire */}
          <PeerWire connected={peerConnected} latency={latency} burst={burst} />

          {/* Other */}
          <div
            className={`flex items-center gap-2 px-2.5 py-1 bg-card/50 border rounded-btn font-mono text-[11px] shrink-0 ${
              peerConnected
                ? 'border-magenta/20'
                : peerReconnecting
                ? 'border-amber/40'
                : 'border-border opacity-60'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                peerConnected
                  ? 'bg-magenta shadow-glow-magenta-soft'
                  : peerReconnecting
                  ? 'bg-amber shadow-glow-amber-soft animate-pulseDot'
                  : 'bg-text-dim'
              }`}
            />
            <span className="text-text-dim uppercase tracking-[0.2em]">peer</span>
            <span
              className={
                peerConnected
                  ? 'text-magenta'
                  : peerReconnecting
                  ? 'text-amber'
                  : 'text-text-dim'
              }
            >
              {label === 'A' ? 'B' : 'A'}
            </span>
            <span className="text-text-dim">·</span>
            <span className={peerReconnecting ? 'text-amber tabular-nums' : 'text-text-dim'}>
              {peerConnected
                ? 'online'
                : peerReconnecting
                ? `reconnecting ${graceSeconds ?? 0}s`
                : sessionEnded
                ? 'offline'
                : 'awaiting'}
            </span>
          </div>

          <div className="flex-1" />

          <Metric label="rtt" value={latency != null ? `${latency}ms` : '—'} />
          <Metric label="uptime" value={formatUptime(uptime)} />
          <Metric label="tx" value={transferStats.tx} accent="cyan" />
          <Metric label="rx" value={transferStats.rx} accent="magenta" />
          <Metric
            label="bytes"
            value={
              transferStats.bytes < 1024
                ? `${transferStats.bytes}b`
                : transferStats.bytes < 1024 * 1024
                ? `${(transferStats.bytes / 1024).toFixed(1)}kb`
                : `${(transferStats.bytes / (1024 * 1024)).toFixed(2)}mb`
            }
          />
        </div>
      </header>

      {/* Link-state banner */}
      {(!connected || peerReconnecting) && !sessionEnded && (
        <div
          className={`relative z-10 px-4 lg:px-6 py-1.5 border-b font-mono text-[11px] flex items-center gap-2 ${
            connected
              ? 'bg-amber/10 border-amber/30 text-amber'
              : 'bg-magenta/10 border-magenta/30 text-magenta'
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulseDot" />
          {!connected ? (
            <span>
              link lost · reconnecting…{' '}
              {waking && <span className="opacity-70">server may be waking up (~1 min)</span>}
            </span>
          ) : (
            <span>
              peer {label === 'A' ? 'B' : 'A'} dropped · holding session for{' '}
              <span className="tabular-nums">{graceSeconds ?? 0}s</span> · new transfers
              will queue
            </span>
          )}
        </div>
      )}

      {/* Main */}
      <main className="relative z-10 flex-1 flex flex-col lg:flex-row gap-3 p-3 lg:p-4 min-h-0">
        <section className="flex-[3] min-h-[420px] lg:min-h-0 lg:basis-3/5 flex flex-col">
          <DropZone
            onSendText={sendShareRequest}
            onSendFile={sendFile}
            onCancel={cancelTransfer}
            limits={limits}
            peerConnected={peerConnected}
            disabled={!connected || sessionEnded || peerStatus === 'none'}
          />
        </section>
        <section className="flex-[2] min-h-[300px] lg:min-h-0 lg:basis-2/5 flex flex-col gap-3 min-w-0">
          <div className={`${showLog ? 'flex-1' : 'flex-[2]'} min-h-0 transition-all`}>
            <SessionHistory
              history={history}
              mySocketId={socket?.id}
              myLabel={label}
              fetchPayload={fetchPayload}
            />
          </div>
          {showLog && (
            <div className="flex-1 min-h-[180px]">
              <EventLog logs={logs} />
            </div>
          )}
        </section>
      </main>

      {/* Bottom status bar */}
      <footer className="relative z-10 border-t border-border glass px-4 lg:px-6 py-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim">
        <div className="flex items-center gap-3">
          <Waveform connected={connected} />
          <span>·</span>
          <span>encoding · base64</span>
          <span>·</span>
          <span>cap · 50mb</span>
        </div>
        <div className="flex items-center gap-3">
          <span>
            <kbd>F</kbd>/<kbd>T</kbd> tab · <kbd>Ctrl</kbd>+<kbd>↵</kbd> send · <kbd>C</kbd> copy
            code · <kbd>`</kbd> log
          </span>
        </div>
      </footer>

      {/* Session-ended overlay */}
      {sessionEnded && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-40 bg-ink/85 backdrop-blur-md flex items-center justify-center px-6"
        >
          <motion.div
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.05 }}
            className="glass-strong border border-magenta/40 rounded-card p-6 max-w-md w-full font-mono shadow-glow-magenta"
          >
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-magenta animate-pulseDot shadow-glow-magenta-soft" />
              <span className="text-[11px] uppercase tracking-[0.25em] text-magenta">
                connection terminated
              </span>
            </div>
            <pre className="text-text-primary text-[11px] leading-relaxed mb-4 bg-ink/60 border border-border rounded-btn p-3 overflow-x-auto">{`> peer disconnected
> session: ${roomCode}
> uptime:  ${formatUptime(uptime)}
> transfers: ${history.length}
> state: cleared from memory`}</pre>
            <button
              onClick={leaveRoom}
              className="w-full px-4 py-2 bg-cyan text-ink font-semibold rounded-btn hover:shadow-glow-cyan-strong text-sm transition-all uppercase tracking-[0.18em]"
            >
              return to start ↵
            </button>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}

function Logo() {
  return (
    <svg width="18" height="18" viewBox="0 0 32 32" fill="none" aria-hidden>
      <path
        d="M16 6 L26 24 L6 24 Z"
        stroke="#00f0ff"
        strokeWidth="2"
        fill="none"
        style={{ filter: 'drop-shadow(0 0 4px #00f0ff)' }}
      />
      <circle cx="16" cy="20" r="1.6" fill="#ff2e93" style={{ filter: 'drop-shadow(0 0 3px #ff2e93)' }} />
    </svg>
  );
}

function Metric({ label, value, accent }) {
  const valColor =
    accent === 'cyan'
      ? 'text-cyan'
      : accent === 'magenta'
      ? 'text-magenta'
      : 'text-text-primary';
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 bg-card/50 border border-border rounded-btn font-mono text-[11px] shrink-0">
      <span className="text-text-dim uppercase tracking-[0.2em]">{label}</span>
      <span className={`tabular-nums ${valColor}`}>{value}</span>
    </div>
  );
}

function Waveform({ connected }) {
  // Simple animated bars indicating live socket
  return (
    <span className="flex items-center gap-2">
      <span className="flex items-end gap-[2px] h-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={`w-[2px] rounded-sm ${
              connected ? 'bg-cyan' : 'bg-text-dim'
            }`}
            style={{
              height: connected ? `${30 + ((i * 13) % 70)}%` : '30%',
              animation: connected
                ? `pulseBar 0.8s ease-in-out ${i * 80}ms infinite alternate`
                : 'none',
              filter: connected ? 'drop-shadow(0 0 3px #00f0ff)' : 'none'
            }}
          />
        ))}
      </span>
      <span>{connected ? 'wss · live' : 'disconnected'}</span>
      <style>{`@keyframes pulseBar { from { transform: scaleY(0.4); } to { transform: scaleY(1); } }`}</style>
    </span>
  );
}
