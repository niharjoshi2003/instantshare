import React from 'react';
import clsx from 'clsx';

/**
 * Frosted card with an animated cyan/magenta neon edge on hover.
 * Compose with `MeshGradient` or `Scanlines` inside if needed.
 */
export default function NeonCard({
  className = '',
  children,
  as: Tag = 'div',
  glow = 'cyan',
  interactive = true,
  ...rest
}) {
  const glowMap = {
    cyan: 'hover:shadow-glow-cyan-soft',
    magenta: 'hover:shadow-glow-magenta-soft',
    none: ''
  };
  return (
    <Tag
      className={clsx(
        'relative rounded-card glass border border-border',
        interactive && 'transition-all duration-300 ease-out',
        interactive && 'hover:border-borderHi',
        interactive && glowMap[glow],
        interactive && 'neon-edge',
        className
      )}
      {...rest}
    >
      {children}
    </Tag>
  );
}
