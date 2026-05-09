import React from 'react';

/**
 * Synthwave perspective grid that sits at the bottom of the hero.
 * Pure CSS 3D transform — no Three.js.
 */
export default function GridFloor({ className = '' }) {
  return (
    <div
      className={`pointer-events-none absolute left-0 right-0 bottom-0 h-[55vh] overflow-hidden ${className}`}
      aria-hidden
    >
      {/* Horizon glow line */}
      <div
        className="absolute left-0 right-0 top-0 h-[2px]"
        style={{
          background:
            'linear-gradient(90deg, transparent, rgba(255, 46, 147, 0.7), rgba(0, 240, 255, 0.7), transparent)',
          boxShadow:
            '0 0 18px rgba(0, 240, 255, 0.5), 0 0 40px rgba(255, 46, 147, 0.35)'
        }}
      />
      {/* Sun above the grid */}
      <div
        className="absolute left-1/2 -translate-x-1/2 top-[-220px] h-[300px] w-[300px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 46, 147, 0.35), transparent 70%)'
        }}
      />
      {/* Receding grid */}
      <div className="absolute inset-0 grid-floor" />
      {/* Bottom fade */}
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink to-transparent" />
    </div>
  );
}
