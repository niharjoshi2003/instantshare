import React, { useEffect, useRef, useState } from 'react';

const BOOT_LINES = [
  '$ instantshare --init',
  'loading socket.io transport........ ok',
  'allocating in-memory room map..... ok',
  'cors policy: localhost:5173 ...... ok',
  'max payload: 50MB · base64 ....... ok',
  'awaiting peer handshake ..........'
];

export default function RoomJoin({ onCreate, onJoin, error, clearError, connected }) {
  const [mode, setMode] = useState('choose'); // 'choose' | 'join'
  const [code, setCode] = useState('');
  const [bootIdx, setBootIdx] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (bootIdx >= BOOT_LINES.length) return;
    const t = setTimeout(() => setBootIdx((i) => i + 1), 220);
    return () => clearTimeout(t);
  }, [bootIdx]);

  // Keyboard shortcuts: c = create, j = join
  useEffect(() => {
    const onKey = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (mode === 'choose') {
        if (e.key === 'c' || e.key === 'C') {
          e.preventDefault();
          onCreate();
        } else if (e.key === 'j' || e.key === 'J') {
          e.preventDefault();
          setMode('join');
          setTimeout(() => inputRef.current?.focus(), 50);
        }
      } else if (mode === 'join' && e.key === 'Escape') {
        setMode('choose');
        setCode('');
        clearError?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onCreate, clearError]);

  const handleJoin = (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    onJoin(code.trim().toLowerCase());
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-10">
      <div className="w-full max-w-2xl">
        {/* Top window-chrome bar */}
        <div className="flex items-center justify-between mb-3 px-4 py-2 bg-surface border border-border rounded-t-card border-b-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-danger/70"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-warn/70"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-accent/70"></span>
          </div>
          <span className="font-mono text-[11px] text-text-secondary uppercase tracking-widest">
            ~/instantshare — zsh
          </span>
          <span className="font-mono text-[11px] text-text-secondary">v1.0.0</span>
        </div>

        {/* Main panel */}
        <div className="bg-surface border border-border rounded-b-card p-6 md:p-8 font-mono">
          {/* ASCII logo */}
          <pre className="text-accent text-[10px] md:text-xs leading-tight mb-4 select-none whitespace-pre overflow-x-auto">{`
   ___           _              _   ____  _                   
  |_ _|_ __  ___| |_ __ _ _ __ | |_/ ___|| |__   __ _ _ __ ___ 
   | || '_ \\/ __| __/ _\` | '_ \\| __\\___ \\| '_ \\ / _\` | '__/ _ \\
   | || | | \\__ \\ || (_| | | | | |_ ___) | | | | (_| | | |  __/
  |___|_| |_|___/\\__\\__,_|_| |_|\\__|____/|_| |_|\\__,_|_|  \\___|
`}</pre>

          <p className="text-text-secondary text-xs md:text-sm mb-6 leading-relaxed">
            <span className="text-accent">→</span> peer-to-peer file & text relay over websockets
            {'   '}
            <span className="text-text-secondary">·</span>{' '}
            <span className="text-text-primary">no auth · no db · session-only</span>
          </p>

          {/* Boot log */}
          <div className="bg-bg border border-border rounded-card p-4 mb-6 text-xs leading-6 min-h-[160px]">
            {BOOT_LINES.slice(0, bootIdx).map((line, i) => {
              const isLast = i === bootIdx - 1 && bootIdx < BOOT_LINES.length;
              const ok = line.endsWith('ok');
              return (
                <div key={i} className="flex">
                  <span className="text-text-secondary mr-2 shrink-0">
                    [{String(i).padStart(2, '0')}]
                  </span>
                  <span className="text-text-primary flex-1">
                    {ok ? line.replace(/ok$/, '') : line}
                    {ok && <span className="text-accent">ok</span>}
                  </span>
                </div>
              );
            })}
            {bootIdx >= BOOT_LINES.length && (
              <div className="flex mt-1">
                <span className="text-accent mr-2">$</span>
                <span className={`text-text-primary ${connected ? 'caret' : ''}`}>
                  {connected ? 'ready' : 'connecting…'}
                </span>
              </div>
            )}
          </div>

          {/* Action area */}
          {mode === 'choose' && (
            <div className="space-y-2">
              <button
                onClick={onCreate}
                disabled={!connected}
                className="group w-full flex items-center justify-between px-4 py-3 bg-bg border border-border rounded-btn hover:border-accent hover:bg-accent/5 disabled:opacity-40 disabled:cursor-not-allowed text-left"
              >
                <span className="flex items-center gap-3">
                  <span className="text-accent">›</span>
                  <span className="text-text-primary">create new room</span>
                  <span className="text-text-secondary text-xs">
                    generates host code
                  </span>
                </span>
                <kbd>C</kbd>
              </button>
              <button
                onClick={() => {
                  setMode('join');
                  clearError?.();
                  setTimeout(() => inputRef.current?.focus(), 50);
                }}
                disabled={!connected}
                className="group w-full flex items-center justify-between px-4 py-3 bg-bg border border-border rounded-btn hover:border-accent hover:bg-accent/5 disabled:opacity-40 disabled:cursor-not-allowed text-left"
              >
                <span className="flex items-center gap-3">
                  <span className="text-accent">›</span>
                  <span className="text-text-primary">join existing room</span>
                  <span className="text-text-secondary text-xs">
                    enter shared code
                  </span>
                </span>
                <kbd>J</kbd>
              </button>
            </div>
          )}

          {mode === 'join' && (
            <form onSubmit={handleJoin} className="space-y-3">
              <div className="flex items-center gap-2 px-3 py-3 bg-bg border border-border rounded-btn focus-within:border-accent">
                <span className="text-accent shrink-0">$</span>
                <span className="text-text-secondary shrink-0">join</span>
                <input
                  ref={inputRef}
                  type="text"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    clearError?.();
                  }}
                  placeholder="wolf-river-42"
                  spellCheck={false}
                  autoComplete="off"
                  className="flex-1 bg-transparent text-text-primary placeholder:text-text-secondary/60 focus:outline-none"
                />
              </div>
              {error && (
                <p className="text-danger text-xs flex items-center gap-2">
                  <span className="text-danger">✗</span>
                  <span>{error}</span>
                </p>
              )}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('choose');
                    setCode('');
                    clearError?.();
                  }}
                  className="flex-1 px-4 py-2.5 bg-bg border border-border text-text-primary rounded-btn hover:border-text-secondary text-sm"
                >
                  cancel <span className="text-text-secondary ml-1">esc</span>
                </button>
                <button
                  type="submit"
                  disabled={!code.trim() || !connected}
                  className="flex-1 px-4 py-2.5 bg-accent text-bg font-medium rounded-btn hover:bg-green-400 disabled:opacity-40 disabled:cursor-not-allowed text-sm"
                >
                  exec ↵
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between mt-4 px-1 text-[11px] font-mono text-text-secondary">
          <span>
            <span className={connected ? 'text-accent' : 'text-warn'}>●</span>{' '}
            {connected ? 'wss://localhost:3001' : 'connecting…'}
          </span>
          <span>
            press <kbd>C</kbd> create · <kbd>J</kbd> join
          </span>
        </div>
      </div>
    </div>
  );
}
