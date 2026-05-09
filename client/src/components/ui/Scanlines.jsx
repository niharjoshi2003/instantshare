import React from 'react';

/** Subtle CRT scanline overlay. */
export default function Scanlines({ className = '', opacity = 0.06 }) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 ${className}`}
      aria-hidden
      style={{
        backgroundImage: `repeating-linear-gradient(
          0deg,
          rgba(0, 240, 255, ${opacity}) 0px,
          rgba(0, 240, 255, ${opacity}) 1px,
          transparent 1px,
          transparent 4px
        )`,
        mixBlendMode: 'overlay',
        zIndex: 4
      }}
    />
  );
}
