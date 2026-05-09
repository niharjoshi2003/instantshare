import React from 'react';
import clsx from 'clsx';

export default function StatusBadge({ peerConnected, peerLeft }) {
  let dotColor = 'bg-amber';
  let glow = '';
  let text = 'WAITING';
  let pulse = true;
  let detail = 'no peer';
  let textColor = 'text-amber';

  if (peerConnected) {
    dotColor = 'bg-lime';
    glow = 'shadow-glow-lime';
    text = 'LINKED';
    pulse = false;
    detail = 'peer ok';
    textColor = 'text-lime';
  } else if (peerLeft) {
    dotColor = 'bg-magenta';
    glow = 'shadow-glow-magenta-soft';
    text = 'CLOSED';
    pulse = false;
    detail = 'peer left';
    textColor = 'text-magenta';
  }

  return (
    <div className="flex items-center gap-2 px-2.5 py-1 bg-ink/60 border border-border rounded-btn font-mono">
      <span className="relative flex w-2 h-2">
        {pulse && (
          <span
            className={clsx(
              'absolute inline-flex h-full w-full rounded-full animate-ping opacity-50',
              dotColor
            )}
          />
        )}
        <span className={clsx('relative inline-flex rounded-full w-2 h-2', dotColor, glow)} />
      </span>
      <span className={clsx('text-[11px] tracking-[0.2em] font-semibold', textColor)}>
        {text}
      </span>
      <span className="text-[11px] text-text-dim border-l border-border pl-2">
        {detail}
      </span>
    </div>
  );
}
