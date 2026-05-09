import React, { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';

/**
 * Two animated peer nodes (cyan + magenta) connected by a glowing curved wire.
 * Packets travel along the curve in the direction of an active transfer.
 *
 * Props:
 *  - status: 'idle' | 'connecting' | 'connected' | 'transferring'
 *  - direction: 'tx' | 'rx' | 'both'   (only used when transferring)
 *  - latency: number | null            (informational, drives glow intensity)
 *  - labelLeft / labelRight: short text under each node
 *  - autoDemo: when true, alternate between idle/connecting/connected/transferring
 *  - height: pixel height of svg viewport
 */
export default function PeerConnectionViz({
  status = 'connected',
  direction = 'both',
  latency = null,
  labelLeft = 'A',
  labelRight = 'B',
  autoDemo = false,
  height = 220,
  className = ''
}) {
  const [demoStatus, setDemoStatus] = useState('connecting');
  const [demoDir, setDemoDir] = useState('tx');

  useEffect(() => {
    if (!autoDemo) return undefined;
    const seq = [
      { s: 'connecting', d: 'tx', t: 1400 },
      { s: 'connected', d: 'tx', t: 1200 },
      { s: 'transferring', d: 'tx', t: 2600 },
      { s: 'connected', d: 'tx', t: 900 },
      { s: 'transferring', d: 'rx', t: 2600 },
      { s: 'connected', d: 'rx', t: 1100 }
    ];
    let i = 0;
    let timer;
    const step = () => {
      const cur = seq[i % seq.length];
      setDemoStatus(cur.s);
      setDemoDir(cur.d);
      timer = setTimeout(() => {
        i += 1;
        step();
      }, cur.t);
    };
    step();
    return () => clearTimeout(timer);
  }, [autoDemo]);

  const s = autoDemo ? demoStatus : status;
  const dir = autoDemo ? demoDir : direction;

  // Wire opacity / dash by status
  const wireOpacity = s === 'idle' ? 0.18 : s === 'connecting' ? 0.45 : 0.85;
  const wireStroke = s === 'idle' ? '#1a1a35' : 'url(#wireGradient)';
  const wireDash = s === 'connecting' ? '4 8' : '0';

  // Latency glow strength (hint, optional)
  const glowStrength =
    latency == null ? 0.8 : latency < 60 ? 1 : latency < 200 ? 0.7 : 0.45;

  return (
    <div className={clsx('relative w-full', className)} style={{ height }}>
      <svg
        viewBox="0 0 600 240"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden
      >
        <defs>
          <linearGradient id="wireGradient" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#9b6cff" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ff2e93" stopOpacity="0.95" />
          </linearGradient>
          <radialGradient id="cyanNode" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00f0ff" stopOpacity="1" />
            <stop offset="60%" stopColor="#00f0ff" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#00f0ff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="magentaNode" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ff2e93" stopOpacity="1" />
            <stop offset="60%" stopColor="#ff2e93" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#ff2e93" stopOpacity="0" />
          </radialGradient>
          <filter id="softBlur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2" />
          </filter>
        </defs>

        {/* Wire: cubic-bezier curve from cyan node to magenta node */}
        <path
          id="peerWire"
          d="M 110 120 C 220 30, 380 210, 490 120"
          fill="none"
          stroke={wireStroke}
          strokeWidth={2}
          strokeDasharray={wireDash}
          opacity={wireOpacity * glowStrength}
          style={{
            filter: 'drop-shadow(0 0 6px rgba(0,240,255,0.5)) drop-shadow(0 0 10px rgba(255,46,147,0.4))'
          }}
        >
          {s === 'connecting' && (
            <animate
              attributeName="stroke-dashoffset"
              from="0"
              to="-24"
              dur="0.8s"
              repeatCount="indefinite"
            />
          )}
        </path>

        {/* Cyan node (left) */}
        <g>
          <circle cx="110" cy="120" r="42" fill="url(#cyanNode)" opacity="0.7">
            <animate
              attributeName="r"
              values="38;46;38"
              dur="2.4s"
              repeatCount="indefinite"
            />
          </circle>
          <circle
            cx="110"
            cy="120"
            r="14"
            fill="#050507"
            stroke="#00f0ff"
            strokeWidth="2"
            style={{ filter: 'drop-shadow(0 0 8px #00f0ff)' }}
          />
          <circle cx="110" cy="120" r="4" fill="#00f0ff" />
        </g>

        {/* Magenta node (right) */}
        <g>
          <circle
            cx="490"
            cy="120"
            r={s === 'idle' ? 24 : 42}
            fill="url(#magentaNode)"
            opacity={s === 'idle' ? 0.3 : 0.7}
            style={{ transition: 'r 600ms ease, opacity 600ms ease' }}
          >
            {s !== 'idle' && (
              <animate
                attributeName="r"
                values="38;46;38"
                dur="2.4s"
                repeatCount="indefinite"
              />
            )}
          </circle>
          <circle
            cx="490"
            cy="120"
            r="14"
            fill="#050507"
            stroke={s === 'idle' ? '#3a2540' : '#ff2e93'}
            strokeWidth="2"
            style={{
              filter:
                s === 'idle' ? 'none' : 'drop-shadow(0 0 8px #ff2e93)',
              transition: 'all 400ms ease'
            }}
          />
          <circle
            cx="490"
            cy="120"
            r="4"
            fill={s === 'idle' ? '#3a2540' : '#ff2e93'}
            style={{ transition: 'fill 400ms ease' }}
          />
        </g>

        {/* Packets — only when transferring */}
        {s === 'transferring' && (dir === 'tx' || dir === 'both') && (
          <>
            <Packet color="#00f0ff" delay={0} />
            <Packet color="#00f0ff" delay={0.4} />
            <Packet color="#00f0ff" delay={0.8} />
          </>
        )}
        {s === 'transferring' && (dir === 'rx' || dir === 'both') && (
          <>
            <Packet color="#ff2e93" delay={0.2} reverse />
            <Packet color="#ff2e93" delay={0.6} reverse />
            <Packet color="#ff2e93" delay={1.0} reverse />
          </>
        )}
      </svg>

      {/* Labels */}
      <div className="absolute left-0 right-0 bottom-2 flex items-center justify-between px-6 font-mono text-[10px] uppercase tracking-[0.25em] text-text-secondary">
        <span className="flex items-center gap-1.5">
          <span className="h-1 w-1 rounded-full bg-cyan shadow-glow-cyan-soft" />
          peer {labelLeft}
        </span>
        <span className="text-text-dim">
          {s === 'idle' && 'awaiting peer'}
          {s === 'connecting' && 'handshake…'}
          {s === 'connected' && 'wss · live'}
          {s === 'transferring' && 'transfer'}
        </span>
        <span className="flex items-center gap-1.5">
          peer {labelRight}
          <span
            className={clsx(
              'h-1 w-1 rounded-full',
              s === 'idle'
                ? 'bg-text-dim'
                : 'bg-magenta shadow-glow-magenta-soft'
            )}
          />
        </span>
      </div>
    </div>
  );
}

function Packet({ color, delay = 0, reverse = false }) {
  return (
    <circle
      r="3"
      fill={color}
      style={{
        filter: `drop-shadow(0 0 6px ${color})`
      }}
    >
      <animateMotion
        dur="1.2s"
        repeatCount="indefinite"
        begin={`${delay}s`}
        keyPoints={reverse ? '1;0' : '0;1'}
        keyTimes="0;1"
        calcMode="linear"
      >
        <mpath xlinkHref="#peerWire" />
      </animateMotion>
      <animate
        attributeName="opacity"
        values="0;1;1;0"
        keyTimes="0;0.1;0.9;1"
        dur="1.2s"
        repeatCount="indefinite"
        begin={`${delay}s`}
      />
    </circle>
  );
}
