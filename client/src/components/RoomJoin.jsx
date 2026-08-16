import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ArrowRight, Hash, Plus, Terminal } from 'lucide-react';
import NeonButton from './ui/NeonButton.jsx';
import MeshGradient from './ui/MeshGradient.jsx';
import Scanlines from './ui/Scanlines.jsx';
import CursorGlow from './ui/CursorGlow.jsx';
import PeerConnectionViz from './ui/PeerConnectionViz.jsx';
import {
  buildCode,
  caretAfterFormat,
  extractCode,
  isCompleteCode
} from '../lib/roomCode.js';

// Long enough to fix a typo before the code submits itself.
const AUTO_SUBMIT_MS = 450;

const bootLines = (maxFileBytes) => [
  { t: '00', label: 'init transport · websocket', ok: true },
  { t: '01', label: 'allocate room map · in-memory', ok: true },
  { t: '02', label: 'cors policy · vercel.app', ok: true },
  {
    t: '03',
    label: `max payload · ${Math.round(maxFileBytes / (1024 * 1024))}mb chunked`,
    ok: true
  },
  { t: '04', label: 'awaiting handshake', ok: false }
];

export default function RoomJoin({
  onCreate,
  onJoin,
  error,
  clearError,
  connected,
  waking,
  codeWords,
  limits,
  onBack
}) {
  const [mode, setMode] = useState('choose');
  const [code, setCode] = useState('');
  const [bootIdx, setBootIdx] = useState(0);
  const inputRef = useRef(null);
  const caretRef = useRef(null);
  const submittedRef = useRef(null);

  const adjectives = useMemo(() => codeWords?.adjectives || [], [codeWords]);
  const nouns = useMemo(() => codeWords?.nouns || [], [codeWords]);
  const complete = isCompleteCode(code);
  const BOOT_LINES = useMemo(
    () => bootLines(limits?.maxFileBytes ?? 500 * 1024 * 1024),
    [limits]
  );

  useEffect(() => {
    if (bootIdx >= BOOT_LINES.length) return undefined;
    const t = setTimeout(() => setBootIdx((i) => i + 1), 240);
    return () => clearTimeout(t);
  }, [bootIdx, BOOT_LINES.length]);

  const openJoin = useCallback(
    (initial = '') => {
      setMode('join');
      setCode(initial);
      clearError?.();
    },
    [clearError]
  );

  // Land in the field ready to type — no click required. AnimatePresence holds
  // the form back until the previous view has finished exiting, so the input
  // doesn't exist yet when `mode` flips; focus the node as it mounts instead.
  const focusCode = useCallback((el) => {
    inputRef.current = el;
    if (!el) return;
    el.focus({ preventScroll: true });
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, []);

  // Reformatting rewrites the value, so put the caret back where it belongs.
  useEffect(() => {
    const target = caretRef.current;
    caretRef.current = null;
    if (target == null || !inputRef.current) return;
    const pos = target === 'end' ? inputRef.current.value.length : target;
    inputRef.current.setSelectionRange(pos, pos);
  }, [code]);

  const applyCode = (raw, { deleting = false, caret = 'end' } = {}) => {
    caretRef.current = caret;
    setCode(buildCode(raw, adjectives, nouns, { trailing: !deleting }));
    clearError?.();
  };

  const handleChange = (e) => {
    const el = e.target;
    const value = el.value;
    const caret = el.selectionStart ?? value.length;
    const deleting = Boolean(e.nativeEvent?.inputType?.startsWith('delete'));
    const atEnd = caret >= value.length;

    if (atEnd) {
      applyCode(value, { deleting });
      return;
    }

    // Mid-string edit: keep the caret anchored to the character it was next to.
    const before = value.slice(0, caret).replace(/[^a-z0-9]/gi, '').length;
    const next = buildCode(value, adjectives, nouns, { trailing: !deleting });
    caretRef.current = caretAfterFormat(next, before);
    setCode(next);
    clearError?.();
  };

  // Pasting a chat message or a link should still find the code inside it.
  const handlePaste = (e) => {
    const text = e.clipboardData?.getData('text');
    if (!text) return;
    const found = extractCode(text, adjectives, nouns);
    if (!found) return;
    e.preventDefault();
    applyCode(found);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (mode === 'choose') {
        if (e.key === 'c' || e.key === 'C') {
          e.preventDefault();
          onCreate();
        } else if (e.key === 'j' || e.key === 'J') {
          e.preventDefault();
          openJoin();
        }
      } else if (mode === 'join') {
        if (e.key === 'Escape') {
          setMode('choose');
          setCode('');
          clearError?.();
          return;
        }
        // Focus can drift if the panel is clicked; typing should still land in
        // the field rather than going nowhere.
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          inputRef.current?.focus({ preventScroll: true });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onCreate, clearError, openJoin]);

  // Paste a code straight onto the landing screen and skip the menu entirely.
  useEffect(() => {
    if (mode !== 'choose') return undefined;
    const onPaste = (e) => {
      const found = extractCode(e.clipboardData?.getData('text'), adjectives, nouns);
      if (!found) return;
      e.preventDefault();
      openJoin(found);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [mode, adjectives, nouns, openJoin]);

  const submit = useCallback(
    (value) => {
      const trimmed = String(value).trim().toLowerCase();
      if (!trimmed || submittedRef.current === trimmed) return;
      submittedRef.current = trimmed;
      onJoin(trimmed);
    },
    [onJoin]
  );

  // A finished code doesn't need a button press — this is the OTP pattern.
  useEffect(() => {
    if (mode !== 'join' || !complete || !connected) return undefined;
    const id = setTimeout(() => submit(code), AUTO_SUBMIT_MS);
    return () => clearTimeout(id);
  }, [mode, code, complete, connected, submit]);

  // Let a corrected code through after the server rejected the previous one.
  useEffect(() => {
    if (error) submittedRef.current = null;
  }, [error]);

  const handleJoin = (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    submittedRef.current = null;
    submit(code);
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-6 py-10 overflow-hidden">
      <MeshGradient intensity="normal" />
      <Scanlines opacity={0.04} />
      <CursorGlow />

      {onBack && (
        <button
          onClick={onBack}
          className="absolute top-5 left-5 z-10 inline-flex items-center gap-2 rounded-btn border border-border bg-card/40 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-text-secondary hover:text-cyan hover:border-cyan/50 transition-all"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> back
        </button>
      )}

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-2xl"
      >
        {/* Window chrome */}
        <div className="flex items-center justify-between mb-3 px-4 py-2 glass border border-border rounded-t-card border-b-0">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-magenta/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-lime/70" />
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim flex items-center gap-2">
            <Terminal className="h-3 w-3" />
            ~/instantshare — wss
          </span>
          <span className="font-mono text-[10px] text-text-dim">v1.1.0</span>
        </div>

        {/* Panel */}
        <div className="relative glass-strong border border-border rounded-b-card p-6 md:p-8 overflow-hidden shadow-glow-cyan-soft">
          {/* Wordmark */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-baseline gap-2">
              <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight">
                instant<span className="text-gradient text-glow-cyan">share</span>
              </h1>
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim">
                v1.1
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connected ? 'bg-cyan shadow-glow-cyan-soft animate-pulseDot' : 'bg-magenta'
                }`}
              />
              <span className={connected ? 'text-cyan/90' : 'text-magenta'}>
                {connected ? 'wss · live' : 'connecting…'}
              </span>
            </div>
          </div>

          <p className="text-text-secondary text-xs md:text-sm mb-6 leading-relaxed font-mono">
            <span className="text-cyan">→</span> peer relay over websockets
            <span className="mx-2 text-text-dim">·</span>
            <span className="text-text-primary">no auth · no db · session-only</span>
          </p>

          {/* Boot log */}
          <div className="rounded-card border border-border bg-ink/60 p-4 mb-6 font-mono text-[12px] leading-7 min-h-[176px]">
            {BOOT_LINES.slice(0, bootIdx).map((line, i) => (
              <motion.div
                key={line.t}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.22 }}
                className="flex"
              >
                <span className="text-text-dim mr-3 shrink-0">[{line.t}]</span>
                <span className="text-text-secondary flex-1">{line.label}</span>
                <span
                  className={
                    line.ok
                      ? 'text-lime text-glow-soft'
                      : 'text-cyan animate-pulseDot'
                  }
                >
                  {line.ok ? 'ok' : '...'}
                </span>
              </motion.div>
            ))}
            {bootIdx >= BOOT_LINES.length && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.15 }}
                className="flex mt-1.5"
              >
                <span className="text-cyan mr-3">$</span>
                <span className={`text-text-primary ${connected ? 'caret' : ''}`}>
                  {connected ? 'ready' : 'connecting…'}
                </span>
              </motion.div>
            )}
          </div>

          {/* Action area */}
          <AnimatePresence mode="wait">
            {mode === 'choose' && (
              <motion.div
                key="choose"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-2"
              >
                <ActionRow
                  onClick={onCreate}
                  disabled={!connected}
                  icon={<Plus className="h-4 w-4" />}
                  label="create new room"
                  hint="generates host code"
                  shortcut="C"
                  accent="cyan"
                />
                <ActionRow
                  onClick={() => openJoin()}
                  disabled={!connected}
                  icon={<Hash className="h-4 w-4" />}
                  label="join existing room"
                  hint="type or paste the code"
                  shortcut="J"
                  accent="magenta"
                />
              </motion.div>
            )}

            {mode === 'join' && (
              <motion.form
                key="join"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleJoin}
                className="space-y-3"
              >
                <div className="flex items-center gap-2 px-3 py-3 bg-ink/60 border border-border rounded-btn focus-within:border-cyan focus-within:shadow-glow-cyan-soft transition-all">
                  <span className="text-cyan shrink-0 font-mono">$</span>
                  <span className="text-text-secondary shrink-0 font-mono">join</span>
                  <input
                    ref={focusCode}
                    type="text"
                    value={code}
                    onChange={handleChange}
                    onPaste={handlePaste}
                    placeholder="wolf-river-42"
                    spellCheck={false}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    enterKeyHint="go"
                    maxLength={32}
                    aria-label="room code"
                    className="flex-1 bg-transparent text-text-primary placeholder:text-text-dim focus:outline-none font-mono"
                  />
                  {complete && (
                    <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.2em] text-lime">
                      ✓ joining
                    </span>
                  )}
                </div>
                <p className="text-text-dim text-[11px] font-mono">
                  // dashes are added for you · <kbd>Ctrl</kbd>+<kbd>V</kbd> to paste ·{' '}
                  <kbd>Enter</kbd> to join
                </p>
                {error && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-magenta text-xs flex items-center gap-2 font-mono"
                  >
                    <span>✗</span>
                    <span>{error}</span>
                  </motion.p>
                )}
                <div className="flex gap-2 pt-1">
                  <NeonButton
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={() => {
                      setMode('choose');
                      setCode('');
                      clearError?.();
                    }}
                    className="flex-1"
                  >
                    cancel · esc
                  </NeonButton>
                  <NeonButton
                    type="submit"
                    size="md"
                    disabled={!code.trim() || !connected}
                    className="flex-1"
                    trailing={<ArrowRight className="h-4 w-4" />}
                  >
                    exec
                  </NeonButton>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Idle peer viz */}
          <div className="mt-7 rounded-card border border-border bg-ink/40 px-2 pt-2 pb-1">
            <PeerConnectionViz
              status={connected ? 'connecting' : 'idle'}
              labelLeft="A"
              labelRight="B"
              height={140}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between mt-4 px-1 font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim">
          <span className="flex items-center gap-2">
            <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-cyan shadow-glow-cyan-soft' : 'bg-magenta'}`} />
            {connected
              ? 'wss · connected'
              : waking
              ? 'waking server · up to 1 min'
              : 'connecting…'}
          </span>
          <span className="hidden sm:inline">
            {mode === 'choose' ? (
              <>
                press <kbd>C</kbd> create · <kbd>J</kbd> join · <kbd>Ctrl</kbd>+<kbd>V</kbd>{' '}
                paste code
              </>
            ) : (
              <>
                <kbd>Enter</kbd> join · <kbd>Esc</kbd> back
              </>
            )}
          </span>
        </div>
      </motion.div>
    </div>
  );
}

function ActionRow({ onClick, disabled, icon, label, hint, shortcut, accent }) {
  const accentMap = {
    cyan: 'hover:border-cyan/60 hover:bg-cyan/[0.05] hover:shadow-glow-cyan-soft',
    magenta: 'hover:border-magenta/60 hover:bg-magenta/[0.05] hover:shadow-glow-magenta-soft'
  };
  const arrowColor = accent === 'cyan' ? 'text-cyan' : 'text-magenta';

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`group relative w-full flex items-center justify-between rounded-btn border border-border bg-ink/40 px-4 py-3.5 text-left transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-ink/40 disabled:hover:border-border disabled:hover:shadow-none ${accentMap[accent]}`}
    >
      <span className="flex items-center gap-3">
        <span className={`${arrowColor} transition-transform duration-200 group-hover:translate-x-0.5`}>
          {icon}
        </span>
        <span className="font-mono">
          <span className="text-text-primary">{label}</span>
          <span className="ml-2 text-text-dim text-xs">// {hint}</span>
        </span>
      </span>
      <kbd>{shortcut}</kbd>
    </button>
  );
}
