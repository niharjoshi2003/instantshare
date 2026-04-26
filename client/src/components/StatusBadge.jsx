import React from 'react';

export default function StatusBadge({ peerConnected, peerLeft }) {
  let color = 'bg-warn';
  let text = 'WAITING';
  let pulse = true;
  let detail = 'no peer';

  if (peerConnected) {
    color = 'bg-accent';
    text = 'LINKED';
    pulse = false;
    detail = 'peer ok';
  } else if (peerLeft) {
    color = 'bg-danger';
    text = 'CLOSED';
    pulse = false;
    detail = 'peer left';
  }

  return (
    <div className="flex items-center gap-2 px-2.5 py-1 bg-bg border border-border rounded font-mono">
      <span className="relative flex w-2 h-2">
        <span
          className={`absolute inline-flex h-full w-full rounded-full ${color} ${
            pulse ? 'animate-ping opacity-60' : 'opacity-0'
          }`}
        />
        <span className={`relative inline-flex rounded-full w-2 h-2 ${color}`} />
      </span>
      <span className="text-[11px] tracking-widest text-text-primary">{text}</span>
      <span className="text-[11px] text-text-secondary border-l border-border pl-2">
        {detail}
      </span>
    </div>
  );
}
