import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Hash, Send, FileText } from 'lucide-react';
import NeonButton from '../ui/NeonButton.jsx';
import PeerConnectionViz from '../ui/PeerConnectionViz.jsx';
import { SectionHeader } from './Bento.jsx';

/**
 * Neon "monitor" framing a live mini-mockup of the app, with an animated
 * peer-connection viz inside. Doubles as a CTA — click "Open the app" to launch.
 */
export default function DemoPreview({ onLaunch }) {
  return (
    <section id="demo" className="relative px-6 lg:px-10 py-24">
      <SectionHeader
        eyebrow="see it move"
        title="Two browsers, one wire."
        subtitle="Below is what the room looks like in motion. Click launch to try it on a second device."
      />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="mt-14 max-w-5xl mx-auto"
      >
        {/* Monitor frame */}
        <div className="relative">
          <div
            aria-hidden
            className="absolute -inset-6 rounded-[20px] opacity-60 blur-2xl pointer-events-none"
            style={{
              background:
                'linear-gradient(135deg, rgba(0,240,255,0.25), rgba(255,46,147,0.25))'
            }}
          />
          <div className="relative rounded-[14px] border border-border glass-strong overflow-hidden shadow-glow-cyan-soft">
            {/* Title bar */}
            <div className="flex items-center justify-between border-b border-border bg-ink/70 px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-magenta/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-lime/80" />
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim">
                <Hash className="h-3 w-3" />
                wolf-river-42
                <span className="text-text-dim/40">·</span>
                <span className="text-lime">live</span>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim">
                wss · 42ms
              </span>
            </div>

            {/* Body — split view */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 p-3">
              <div className="lg:col-span-7 rounded-card border border-border bg-card/40 p-5 min-h-[260px] flex flex-col">
                <div className="flex items-center gap-2 mb-4 font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim">
                  <Send className="h-3 w-3 text-cyan" />
                  drop zone
                </div>
                <div className="flex-1 rounded-btn border border-dashed border-cyan/30 bg-cyan/[0.03] flex items-center justify-center text-text-secondary text-sm">
                  <span className="font-mono text-cyan/70">
                    drop · paste · type
                  </span>
                </div>
                <div className="mt-3">
                  <PeerConnectionViz autoDemo height={130} />
                </div>
              </div>
              <div className="lg:col-span-5 rounded-card border border-border bg-card/40 p-5 min-h-[260px]">
                <div className="flex items-center gap-2 mb-4 font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim">
                  <FileText className="h-3 w-3 text-magenta" />
                  transfers.log
                </div>
                <ul className="space-y-2 font-mono text-[12px]">
                  <LogRow tag="tx" label="design.fig" status="delivered" />
                  <LogRow tag="rx" label="otp 481-902" status="delivered" />
                  <LogRow tag="tx" label="screenshot.png" status="delivered" />
                  <LogRow tag="rx" label="meeting-notes.md" status="pending" />
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 flex justify-center">
          <NeonButton size="lg" onClick={onLaunch} trailing={<ArrowRight className="h-4 w-4" />}>
            open the app
          </NeonButton>
        </div>
      </motion.div>
    </section>
  );
}

function LogRow({ tag, label, status }) {
  const statusMap = {
    delivered: { color: 'text-lime', glyph: '✓' },
    pending: { color: 'text-cyan', glyph: '◐' }
  };
  const sm = statusMap[status];
  return (
    <li className="flex items-center gap-3 rounded-btn border border-border bg-ink/40 px-2.5 py-1.5">
      <span
        className={
          tag === 'tx'
            ? 'rounded border border-cyan/40 bg-cyan/10 text-cyan px-1.5 py-0 text-[10px] uppercase tracking-widest'
            : 'rounded border border-magenta/40 bg-magenta/10 text-magenta px-1.5 py-0 text-[10px] uppercase tracking-widest'
        }
      >
        {tag}
      </span>
      <span className="text-text-primary truncate flex-1">{label}</span>
      <span className={`${sm.color} text-glow-soft`}>{sm.glyph}</span>
    </li>
  );
}
