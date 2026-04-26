import React, { useCallback, useEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';

const MAX_BYTES = 50 * 1024 * 1024;

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      const idx = String(result).indexOf(',');
      resolve(idx >= 0 ? String(result).slice(idx + 1) : String(result));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default function DropZone({ onSend, peerConnected, disabled }) {
  const [dragOver, setDragOver] = useState(false);
  const [file, setFile] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('file');
  const inputRef = useRef(null);
  const textRef = useRef(null);

  const acceptFile = useCallback((f) => {
    setError(null);
    if (!f) return;
    if (f.size > MAX_BYTES) {
      setError(`E_TOO_LARGE: ${formatSize(f.size)} exceeds 50MB limit`);
      return;
    }
    setFile(f);
  }, []);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (disabled) return;
    const f = e.dataTransfer?.files?.[0];
    if (f) acceptFile(f);
  };

  const handlePickFile = () => inputRef.current?.click();

  // Global paste -> jump to text tab and append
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

  // Keyboard: Ctrl/Cmd+Enter to send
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
      // Tab switch with `t` / `f` outside inputs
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
    if (!file || disabled) return;
    try {
      setBusy(true);
      setError(null);
      const base64 = await fileToBase64(file);
      const item = {
        id: uuidv4(),
        type: 'file',
        payload: base64,
        filename: file.name,
        filesize: file.size,
        mimeType: file.type || 'application/octet-stream',
        timestamp: Date.now()
      };
      onSend(item);
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
    } catch (err) {
      setError('E_READ: ' + err.message);
    } finally {
      setBusy(false);
    }
  };

  const sendText = () => {
    if (disabled) return;
    const trimmed = text.trim();
    if (!trimmed) {
      setError('E_EMPTY: text payload is empty');
      return;
    }
    setError(null);
    const item = {
      id: uuidv4(),
      type: 'text',
      payload: text,
      filename: null,
      filesize: text.length,
      mimeType: 'text/plain',
      timestamp: Date.now()
    };
    onSend(item);
    setText('');
  };

  return (
    <div className="flex flex-col h-full bg-surface border border-border rounded-card overflow-hidden">
      {/* Panel header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border bg-bg/50">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-widest text-text-secondary">
            transmit
          </span>
          <span className="font-mono text-[11px] text-text-secondary">
            // {tab === 'file' ? 'binary' : 'utf-8'}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setTab('file')}
            className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
              tab === 'file'
                ? 'bg-card border-accent text-accent'
                : 'bg-transparent border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            file <kbd className="ml-1">F</kbd>
          </button>
          <button
            onClick={() => setTab('text')}
            className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
              tab === 'text'
                ? 'bg-card border-accent text-accent'
                : 'bg-transparent border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            text <kbd className="ml-1">T</kbd>
          </button>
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
            className={`flex-1 flex flex-col items-center justify-center border-2 border-dashed rounded-card transition-all relative ${
              dragOver
                ? 'border-accent bg-accent/5 scale-[1.005]'
                : 'border-border bg-bg/30'
            } ${disabled ? 'opacity-50' : ''}`}
          >
            {/* corner brackets */}
            <span className="absolute top-2 left-2 font-mono text-text-secondary text-xs">┌</span>
            <span className="absolute top-2 right-2 font-mono text-text-secondary text-xs">┐</span>
            <span className="absolute bottom-2 left-2 font-mono text-text-secondary text-xs">└</span>
            <span className="absolute bottom-2 right-2 font-mono text-text-secondary text-xs">┘</span>

            <input
              ref={inputRef}
              type="file"
              className="hidden"
              onChange={(e) => acceptFile(e.target.files?.[0])}
            />

            {!file && (
              <div className="text-center px-6 font-mono">
                <pre className="text-text-secondary text-[10px] leading-none mb-4 select-none">{`
   ╭─────╮
   │  ⇣  │
   ╰─────╯
`}</pre>
                <p className="text-text-primary text-sm mb-1">
                  drop file here · or{' '}
                  <button
                    onClick={handlePickFile}
                    disabled={disabled}
                    className="text-accent hover:underline"
                  >
                    [browse]
                  </button>
                </p>
                <p className="text-text-secondary text-xs mt-2">
                  max 50MB · single file · base64 over ws
                </p>
                <p className="text-text-secondary text-[10px] mt-4">
                  paste text anywhere with <kbd>Ctrl</kbd>+<kbd>V</kbd>
                </p>
              </div>
            )}

            {file && (
              <div className="w-full max-w-md mx-6 font-mono">
                <div className="bg-bg border border-border rounded-card p-3">
                  <div className="flex items-center gap-2 text-[11px] text-text-secondary mb-2 uppercase tracking-widest">
                    <span className="text-accent">●</span> staged · ready to transmit
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex">
                      <span className="text-text-secondary w-20">filename</span>
                      <span className="text-text-primary truncate">{file.name}</span>
                    </div>
                    <div className="flex">
                      <span className="text-text-secondary w-20">size</span>
                      <span className="text-text-primary">{formatSize(file.size)}</span>
                      <span className="text-text-secondary ml-2">
                        ({file.size.toLocaleString()} bytes)
                      </span>
                    </div>
                    <div className="flex">
                      <span className="text-text-secondary w-20">mime</span>
                      <span className="text-text-primary">
                        {file.type || 'application/octet-stream'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={() => setFile(null)}
                    className="flex-1 px-4 py-2 bg-bg border border-border text-text-secondary rounded-btn hover:text-danger hover:border-danger text-sm"
                  >
                    abort
                  </button>
                  <button
                    onClick={sendFile}
                    disabled={disabled || busy}
                    className="flex-1 px-4 py-2 bg-accent text-bg font-medium rounded-btn hover:bg-green-400 disabled:opacity-40 disabled:cursor-not-allowed text-sm"
                  >
                    {busy ? 'encoding…' : 'transmit ↵'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'text' && (
          <div className="flex-1 flex flex-col">
            <div className="flex-1 flex flex-col bg-bg border border-border rounded-card overflow-hidden">
              <div className="flex items-center px-3 py-1.5 border-b border-border bg-surface text-[10px] font-mono text-text-secondary uppercase tracking-widest">
                <span>buffer</span>
                <span className="mx-2">·</span>
                <span>{text.length} chars</span>
                <span className="mx-2">·</span>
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
                className="flex-1 w-full p-4 bg-transparent text-text-primary placeholder:text-text-secondary font-mono text-sm resize-none focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between mt-3">
              <span className="text-[11px] text-text-secondary font-mono">
                <kbd>Ctrl</kbd>+<kbd>Enter</kbd> send · <kbd>Esc</kbd> blur
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setText('')}
                  disabled={!text}
                  className="px-3 py-1.5 bg-bg border border-border text-text-secondary rounded-btn hover:text-text-primary hover:border-text-secondary disabled:opacity-40 text-xs font-mono"
                >
                  clear
                </button>
                <button
                  onClick={sendText}
                  disabled={disabled || !text.trim()}
                  className="px-4 py-1.5 bg-accent text-bg font-medium rounded-btn hover:bg-green-400 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-mono"
                >
                  transmit ↵
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <p className="mt-3 text-danger text-xs font-mono flex items-center gap-2">
            <span>✗</span>
            <span>{error}</span>
          </p>
        )}
        {!peerConnected && !disabled && (
          <p className="mt-3 text-warn text-[11px] font-mono">
            // peer offline · queue will flush on link
          </p>
        )}
      </div>
    </div>
  );
}
