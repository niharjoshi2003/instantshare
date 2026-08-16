import React, { useCallback, useEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud,
  FileText,
  X,
  Send,
  FileType2
} from 'lucide-react';
import clsx from 'clsx';

const MB = 1024 * 1024;

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MB) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * MB) return `${(bytes / MB).toFixed(2)} MB`;
  return `${(bytes / (1024 * MB)).toFixed(2)} GB`;
}

export default function DropZone({
  onSendText,
  onSendFile,
  onCancel,
  limits,
  peerConnected,
  disabled
}) {
  const [dragOver, setDragOver] = useState(false);
  const [file, setFile] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [tab, setTab] = useState('file');
  const inputRef = useRef(null);
  const textRef = useRef(null);
  const activeIdRef = useRef(null);

  const maxBytes = limits?.maxFileBytes ?? 500 * MB;
  const warnBytes = limits?.warnBytes ?? 250 * MB;
  const maxTextBytes = limits?.maxTextBytes ?? 256 * 1024;

  const acceptFile = useCallback(
    (f) => {
      setError(null);
      if (!f) return;
      if (f.size > maxBytes) {
        setError(
          `E_TOO_LARGE: ${formatSize(f.size)} exceeds ${formatSize(maxBytes)} limit`
        );
        return;
      }
      setFile(f);
    },
    [maxBytes]
  );

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (disabled) return;
    const f = e.dataTransfer?.files?.[0];
    if (f) acceptFile(f);
  };

  const handlePickFile = () => inputRef.current?.click();

  useEffect(() => {
    const handler = (e) => {
      if (disabled) return;
      const target = e.target;
      const isInputLike =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isInputLike) return;
      const pasted = e.clipboardData?.getData('text');
      if (pasted && pasted.trim().length > 0) {
        setTab('text');
        setText((prev) => prev + pasted);
      }
    };
    window.addEventListener('paste', handler);
    return () => window.removeEventListener('paste', handler);
  }, [disabled]);

  useEffect(() => {
    const onKey = (e) => {
      if (disabled) return;
      const meta = e.ctrlKey || e.metaKey;
      if (meta && e.key === 'Enter') {
        if (tab === 'text' && text.trim()) {
          e.preventDefault();
          sendText();
        } else if (tab === 'file' && file) {
          e.preventDefault();
          sendFile();
        }
      }
      const target = e.target;
      const isInputLike =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (!isInputLike) {
        if (e.key === 'f' || e.key === 'F') setTab('file');
        else if (e.key === 't' || e.key === 'T') setTab('text');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disabled, tab, text, file]);

  const sendFile = async () => {
    if (!file || disabled || busy) return;
    try {
      setBusy(true);
      setProgress(0);
      setError(null);
      await onSendFile(file, {
        onProgress: setProgress,
        onStart: (id) => {
          activeIdRef.current = id;
        }
      });
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError('E_SEND: ' + err.message);
    } finally {
      activeIdRef.current = null;
      setBusy(false);
      setProgress(0);
    }
  };

  const cancelSend = () => {
    if (activeIdRef.current) onCancel?.(activeIdRef.current);
  };

  const sendText = () => {
    if (disabled) return;
    const trimmed = text.trim();
    if (!trimmed) {
      setError('E_EMPTY: text payload is empty');
      return;
    }
    if (text.length > maxTextBytes) {
      setError(`E_TOO_LARGE: text exceeds ${formatSize(maxTextBytes)} limit`);
      return;
    }
    setError(null);
    onSendText({
      id: uuidv4(),
      type: 'text',
      payload: text,
      filename: null,
      filesize: text.length,
      mimeType: 'text/plain',
      timestamp: Date.now()
    });
    setText('');
  };

  return (
    <div className="flex flex-col h-full glass border border-border rounded-card overflow-hidden">
      {/* Panel header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-ink/40">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-text-secondary">
            transmit
          </span>
          <span className="font-mono text-[11px] text-text-dim">
            // {tab === 'file' ? 'binary' : 'utf-8'}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <TabButton active={tab === 'file'} onClick={() => setTab('file')} accent="cyan">
            file <kbd className="ml-1">F</kbd>
          </TabButton>
          <TabButton active={tab === 'text'} onClick={() => setTab('text')} accent="magenta">
            text <kbd className="ml-1">T</kbd>
          </TabButton>
        </div>
      </div>

      <div className="flex-1 flex flex-col p-4 min-h-0">
        {tab === 'file' && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!disabled) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            className={clsx(
              'flex-1 flex flex-col items-center justify-center border-2 border-dashed rounded-card transition-all relative',
              dragOver
                ? 'border-magenta bg-magenta/[0.05] shadow-glow-magenta-soft scale-[1.005]'
                : 'border-cyan/25 bg-cyan/[0.015] hover:border-cyan/40',
              disabled && 'opacity-50'
            )}
          >
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              onChange={(e) => acceptFile(e.target.files?.[0])}
            />

            <AnimatePresence mode="wait">
              {!file && (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="text-center px-6 font-mono"
                >
                  <motion.div
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                    className="inline-flex h-14 w-14 items-center justify-center rounded-full border border-cyan/40 bg-cyan/5 text-cyan shadow-glow-cyan-soft mb-4"
                  >
                    <UploadCloud className="h-6 w-6" />
                  </motion.div>
                  <p className="text-text-primary text-sm mb-1">
                    drop file here · or{' '}
                    <button
                      onClick={handlePickFile}
                      disabled={disabled}
                      className="text-cyan hover:text-glow-cyan underline-offset-2 hover:underline transition-all"
                    >
                      [browse]
                    </button>
                  </p>
                  <p className="text-text-dim text-xs mt-2">
                    max {formatSize(maxBytes)} · single file · chunked binary over ws
                  </p>
                  <p className="text-text-dim text-[10px] mt-4">
                    paste text anywhere with <kbd>Ctrl</kbd>+<kbd>V</kbd>
                  </p>
                </motion.div>
              )}

              {file && (
                <motion.div
                  key="staged"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  className="w-full max-w-md mx-6 font-mono"
                >
                  <div className="bg-ink/70 border border-cyan/30 rounded-card p-3 shadow-glow-cyan-soft">
                    <div className="flex items-center gap-2 text-[11px] text-text-dim mb-3 uppercase tracking-[0.25em]">
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan animate-pulseDot shadow-glow-cyan-soft" />
                      <span className="text-cyan">{busy ? 'transmitting' : 'staged'}</span>
                      <span>· {busy ? `${Math.round(progress * 100)}%` : 'ready to transmit'}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-btn border border-border bg-card/60 text-cyan shrink-0">
                        <FileType2 className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                        <div className="flex">
                          <span className="text-text-dim w-16 shrink-0">name</span>
                          <span className="text-text-primary truncate">{file.name}</span>
                        </div>
                        <div className="flex">
                          <span className="text-text-dim w-16 shrink-0">size</span>
                          <span className="text-text-primary">{formatSize(file.size)}</span>
                        </div>
                        <div className="flex">
                          <span className="text-text-dim w-16 shrink-0">mime</span>
                          <span className="text-text-primary truncate">
                            {file.type || 'application/octet-stream'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {busy && (
                      <div className="mt-3">
                        <div className="h-1 w-full bg-ink rounded-full overflow-hidden">
                          <motion.div
                            className="h-full bg-cyan shadow-glow-cyan-soft"
                            animate={{ width: `${Math.round(progress * 100)}%` }}
                            transition={{ ease: 'linear', duration: 0.15 }}
                          />
                        </div>
                        <p className="mt-1.5 text-[10px] font-mono text-text-dim">
                          {formatSize(file.size * progress)} / {formatSize(file.size)}
                        </p>
                      </div>
                    )}
                  </div>

                  {!busy && file.size > warnBytes && (
                    <p className="mt-3 text-amber text-[11px] font-mono leading-relaxed">
                      // large file · relayed through the server, so it counts twice
                      against hosting bandwidth and may take several minutes
                    </p>
                  )}

                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={busy ? cancelSend : () => setFile(null)}
                      className="flex-1 px-4 py-2 bg-ink/60 border border-border text-text-dim rounded-btn hover:text-magenta hover:border-magenta/50 text-sm font-mono uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-all"
                    >
                      <X className="h-3.5 w-3.5" />
                      {busy ? 'cancel' : 'abort'}
                    </button>
                    <button
                      onClick={sendFile}
                      disabled={disabled || busy}
                      className="flex-1 px-4 py-2 bg-cyan text-ink font-semibold rounded-btn hover:shadow-glow-cyan-strong disabled:opacity-40 disabled:cursor-not-allowed text-sm font-mono uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-all"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {busy ? `${Math.round(progress * 100)}%` : 'transmit'}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {tab === 'text' && (
          <div className="flex-1 flex flex-col">
            <div className="flex-1 flex flex-col bg-ink/60 border border-border rounded-card overflow-hidden focus-within:border-magenta/50 focus-within:shadow-glow-magenta-soft transition-all">
              <div className="flex items-center px-3 py-1.5 border-b border-border bg-card/40 text-[10px] font-mono text-text-dim uppercase tracking-[0.25em]">
                <FileText className="h-3 w-3 mr-2 text-magenta" />
                <span>buffer</span>
                <span className="mx-2 text-text-dim/40">·</span>
                <span>{text.length} chars</span>
                <span className="mx-2 text-text-dim/40">·</span>
                <span>{text.split('\n').length} lines</span>
              </div>
              <textarea
                ref={textRef}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setError(null);
                }}
                placeholder={
                  disabled
                    ? '// waiting for peer…'
                    : '// type or paste text here, then ctrl+enter to send'
                }
                disabled={disabled}
                className="flex-1 w-full p-4 bg-transparent text-text-primary placeholder:text-text-dim font-mono text-sm resize-none focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between mt-3">
              <span className="text-[11px] text-text-dim font-mono">
                <kbd>Ctrl</kbd>+<kbd>Enter</kbd> send · <kbd>Esc</kbd> blur
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setText('')}
                  disabled={!text}
                  className="px-3 py-1.5 bg-ink/60 border border-border text-text-dim rounded-btn hover:text-text-primary hover:border-text-secondary disabled:opacity-40 text-xs font-mono uppercase tracking-[0.18em] transition-all"
                >
                  clear
                </button>
                <button
                  onClick={sendText}
                  disabled={disabled || !text.trim()}
                  className="px-4 py-1.5 bg-magenta text-ink font-semibold rounded-btn hover:shadow-glow-magenta-strong disabled:opacity-40 disabled:cursor-not-allowed text-xs font-mono uppercase tracking-[0.18em] flex items-center gap-2 transition-all"
                >
                  <Send className="h-3 w-3" />
                  transmit
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <p className="mt-3 text-magenta text-xs font-mono flex items-center gap-2">
            <span>✗</span>
            <span>{error}</span>
          </p>
        )}
        {!peerConnected && !disabled && (
          <p className="mt-3 text-amber text-[11px] font-mono">
            // peer offline · queue will flush on link
          </p>
        )}
      </div>
    </div>
  );
}

function TabButton({ active, onClick, children, accent = 'cyan' }) {
  const activeStyle =
    accent === 'cyan'
      ? 'bg-card border-cyan/50 text-cyan shadow-glow-cyan-soft'
      : 'bg-card border-magenta/50 text-magenta shadow-glow-magenta-soft';
  return (
    <button
      onClick={onClick}
      className={clsx(
        'px-2 py-0.5 text-[11px] font-mono rounded border transition-all uppercase tracking-[0.18em]',
        active
          ? activeStyle
          : 'bg-transparent border-border text-text-dim hover:text-text-primary'
      )}
    >
      {children}
    </button>
  );
}
