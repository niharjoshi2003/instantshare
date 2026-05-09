import React, { useState } from 'react';
import { Download, Copy as CopyIcon, CheckCheck, FileType2, FileText } from 'lucide-react';
import clsx from 'clsx';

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
  pending: {
    color: 'text-cyan',
    bg: 'bg-cyan/10',
    border: 'border-cyan/30',
    glyph: '◐',
    glow: 'shadow-glow-cyan-soft'
  },
  delivered: {
    color: 'text-lime',
    bg: 'bg-lime/10',
    border: 'border-lime/30',
    glyph: '✓',
    glow: 'shadow-glow-lime'
  },
  cancelled: {
    color: 'text-text-dim',
    bg: 'bg-text-dim/10',
    border: 'border-border',
    glyph: '⊘',
    glow: ''
  },
  failed: {
    color: 'text-magenta',
    bg: 'bg-magenta/10',
    border: 'border-magenta/30',
    glyph: '!',
    glow: 'shadow-glow-magenta-soft'
  },
  // legacy / no-longer-emitted, kept for safety
  accepted: {
    color: 'text-lime',
    bg: 'bg-lime/10',
    border: 'border-lime/30',
    glyph: '◑',
    glow: ''
  },
  declined: {
    color: 'text-magenta',
    bg: 'bg-magenta/10',
    border: 'border-magenta/30',
    glyph: '✗',
    glow: ''
  }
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
      <div
        className="absolute left-[7px] top-0 bottom-0 w-px"
        style={{
          background:
            'linear-gradient(180deg, rgba(0,240,255,0.35), rgba(255,46,147,0.35))'
        }}
      />
      {isLast && (
        <div className="absolute left-[7px] top-3 bottom-0 w-px bg-ink" />
      )}
      {/* Node */}
      <div
        className={clsx(
          'absolute left-0 top-1.5 w-3.5 h-3.5 rounded-full border flex items-center justify-center font-mono text-[9px]',
          meta.border,
          meta.bg,
          meta.color,
          meta.glow
        )}
      >
        {meta.glyph}
      </div>

      <div className="bg-card/40 border border-border rounded-card p-2.5 hover:border-borderHi transition-colors">
        {/* Header line */}
        <div className="flex items-center gap-2 text-[11px] font-mono mb-1.5">
          <span className="text-text-dim">{formatTime(item.timestamp)}</span>
          <span
            className={clsx(
              'px-1.5 py-0 border rounded uppercase tracking-[0.2em] text-[10px]',
              meta.color,
              meta.bg,
              meta.border
            )}
          >
            {item.status}
          </span>
          <span
            className={clsx(
              'px-1.5 py-0 rounded uppercase tracking-[0.2em] text-[10px] border',
              isMine
                ? 'text-cyan bg-cyan/10 border-cyan/30'
                : 'text-magenta bg-magenta/10 border-magenta/30'
            )}
          >
            {isMine ? 'tx' : 'rx'}
          </span>
          <span className="text-text-dim ml-auto">#{shortId}</span>
        </div>

        {/* Body */}
        <div className="flex items-start gap-2.5">
          <span
            className={clsx(
              'inline-flex h-7 w-7 items-center justify-center rounded border shrink-0',
              isMine
                ? 'border-cyan/30 bg-cyan/5 text-cyan'
                : 'border-magenta/30 bg-magenta/5 text-magenta'
            )}
          >
            {item.type === 'file' ? (
              <FileType2 className="h-3.5 w-3.5" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-sm text-text-primary truncate">
              {item.type === 'file' ? item.filename : preview || '(empty)'}
            </p>
            <p className="text-text-dim text-[11px] font-mono mt-0.5">
              {item.type === 'file'
                ? `${formatSize(item.filesize)} · ${item.mimeType || 'octet-stream'}`
                : `${(item.payload || '').length || item.filesize || 0} chars`}
            </p>
          </div>
          <div className="flex gap-1 shrink-0">
            {canDownload && (
              <button
                onClick={handleDownload}
                className="px-2 py-0.5 text-[11px] font-mono bg-ink/60 border border-border rounded hover:border-cyan hover:text-cyan hover:shadow-glow-cyan-soft transition-all flex items-center gap-1"
              >
                <Download className="h-3 w-3" />
                get
              </button>
            )}
            {canCopy && (
              <button
                onClick={handleCopy}
                className="px-2 py-0.5 text-[11px] font-mono bg-ink/60 border border-border rounded hover:border-cyan hover:text-cyan hover:shadow-glow-cyan-soft transition-all flex items-center gap-1"
              >
                {copied ? (
                  <>
                    <CheckCheck className="h-3 w-3" /> copied
                  </>
                ) : (
                  <>
                    <CopyIcon className="h-3 w-3" /> copy
                  </>
                )}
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
    <div className="flex flex-col h-full glass border border-border rounded-card overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-ink/40">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-text-secondary">
            transfers.log
          </span>
          <span className="font-mono text-[11px] text-text-dim">
            // {stats.total} total
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
          <span className="text-lime">✓ {stats.delivered}</span>
          <span className="text-cyan">◐ {stats.pending}</span>
          <span className="text-magenta">✗ {stats.failed}</span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {history.length === 0 && (
          <div className="h-full flex items-center justify-center">
            <div className="text-center font-mono">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-ink/60 mb-3 text-text-dim">
                <FileType2 className="h-4 w-4" />
              </div>
              <p className="text-text-dim text-xs">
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
