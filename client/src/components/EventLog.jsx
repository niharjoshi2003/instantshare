import React, { useEffect, useRef } from 'react';

const LEVEL_STYLES = {
  info: 'text-text-secondary',
  ok: 'text-lime text-glow-soft',
  tx: 'text-cyan text-glow-cyan',
  rx: 'text-magenta text-glow-magenta',
  warn: 'text-amber',
  err: 'text-magenta'
};

const LEVEL_LABEL = {
  info: 'INF',
  ok: ' OK',
  tx: ' TX',
  rx: ' RX',
  warn: 'WRN',
  err: 'ERR'
};

function fmt(ts) {
  const d = new Date(ts);
  return (
    String(d.getHours()).padStart(2, '0') +
    ':' +
    String(d.getMinutes()).padStart(2, '0') +
    ':' +
    String(d.getSeconds()).padStart(2, '0') +
    '.' +
    String(d.getMilliseconds()).padStart(3, '0')
  );
}

export default function EventLog({ logs }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="flex flex-col h-full bg-ink/60 border border-border rounded-card overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-card/50">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-cyan shadow-glow-cyan-soft animate-pulseDot" />
          <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-text-secondary">
            event log
          </span>
        </div>
        <span className="font-mono text-[10px] text-text-dim">{logs.length}</span>
      </div>
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-3 font-mono text-[11px] leading-relaxed"
      >
        {logs.length === 0 && (
          <p className="text-text-dim">// waiting for events…</p>
        )}
        {logs.map((l) => (
          <div key={l.id} className="flex gap-2">
            <span className="text-text-dim shrink-0">{fmt(l.ts)}</span>
            <span className={`shrink-0 ${LEVEL_STYLES[l.level] || ''}`}>
              {LEVEL_LABEL[l.level] || 'LOG'}
            </span>
            <span className="text-text-primary break-all">{l.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
