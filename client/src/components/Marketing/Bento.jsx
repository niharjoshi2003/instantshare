import React from 'react';
import { motion } from 'framer-motion';
import {
  ShieldCheck,
  Radio,
  HardDrive,
  KeyRound,
  EyeOff,
  Globe2
} from 'lucide-react';
import clsx from 'clsx';

/**
 * Asymmetric bento grid of 6 features. Each card has a unique visual hook
 * (icon, mini-illustration, hover glow). Layout reads as a "spec sheet".
 */
export default function Bento() {
  return (
    <section id="features" className="relative px-6 lg:px-10 py-24">
      <SectionHeader
        eyebrow="capabilities"
        title="Built like a primitive."
        subtitle="Six small choices that add up to a tool you'll actually keep open in a tab."
      />

      <div className="mt-14 grid grid-cols-1 md:grid-cols-6 gap-3 max-w-6xl mx-auto">
        <BentoCard
          className="md:col-span-3 lg:col-span-2 md:row-span-2"
          icon={<ShieldCheck className="h-5 w-5" />}
          accent="cyan"
          title="Zero accounts, zero database."
          body="No signup, no email, no password. Rooms live in memory and die with the last socket. Auditable in 200 lines of server code."
          decoration={<PrivacyDecor />}
        />
        <BentoCard
          className="md:col-span-3 lg:col-span-2"
          icon={<Radio className="h-5 w-5" />}
          accent="magenta"
          title="Real-time websockets."
          body="WebSocket + Socket.io. Sub-100ms relay on a healthy connection."
        />
        <BentoCard
          className="md:col-span-3 lg:col-span-2"
          icon={<HardDrive className="h-5 w-5" />}
          accent="cyan"
          title="50MB per transfer."
          body="Base64 over the socket today. WebRTC DataChannels on the roadmap to lift the cap entirely."
        />
        <BentoCard
          className="md:col-span-2"
          icon={<KeyRound className="h-5 w-5" />}
          accent="magenta"
          title="Friendly room codes."
          body={<span><code className="font-mono text-cyan">wolf-river-42</code> beats a UUID, every time.</span>}
        />
        <BentoCard
          className="md:col-span-2"
          icon={<EyeOff className="h-5 w-5" />}
          accent="cyan"
          title="Cleared on disconnect."
          body="No history, no bucket, no cron. Close the tab and the session is gone."
        />
        <BentoCard
          className="md:col-span-2"
          icon={<Globe2 className="h-5 w-5" />}
          accent="magenta"
          title="Works in any browser."
          body="No native app. Drop on iOS, paste on macOS, send from a friend's laptop in a coffee shop."
        />
      </div>
    </section>
  );
}

export function SectionHeader({ eyebrow, title, subtitle }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-100px' }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className="max-w-3xl mx-auto text-center"
    >
      {eyebrow && (
        <span className="inline-flex items-center gap-2 rounded-full border border-magenta/30 bg-magenta/5 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.3em] text-magenta/90">
          {eyebrow}
        </span>
      )}
      <h2 className="mt-4 font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-4 text-text-secondary text-base sm:text-lg leading-relaxed">
          {subtitle}
        </p>
      )}
    </motion.div>
  );
}

function BentoCard({ className, icon, title, body, accent = 'cyan', decoration }) {
  const accentMap = {
    cyan: {
      iconBg: 'bg-cyan/10 text-cyan border-cyan/30',
      glow: 'hover:shadow-glow-cyan-soft hover:border-cyan/40'
    },
    magenta: {
      iconBg: 'bg-magenta/10 text-magenta border-magenta/30',
      glow: 'hover:shadow-glow-magenta-soft hover:border-magenta/40'
    }
  };
  const a = accentMap[accent];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={clsx(
        'group relative rounded-card border border-border bg-card/40 p-6 overflow-hidden',
        'transition-all duration-300',
        a.glow,
        className
      )}
    >
      {decoration && (
        <div className="absolute inset-0 pointer-events-none opacity-30 group-hover:opacity-60 transition-opacity duration-500">
          {decoration}
        </div>
      )}
      <div className="relative">
        <div
          className={clsx(
            'inline-flex h-9 w-9 items-center justify-center rounded-btn border',
            a.iconBg
          )}
        >
          {icon}
        </div>
        <h3 className="mt-4 font-display text-lg font-semibold text-text-primary leading-snug">
          {title}
        </h3>
        <p className="mt-2 text-sm text-text-secondary leading-relaxed">
          {body}
        </p>
      </div>
    </motion.div>
  );
}

function PrivacyDecor() {
  return (
    <svg
      viewBox="0 0 240 200"
      className="absolute right-0 bottom-0 h-3/4 w-3/4"
      aria-hidden
    >
      <defs>
        <linearGradient id="bd" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#ff2e93" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* concentric rings */}
      {[1, 2, 3, 4].map((i) => (
        <circle
          key={i}
          cx="200"
          cy="180"
          r={30 + i * 28}
          fill="none"
          stroke="url(#bd)"
          strokeWidth="1"
          opacity={0.5 - i * 0.08}
        />
      ))}
      {/* lock dot */}
      <circle cx="200" cy="180" r="4" fill="#00f0ff" style={{ filter: 'drop-shadow(0 0 8px #00f0ff)' }} />
    </svg>
  );
}
