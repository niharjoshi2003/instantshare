import React, { useEffect, useState } from 'react';

const AUTO_DECLINE_MS = 30000;

function formatSize(bytes) {
  if (bytes == null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function TransferRequest({ request, onAccept, onDecline }) {
  const [remaining, setRemaining] = useState(AUTO_DECLINE_MS);

  useEffect(() => {
    if (!request) return;
    setRemaining(AUTO_DECLINE_MS);
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const left = AUTO_DECLINE_MS - elapsed;
      if (left <= 0) {
        clearInterval(interval);
        onDecline(request.id);
        setRemaining(0);
      } else {
        setRemaining(left);
      }
    }, 100);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id]);

  // Keyboard: Y/Enter accept, N/Escape decline
  useEffect(() => {
    if (!request) return;
    const onKey = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === 'y' || e.key === 'Y' || e.key === 'Enter') {
        e.preventDefault();
        onAccept(request.id);
      } else if (e.key === 'n' || e.key === 'N' || e.key === 'Escape') {
        e.preventDefault();
        onDecline(request.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, onAccept, onDecline]);

  if (!request) return null;

  const seconds = Math.ceil(remaining / 1000);
  const progress = (remaining / AUTO_DECLINE_MS) * 100;

  let preview = '';
  if (request.type === 'text') {
    const txt = request.payload || '';
    preview = txt.length > 100 ? txt.slice(0, 100) + '…' : txt;
  }

  return (
    <div className="fixed top-6 right-6 z-50 w-96 max-w-[calc(100vw-2rem)] animate-slideIn">
      <div className="bg-surface border border-accent/40 rounded-card shadow-2xl shadow-accent/10 overflow-hidden font-mono">
        <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-bg/60">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-accent animate-pulseDot" />
            <span className="text-[11px] uppercase tracking-widest text-accent">
              incoming · share:request
            </span>
          </div>
          <span className="text-[11px] text-text-secondary tabular-nums">
            {seconds}s
          </span>
        </div>
        <div className="px-4 py-3">
          <div className="space-y-1 text-xs mb-3">
            <div className="flex">
              <span className="text-text-secondary w-16">from</span>
              <span className="text-text-primary">peer A</span>
            </div>
            <div className="flex">
              <span className="text-text-secondary w-16">type</span>
              <span className="text-text-primary">
                {request.type === 'file' ? '[FILE]' : '[TEXT]'}
              </span>
            </div>
            {request.type === 'file' ? (
              <>
                <div className="flex">
                  <span className="text-text-secondary w-16">name</span>
                  <span className="text-text-primary truncate">{request.filename}</span>
                </div>
                <div className="flex">
                  <span className="text-text-secondary w-16">size</span>
                  <span className="text-text-primary">{formatSize(request.filesize)}</span>
                </div>
                <div className="flex">
                  <span className="text-text-secondary w-16">mime</span>
                  <span className="text-text-primary">{request.mimeType || '—'}</span>
                </div>
              </>
            ) : (
              <div className="flex">
                <span className="text-text-secondary w-16">chars</span>
                <span className="text-text-primary">
                  {(request.payload || '').length || request.filesize || 0}
                </span>
              </div>
            )}
            <div className="flex">
              <span className="text-text-secondary w-16">id</span>
              <span className="text-text-secondary">#{request.id.slice(0, 7)}</span>
            </div>
          </div>

          {request.type === 'text' && (
            <div className="mb-3 p-2 bg-bg border border-border rounded-btn text-[12px] text-text-primary break-words max-h-24 overflow-y-auto">
              {preview}
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => onDecline(request.id)}
              className="flex-1 px-3 py-1.5 bg-bg border border-border text-danger rounded-btn hover:border-danger text-xs"
            >
              decline <kbd className="ml-1">N</kbd>
            </button>
            <button
              onClick={() => onAccept(request.id)}
              className="flex-1 px-3 py-1.5 bg-accent text-bg font-medium rounded-btn hover:bg-green-400 text-xs"
            >
              accept <kbd className="ml-1">Y</kbd>
            </button>
          </div>
        </div>
        <div className="h-0.5 bg-bg">
          <div
            className="h-full bg-accent transition-all duration-100 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
