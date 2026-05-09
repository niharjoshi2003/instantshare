import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Zap } from 'lucide-react';
import { GithubIcon } from '../ui/Icons.jsx';
import NeonButton from '../ui/NeonButton.jsx';
import MeshGradient from '../ui/MeshGradient.jsx';
import GridFloor from '../ui/GridFloor.jsx';
import Scanlines from '../ui/Scanlines.jsx';
import PeerConnectionViz from '../ui/PeerConnectionViz.jsx';

const BOOT_LINES = [
  { t: '00', label: 'init transport · websocket', ok: true },
  { t: '01', label: 'allocate room map · in-memory', ok: true },
  { t: '02', label: 'establish peer channel · cyan ↔ magenta', ok: true },
  { t: '03', label: 'awaiting handshake', ok: false }
];

export default function Hero({ onLaunch, githubUrl }) {
  const [bootIdx, setBootIdx] = useState(0);

  useEffect(() => {
    if (bootIdx >= BOOT_LINES.length) return undefined;
    const t = setTimeout(() => setBootIdx((i) => i + 1), 380);
    return () => clearTimeout(t);
  }, [bootIdx]);

  return (
    <section className="relative min-h-screen overflow-hidden flex flex-col">
      <MeshGradient intensity="strong" />
      <GridFloor />
      <Scanlines opacity={0.04} />

      {/* Top nav */}
      <nav className="relative z-10 flex items-center justify-between px-6 lg:px-10 py-5">
        <div className="flex items-center gap-2.5">
          <Logo />
          <span className="font-display text-base font-semibold tracking-tight">
            instant<span className="text-cyan text-glow-cyan">share</span>
          </span>
          <span className="ml-2 hidden sm:inline-flex items-center gap-1 rounded-full border border-border bg-card/60 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-text-secondary">
            <span className="h-1 w-1 rounded-full bg-lime animate-pulseDot" />
            v1.1 · live
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <a
            href={githubUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="hidden sm:inline-flex items-center gap-2 rounded-btn border border-border bg-card/40 px-3 py-1.5 font-mono text-xs uppercase tracking-[0.18em] text-text-secondary hover:text-cyan hover:border-cyan/50 transition-all"
          >
            <GithubIcon className="h-3.5 w-3.5" />
            <span>source</span>
          </a>
          <NeonButton size="sm" onClick={onLaunch} trailing={<ArrowRight className="h-3.5 w-3.5" />}>
            launch
          </NeonButton>
        </div>
      </nav>

      {/* Hero body */}
      <div className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 items-center gap-10 px-6 lg:px-10 pb-20 pt-8">
        {/* Left: copy + CTAs */}
        <div className="lg:col-span-7 max-w-2xl">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="inline-flex items-center gap-2 rounded-full border border-cyan/30 bg-cyan/5 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.25em] text-cyan/90 mb-7"
          >
            <Zap className="h-3 w-3" />
            real-time peer relay
            <span className="text-text-dim">·</span>
            <span className="text-text-secondary">no auth · no db</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-[44px] sm:text-6xl lg:text-7xl font-bold leading-[1.02] tracking-tight"
          >
            <span className="block text-text-primary">files at the</span>
            <span className="block text-gradient text-glow-cyan animate-glowBreath">
              speed of thought.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 text-base sm:text-lg text-text-secondary leading-relaxed max-w-xl"
          >
            Two browsers. One room code. Drop a file or paste text — it lands on
            the other side in milliseconds. Nothing is stored, nothing logged in,
            nothing left behind.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="mt-9 flex flex-wrap items-center gap-3"
          >
            <NeonButton
              size="lg"
              onClick={onLaunch}
              trailing={<ArrowRight className="h-4 w-4" />}
            >
              launch the app
            </NeonButton>
            <NeonButton
              size="lg"
              variant="ghost"
              href={githubUrl}
              leading={<GithubIcon className="h-4 w-4" />}
            >
              view on github
            </NeonButton>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] uppercase tracking-[0.25em] text-text-dim"
          >
            <Stat k="latency" v="< 80ms" />
            <span className="text-text-dim/40">·</span>
            <Stat k="payload" v="50mb" />
            <span className="text-text-dim/40">·</span>
            <Stat k="install" v="zero" />
            <span className="text-text-dim/40">·</span>
            <Stat k="cost" v="free" />
          </motion.div>
        </div>

        {/* Right: terminal panel + viz */}
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-5 w-full"
        >
          <div className="relative rounded-card glass-strong border border-border overflow-hidden shadow-glow-cyan-soft">
            {/* Terminal chrome */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-ink/60">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-magenta/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-lime/80" />
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim">
                ~/instantshare — wss
              </span>
              <span className="font-mono text-[10px] text-text-dim">·</span>
            </div>

            {/* Boot log */}
            <div className="px-5 py-4 font-mono text-[12px] leading-7 text-text-primary min-h-[140px]">
              {BOOT_LINES.slice(0, bootIdx).map((line, i) => (
                <motion.div
                  key={line.t}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25 }}
                  className="flex"
                >
                  <span className="text-text-dim mr-3 shrink-0">[{line.t}]</span>
                  <span className="text-text-secondary flex-1">
                    {line.label}
                  </span>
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
                  transition={{ delay: 0.2 }}
                  className="flex mt-1.5"
                >
                  <span className="text-cyan mr-3">$</span>
                  <span className="text-text-primary caret">
                    ready
                  </span>
                </motion.div>
              )}
            </div>

            {/* Peer viz */}
            <div className="border-t border-border bg-ink/40 px-2 pt-2 pb-1">
              <PeerConnectionViz autoDemo height={200} />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom edge fade into next section */}
      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent to-ink z-[2] pointer-events-none" />
    </section>
  );
}

function Logo() {
  return (
    <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden>
      <rect width="32" height="32" rx="6" fill="#050507" />
      <path
        d="M16 6 L26 24 L6 24 Z"
        stroke="#00f0ff"
        strokeWidth="2"
        fill="none"
        style={{ filter: 'drop-shadow(0 0 4px #00f0ff)' }}
      />
      <circle cx="16" cy="20" r="1.6" fill="#ff2e93" style={{ filter: 'drop-shadow(0 0 3px #ff2e93)' }} />
    </svg>
  );
}

function Stat({ k, v }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="text-text-dim">{k}</span>
      <span className="text-cyan/90">{v}</span>
    </span>
  );
}
