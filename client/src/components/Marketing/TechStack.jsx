import React from 'react';
import { SectionHeader } from './Bento.jsx';

const STACK = [
  { name: 'React 18', kind: 'frontend' },
  { name: 'Vite', kind: 'tooling' },
  { name: 'TailwindCSS', kind: 'styling' },
  { name: 'Framer Motion', kind: 'motion' },
  { name: 'Socket.io', kind: 'realtime' },
  { name: 'Express', kind: 'server' },
  { name: 'Node 18+', kind: 'runtime' },
  { name: 'Vercel', kind: 'host' },
  { name: 'Render', kind: 'host' }
];

export default function TechStack() {
  // Duplicate the list to create a seamless loop
  const loop = [...STACK, ...STACK];

  return (
    <section id="stack" className="relative px-0 py-24 overflow-hidden">
      <div className="px-6 lg:px-10">
        <SectionHeader
          eyebrow="under the hood"
          title="A small, sharp stack."
          subtitle="No frameworks chasing trends. Just the primitives this problem actually needs."
        />
      </div>

      <div className="mt-12 marquee-mask">
        <div className="flex gap-3 animate-marquee w-max">
          {loop.map((item, i) => (
            <Pill key={`${item.name}-${i}`} item={item} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Pill({ item }) {
  return (
    <div className="group flex items-center gap-3 rounded-full border border-border bg-card/50 px-5 py-2.5 hover:border-cyan/40 hover:shadow-glow-cyan-soft transition-all duration-300">
      <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-text-dim group-hover:text-cyan/80 transition-colors">
        {item.kind}
      </span>
      <span className="h-1 w-1 rounded-full bg-text-dim group-hover:bg-cyan transition-colors" />
      <span className="font-display text-sm font-medium text-text-primary tracking-tight">
        {item.name}
      </span>
    </div>
  );
}
