import React, { useEffect, useRef } from 'react';

const LEVEL_STYLES = {
  info: 'text-text-secondary',
  ok: 'text-accent',
  tx: 'text-cyan-400',
  rx: 'text-fuchsia-400',
  warn: 'text-warn',
  err: 'text-danger'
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
    <div className="flex flex-col h-full bg-bg border border-border rounded-card overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-surface">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-accent animate-pulseDot" />
          <span className="font-mono text-[11px] uppercase tracking-widest text-text-secondary">
            event log
          </span>
        </div>
        <span className="font-mono text-[10px] text-text-secondary">
          {logs.length}
        </span>
      </div>
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-3 font-mono text-[11px] leading-relaxed"
      >
        {logs.length === 0 && (
          <p className="text-text-secondary">// waiting for events…</p>
        )}
        {logs.map((l) => (
          <div key={l.id} className="flex gap-2">
            <span className="text-text-secondary shrink-0">{fmt(l.ts)}</span>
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
