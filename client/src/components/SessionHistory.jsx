import React, { useState } from 'react';

function formatSize(bytes) {
  if (bytes == null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
}

const STATUS_META = {
  pending: { color: 'text-warn', bg: 'bg-warn/10', border: 'border-warn/30', glyph: '◐' },
  accepted: { color: 'text-accent', bg: 'bg-accent/10', border: 'border-accent/30', glyph: '◑' },
  declined: { color: 'text-danger', bg: 'bg-danger/10', border: 'border-danger/30', glyph: '✗' },
  delivered: { color: 'text-accent', bg: 'bg-accent/10', border: 'border-accent/30', glyph: '✓' },
  cancelled: { color: 'text-text-secondary', bg: 'bg-text-secondary/10', border: 'border-border', glyph: '⊘' },
  failed: { color: 'text-danger', bg: 'bg-danger/10', border: 'border-danger/30', glyph: '!' }
};

function base64ToBlob(base64, mimeType) {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}

function HistoryItem({ item, isMine, isLast }) {
  const [copied, setCopied] = useState(false);
  const meta = STATUS_META[item.status] || STATUS_META.pending;
  const shortId = item.id.slice(0, 7);

  const handleDownload = () => {
    if (!item.payload) return;
    const blob = base64ToBlob(item.payload, item.mimeType);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = item.filename || 'download';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopy = async () => {
    if (item.payload == null) return;
    try {
      await navigator.clipboard.writeText(item.payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  const canDownload = item.type === 'file' && item.status === 'delivered' && item.payload;
  const canCopy = item.type === 'text' && item.status === 'delivered' && item.payload;

  let preview = '';
  if (item.type === 'text') {
    const txt = item.payload || '';
    preview = txt.length > 80 ? txt.slice(0, 80) + '…' : txt;
  }

  return (
    <div className="relative pl-6 pb-3 animate-slideIn">
      {/* Timeline rail */}
      <div className="absolute left-[7px] top-0 bottom-0 w-px bg-border" />
      {isLast && (
        <div className="absolute left-[7px] top-3 bottom-0 w-px bg-bg" />
      )}
      {/* Node */}
      <div
        className={`absolute left-0 top-1.5 w-3.5 h-3.5 rounded-full border ${meta.border} ${meta.bg} flex items-center justify-center font-mono text-[9px] ${meta.color}`}
      >
        {meta.glyph}
      </div>

      <div className="bg-card border border-border rounded-card p-2.5 hover:border-text-secondary/40 transition-colors">
        {/* Header line */}
        <div className="flex items-center gap-2 text-[11px] font-mono mb-1.5">
          <span className="text-text-secondary">{formatTime(item.timestamp)}</span>
          <span className={`px-1.5 py-0 ${meta.color} ${meta.bg} ${meta.border} border rounded uppercase tracking-widest text-[10px]`}>
            {item.status}
          </span>
          <span
            className={`px-1.5 py-0 rounded uppercase tracking-widest text-[10px] border ${
              isMine
                ? 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30'
                : 'text-fuchsia-400 bg-fuchsia-400/10 border-fuchsia-400/30'
            }`}
          >
            {isMine ? 'tx' : 'rx'}
          </span>
          <span className="text-text-secondary ml-auto">#{shortId}</span>
        </div>

        {/* Body */}
        <div className="flex items-start gap-2">
          <span className="font-mono text-text-secondary text-xs mt-0.5">
            {item.type === 'file' ? '[FILE]' : '[TEXT]'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-sm text-text-primary truncate">
              {item.type === 'file' ? item.filename : preview || '(empty)'}
            </p>
            <p className="text-text-secondary text-[11px] font-mono mt-0.5">
              {item.type === 'file'
                ? `${formatSize(item.filesize)} · ${item.mimeType || 'octet-stream'}`
                : `${(item.payload || '').length || item.filesize || 0} chars`}
            </p>
          </div>
          <div className="flex gap-1 shrink-0">
            {canDownload && (
              <button
                onClick={handleDownload}
                className="px-2 py-0.5 text-[11px] font-mono bg-bg border border-border rounded hover:border-accent hover:text-accent"
              >
                ↓ get
              </button>
            )}
            {canCopy && (
              <button
                onClick={handleCopy}
                className="px-2 py-0.5 text-[11px] font-mono bg-bg border border-border rounded hover:border-accent hover:text-accent"
              >
                {copied ? '✓ copied' : '⎘ copy'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SessionHistory({ history, mySocketId }) {
  const stats = history.reduce(
    (acc, it) => {
      acc.total++;
      if (it.status === 'delivered') acc.delivered++;
      if (it.status === 'pending') acc.pending++;
      if (it.status === 'declined' || it.status === 'cancelled' || it.status === 'failed') {
        acc.failed++;
      }
      return acc;
    },
    { total: 0, delivered: 0, pending: 0, failed: 0 }
  );

  return (
    <div className="flex flex-col h-full bg-surface border border-border rounded-card overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-bg/50">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-widest text-text-secondary">
            transfers.log
          </span>
          <span className="font-mono text-[11px] text-text-secondary">
            // {stats.total} total
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase">
          <span className="text-accent">✓ {stats.delivered}</span>
          <span className="text-warn">◐ {stats.pending}</span>
          <span className="text-danger">✗ {stats.failed}</span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {history.length === 0 && (
          <div className="h-full flex items-center justify-center">
            <div className="text-center font-mono">
              <pre className="text-text-secondary text-[10px] leading-tight mb-2 select-none">{`
  ┌──────────┐
  │  empty   │
  └──────────┘`}</pre>
              <p className="text-text-secondary text-xs">
                // no transfers yet
              </p>
            </div>
          </div>
        )}
        {history.map((item, idx) => (
          <HistoryItem
            key={item.id}
            item={item}
            isMine={item.senderId === mySocketId}
            isLast={idx === history.length - 1}
          />
        ))}
      </div>
    </div>
  );
}
