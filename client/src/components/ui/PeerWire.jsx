import React from 'react';
import clsx from 'clsx';

/**
 * Compact horizontal peer wire for inline use in headers/toolbars.
 * Two endpoint dots + a glowing line between them. Latency drives glow strength.
 *
 *   left dot ─────────── right dot
 *
 * Props:
 *  - connected: bool
 *  - latency:   number | null
 *  - burst:     null | 'tx' | 'rx'   (renders a quick packet animation in dir)
 */
export default function PeerWire({
  connected = false,
  latency = null,
  burst = null,
  className = ''
}) {
  const glow =
    latency == null ? 0.7 : latency < 60 ? 1 : latency < 200 ? 0.7 : 0.45;

  return (
    <div className={clsx('relative flex items-center', className)}>
      {/* left endpoint */}
      <span
        className={clsx(
          'h-2 w-2 rounded-full shrink-0',
          'bg-cyan',
          connected ? 'shadow-glow-cyan-soft animate-pulseDot' : 'opacity-40'
        )}
      />

      {/* wire */}
      <svg
        viewBox="0 0 200 12"
        className="mx-1.5 h-3 w-[120px] sm:w-[180px]"
        preserveAspectRatio="none"
        aria-hidden
      >
        <defs>
          <linearGradient id="pwGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#00f0ff" stopOpacity={connected ? 0.95 : 0.25} />
            <stop offset="50%" stopColor="#9b6cff" stopOpacity={connected ? 0.85 : 0.2} />
            <stop offset="100%" stopColor="#ff2e93" stopOpacity={connected ? 0.95 : 0.25} />
          </linearGradient>
        </defs>
        <line
          id="pwLine"
          x1="0"
          y1="6"
          x2="200"
          y2="6"
          stroke="url(#pwGrad)"
          strokeWidth={connected ? 1.5 : 1}
          opacity={connected ? glow : 0.4}
          style={{
            filter: connected
              ? 'drop-shadow(0 0 3px rgba(0,240,255,0.6)) drop-shadow(0 0 5px rgba(255,46,147,0.45))'
              : 'none'
          }}
          strokeDasharray={connected ? '0' : '3 4'}
        >
          {!connected && (
            <animate
              attributeName="stroke-dashoffset"
              from="0"
              to="-14"
              dur="0.9s"
              repeatCount="indefinite"
            />
          )}
        </line>
        {burst === 'tx' && <BurstPacket color="#00f0ff" reverse={false} />}
        {burst === 'rx' && <BurstPacket color="#ff2e93" reverse />}
      </svg>

      {/* right endpoint */}
      <span
        className={clsx(
          'h-2 w-2 rounded-full shrink-0',
          connected
            ? 'bg-magenta shadow-glow-magenta-soft animate-pulseDot'
            : 'bg-text-dim opacity-50'
        )}
      />
    </div>
  );
}

function BurstPacket({ color, reverse }) {
  return (
    <circle
      r="2.5"
      cy="6"
      fill={color}
      style={{ filter: `drop-shadow(0 0 5px ${color})` }}
    >
      <animate
        attributeName="cx"
        from={reverse ? 200 : 0}
        to={reverse ? 0 : 200}
        dur="0.8s"
        repeatCount="3"
      />
      <animate
        attributeName="opacity"
        values="0;1;1;0"
        keyTimes="0;0.15;0.85;1"
        dur="0.8s"
        repeatCount="3"
      />
    </circle>
  );
}
