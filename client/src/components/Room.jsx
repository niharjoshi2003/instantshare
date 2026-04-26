import React, { useEffect, useState } from 'react';
import StatusBadge from './StatusBadge.jsx';
import DropZone from './DropZone.jsx';
import SessionHistory from './SessionHistory.jsx';
import TransferRequest from './TransferRequest.jsx';
import EventLog from './EventLog.jsx';

function formatUptime(ms) {
  if (!ms || ms < 0) return '00:00';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export default function Room({
  socket,
  roomCode,
  label,
  peerConnected,
  peerEverConnected,
  peerLeft,
  history,
  incomingRequest,
  sendShareRequest,
  acceptTransfer,
  declineTransfer,
  leaveRoom,
  latency,
  sessionStart,
  logs,
  connected
}) {
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [showLog, setShowLog] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Toggle event log with backtick
  useEffect(() => {
    const onKey = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === '`') {
        e.preventDefault();
        setShowLog((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  const sessionEnded = peerEverConnected && peerLeft && !peerConnected;
  const uptime = sessionStart ? now - sessionStart : 0;
  const myShortId = socket?.id ? socket.id.slice(0, 7) : '—';

  const transferStats = history.reduce(
    (acc, it) => {
      if (it.senderId === socket?.id) acc.tx++;
      else acc.rx++;
      if (it.type === 'file' && it.filesize) acc.bytes += it.filesize;
      if (it.type === 'text' && it.payload) acc.bytes += it.payload.length;
      return acc;
    },
    { tx: 0, rx: 0, bytes: 0 }
  );

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top bar */}
      <header className="border-b border-border bg-surface/80 backdrop-blur">
        <div className="flex items-center justify-between px-4 lg:px-6 py-2.5">
          <div className="flex items-center gap-3">
            {/* Logo */}
            <div className="flex items-center gap-2">
              <span className="font-mono text-accent text-lg leading-none">▲</span>
              <span className="font-semibold tracking-tight font-mono">
                instant<span className="text-accent">share</span>
              </span>
              <span className="font-mono text-[10px] text-text-secondary border border-border rounded px-1.5 py-0.5">
                v1.0
              </span>
            </div>
            <span className="text-text-secondary font-mono text-xs">/</span>

            {/* Room code pill */}
            <button
              onClick={copyCode}
              className="group flex items-center gap-2 px-2.5 py-1 bg-bg border border-border rounded hover:border-accent font-mono"
              title="Click to copy"
            >
              <span className="text-accent text-xs">#</span>
              <span className="text-sm text-text-primary">{roomCode}</span>
              <span className="text-[10px] uppercase tracking-widest text-text-secondary group-hover:text-accent">
                {copied ? 'copied' : 'copy'}
              </span>
            </button>
          </div>

          {/* Right cluster */}
          <div className="flex items-center gap-2">
            <StatusBadge
              peerConnected={peerConnected}
              peerLeft={peerLeft && peerEverConnected}
            />
            <button
              onClick={() => setShowLog((v) => !v)}
              className={`px-2 py-1 rounded border font-mono text-[11px] uppercase tracking-widest ${
                showLog
                  ? 'bg-card border-accent text-accent'
                  : 'bg-bg border-border text-text-secondary hover:text-text-primary'
              }`}
              title="Toggle event log (`)"
            >
              log <kbd className="ml-1">`</kbd>
            </button>
            <button
              onClick={leaveRoom}
              className="px-2 py-1 rounded border bg-bg border-border text-text-secondary hover:text-danger hover:border-danger font-mono text-[11px] uppercase tracking-widest"
            >
              leave
            </button>
          </div>
        </div>

        {/* Sub-bar: peer cards + metrics */}
        <div className="flex items-center gap-3 px-4 lg:px-6 py-2 border-t border-border bg-bg/40 overflow-x-auto">
          {/* You */}
          <div className="flex items-center gap-2 px-2.5 py-1 bg-surface border border-border rounded font-mono text-[11px] shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
            <span className="text-text-secondary uppercase tracking-widest">peer</span>
            <span className="text-cyan-400">{label}</span>
            <span className="text-text-secondary">·</span>
            <span className="text-text-secondary">you</span>
            <span className="text-text-secondary">·</span>
            <span className="text-text-secondary">#{myShortId}</span>
          </div>

          {/* Other */}
          <div
            className={`flex items-center gap-2 px-2.5 py-1 bg-surface border rounded font-mono text-[11px] shrink-0 ${
              peerConnected ? 'border-border' : 'border-border opacity-60'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                peerConnected ? 'bg-fuchsia-400' : 'bg-text-secondary'
              }`}
            />
            <span className="text-text-secondary uppercase tracking-widest">peer</span>
            <span className={peerConnected ? 'text-fuchsia-400' : 'text-text-secondary'}>
              {label === 'A' ? 'B' : 'A'}
            </span>
            <span className="text-text-secondary">·</span>
            <span className="text-text-secondary">
              {peerConnected ? 'online' : sessionEnded ? 'offline' : 'awaiting'}
            </span>
          </div>

          <div className="flex-1" />

          {/* Metrics */}
          <Metric label="rtt" value={latency != null ? `${latency}ms` : '—'} />
          <Metric label="uptime" value={formatUptime(uptime)} />
          <Metric label="tx" value={transferStats.tx} />
          <Metric label="rx" value={transferStats.rx} />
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

      {/* Main */}
      <main className="flex-1 flex flex-col lg:flex-row gap-3 p-3 lg:p-4 min-h-0">
        <section className="flex-[3] min-h-[420px] lg:min-h-0 lg:basis-3/5 flex flex-col">
          <DropZone
            onSend={sendShareRequest}
            peerConnected={peerConnected}
            disabled={!peerConnected || sessionEnded}
          />
        </section>
        <section className="flex-[2] min-h-[300px] lg:min-h-0 lg:basis-2/5 flex flex-col gap-3 min-w-0">
          <div className={`${showLog ? 'flex-1' : 'flex-[2]'} min-h-0 transition-all`}>
            <SessionHistory history={history} mySocketId={socket?.id} myLabel={label} />
          </div>
          {showLog && (
            <div className="flex-1 min-h-[180px]">
              <EventLog logs={logs} />
            </div>
          )}
        </section>
      </main>

      {/* Bottom status bar */}
      <footer className="border-t border-border bg-surface/80 backdrop-blur px-4 lg:px-6 py-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-text-secondary">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                connected ? 'bg-accent' : 'bg-danger'
              }`}
            />
            {connected ? 'wss · localhost:3001' : 'disconnected'}
          </span>
          <span>·</span>
          <span>encoding: base64</span>
          <span>·</span>
          <span>max: 50mb</span>
        </div>
        <div className="flex items-center gap-3">
          <span>
            <kbd>F</kbd>/<kbd>T</kbd> tab · <kbd>Ctrl</kbd>+<kbd>↵</kbd> send · <kbd>`</kbd> log
          </span>
        </div>
      </footer>

      <TransferRequest
        request={incomingRequest}
        onAccept={acceptTransfer}
        onDecline={declineTransfer}
      />

      {/* Session-ended overlay */}
      {sessionEnded && (
        <div className="fixed inset-0 z-40 bg-bg/85 backdrop-blur-sm flex items-center justify-center px-6">
          <div className="bg-surface border border-danger/40 rounded-card p-6 max-w-md w-full font-mono shadow-2xl shadow-danger/10 animate-slideDown">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-danger animate-pulseDot" />
              <span className="text-[11px] uppercase tracking-widest text-danger">
                connection terminated
              </span>
            </div>
            <pre className="text-text-primary text-[11px] leading-relaxed mb-4 bg-bg border border-border rounded-btn p-3 overflow-x-auto">{`> peer disconnected
> session: ${roomCode}
> uptime: ${formatUptime(uptime)}
> transfers: ${history.length}
> state: cleared from memory`}</pre>
            <button
              onClick={leaveRoom}
              className="w-full px-4 py-2 bg-accent text-bg font-medium rounded-btn hover:bg-green-400 text-sm"
            >
              return to start ↵
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 bg-surface border border-border rounded font-mono text-[11px] shrink-0">
      <span className="text-text-secondary uppercase tracking-widest">{label}</span>
      <span className="text-text-primary tabular-nums">{value}</span>
    </div>
  );
}
