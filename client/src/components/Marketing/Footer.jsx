import React from 'react';
import { ArrowRight } from 'lucide-react';
import { GithubIcon } from '../ui/Icons.jsx';
import NeonButton from '../ui/NeonButton.jsx';

export default function Footer({ onLaunch, githubUrl }) {
  return (
    <footer className="relative px-6 lg:px-10 pb-14 pt-10 border-t border-border">
      {/* Final CTA */}
      <div className="relative max-w-5xl mx-auto rounded-card glass border border-border overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 opacity-50"
          style={{
            background:
              'radial-gradient(circle at 20% 30%, rgba(0,240,255,0.18), transparent 50%), radial-gradient(circle at 80% 70%, rgba(255,46,147,0.18), transparent 50%)'
          }}
        />
        <div className="relative px-8 py-12 lg:py-16 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-xl">
            <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Move your file in <span className="text-gradient">six seconds</span>.
            </h3>
            <p className="mt-3 text-text-secondary text-sm sm:text-base">
              Open a room. Send the code. Done. No upgrade prompts, no popups.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <NeonButton size="lg" onClick={onLaunch} trailing={<ArrowRight className="h-4 w-4" />}>
              launch
            </NeonButton>
            <NeonButton
              size="lg"
              variant="ghost"
              href={githubUrl}
              leading={<GithubIcon className="h-4 w-4" />}
            >
              github
            </NeonButton>
          </div>
        </div>
      </div>

      {/* Foot */}
      <div className="mt-10 max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 font-mono text-[11px] uppercase tracking-[0.25em] text-text-dim">
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan animate-pulseDot" />
          instantshare · {new Date().getFullYear()}
        </div>
        <div className="flex items-center gap-4">
          <a
            href={githubUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="hover:text-cyan transition-colors"
          >
            source
          </a>
          <span className="text-text-dim/40">·</span>
          <a href="#features" className="hover:text-cyan transition-colors">
            features
          </a>
          <span className="text-text-dim/40">·</span>
          <a href="#how" className="hover:text-cyan transition-colors">
            how
          </a>
        </div>
        <div className="text-text-dim/70">built in a weekend</div>
      </div>
    </footer>
  );
}
