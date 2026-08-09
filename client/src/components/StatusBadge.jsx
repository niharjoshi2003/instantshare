import React from 'react';
import clsx from 'clsx';

const STATES = {
  none: {
    dot: 'bg-amber',
    glow: '',
    text: 'WAITING',
    textColor: 'text-amber',
    detail: 'no peer',
    pulse: true
  },
  online: {
    dot: 'bg-lime',
    glow: 'shadow-glow-lime',
    text: 'LINKED',
    textColor: 'text-lime',
    detail: 'peer ok',
    pulse: false
  },
  reconnecting: {
    dot: 'bg-amber',
    glow: 'shadow-glow-amber',
    text: 'RESYNC',
    textColor: 'text-amber',
    detail: 'peer dropped',
    pulse: true
  },
  left: {
    dot: 'bg-magenta',
    glow: 'shadow-glow-magenta-soft',
    text: 'CLOSED',
    textColor: 'text-magenta',
    detail: 'peer left',
    pulse: false
  }
};

export default function StatusBadge({ peerStatus = 'none', graceSeconds }) {
  const state = STATES[peerStatus] || STATES.none;
  const detail =
    peerStatus === 'reconnecting' && graceSeconds != null
      ? `${graceSeconds}s to rejoin`
      : state.detail;

  return (
    <div className="flex items-center gap-2 px-2.5 py-1 bg-ink/60 border border-border rounded-btn font-mono">
      <span className="relative flex w-2 h-2">
        {state.pulse && (
          <span
            className={clsx(
              'absolute inline-flex h-full w-full rounded-full animate-ping opacity-50',
              state.dot
            )}
          />
        )}
        <span
          className={clsx('relative inline-flex rounded-full w-2 h-2', state.dot, state.glow)}
        />
      </span>
      <span className={clsx('text-[11px] tracking-[0.2em] font-semibold', state.textColor)}>
        {state.text}
      </span>
      <span className="text-[11px] text-text-dim border-l border-border pl-2 tabular-nums">
        {detail}
      </span>
    </div>
  );
}
