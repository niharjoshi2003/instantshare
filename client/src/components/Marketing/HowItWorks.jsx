import React from 'react';
import { motion } from 'framer-motion';
import { Hash, Link2, Send } from 'lucide-react';
import { SectionHeader } from './Bento.jsx';

const STEPS = [
  {
    n: '01',
    icon: <Hash className="h-5 w-5" />,
    title: 'Open a room.',
    body: 'You get a friendly code like wolf-river-42. No login. Memorable enough to read aloud.',
    accent: 'cyan'
  },
  {
    n: '02',
    icon: <Link2 className="h-5 w-5" />,
    title: 'Share the code.',
    body: 'The other browser joins. A websocket handshake stitches both sides into the same room.',
    accent: 'magenta'
  },
  {
    n: '03',
    icon: <Send className="h-5 w-5" />,
    title: 'Drop or paste.',
    body: 'Files and text relay through the server in real time. Disconnect and the session evaporates.',
    accent: 'cyan'
  }
];

export default function HowItWorks() {
  return (
    <section id="how" className="relative px-6 lg:px-10 py-24">
      <SectionHeader
        eyebrow="how it works"
        title="Three steps. No surprises."
        subtitle="A flow you could teach a non-technical person in fifteen seconds."
      />

      <div className="mt-16 max-w-6xl mx-auto">
        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Connecting wire (only on md+) */}
          <div
            aria-hidden
            className="hidden md:block absolute inset-x-12 top-[44px] h-px"
            style={{
              background:
                'linear-gradient(90deg, transparent, rgba(0,240,255,0.5) 20%, rgba(155,108,255,0.5) 50%, rgba(255,46,147,0.5) 80%, transparent)',
              boxShadow: '0 0 12px rgba(0,240,255,0.3)'
            }}
          />
          {STEPS.map((s, i) => (
            <Step key={s.n} step={s} delay={0.05 * i} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Step({ step, delay }) {
  const ring =
    step.accent === 'cyan'
      ? 'border-cyan/50 text-cyan shadow-glow-cyan-soft'
      : 'border-magenta/50 text-magenta shadow-glow-magenta-soft';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      className="relative"
    >
      <div className="flex flex-col items-start gap-4">
        <div
          className={`relative z-10 inline-flex h-[88px] w-[88px] items-center justify-center rounded-full border bg-ink ${ring}`}
        >
          <div className="absolute -top-2 left-2 font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim">
            {step.n}
          </div>
          {step.icon}
        </div>
        <div>
          <h3 className="font-display text-xl font-semibold text-text-primary">
            {step.title}
          </h3>
          <p className="mt-2 text-sm text-text-secondary leading-relaxed max-w-xs">
            {step.body}
          </p>
        </div>
      </div>
    </motion.div>
  );
}
