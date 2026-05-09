import React from 'react';

/**
 * Animated mesh-gradient backdrop. Uses two slow-orbiting radial blobs.
 * Sits behind content as `absolute inset-0 -z-10` (caller controls placement).
 */
export default function MeshGradient({ className = '', intensity = 'normal' }) {
  const opacity = intensity === 'strong' ? 0.85 : intensity === 'soft' ? 0.4 : 0.6;

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden
    >
      <div
        className="absolute -top-[20%] -left-[10%] h-[60vh] w-[60vh] rounded-full blur-[120px] animate-meshShift"
        style={{
          background:
            'radial-gradient(circle at center, rgba(0, 240, 255, 0.55), transparent 60%)',
          opacity
        }}
      />
      <div
        className="absolute -bottom-[20%] -right-[10%] h-[55vh] w-[55vh] rounded-full blur-[140px] animate-meshShift"
        style={{
          background:
            'radial-gradient(circle at center, rgba(255, 46, 147, 0.45), transparent 60%)',
          opacity,
          animationDirection: 'reverse',
          animationDuration: '22s'
        }}
      />
      <div
        className="absolute top-[40%] left-[35%] h-[40vh] w-[40vh] rounded-full blur-[160px] animate-meshShift"
        style={{
          background:
            'radial-gradient(circle at center, rgba(0, 255, 136, 0.18), transparent 60%)',
          opacity: opacity * 0.55,
          animationDuration: '28s'
        }}
      />
    </div>
  );
}
