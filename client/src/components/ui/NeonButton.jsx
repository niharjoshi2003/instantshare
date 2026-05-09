import React, { useRef } from 'react';
import clsx from 'clsx';

/**
 * Neon CTA button with magnetic hover and glow.
 *
 * Variants:
 *  - "primary"  - cyan-on-ink solid pill, strong glow
 *  - "ghost"    - transparent, magenta border, magenta hover glow
 *  - "outline"  - ink with cyan outline, subtle glow
 *
 * Sizes: "sm" | "md" | "lg"
 */
export default function NeonButton({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  asChild = false,
  href,
  onClick,
  type = 'button',
  disabled = false,
  trailing,
  leading,
  ...rest
}) {
  const ref = useRef(null);

  const handleMove = (e) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    el.style.transform = `translate3d(${x * 0.08}px, ${y * 0.08}px, 0)`;
  };
  const handleLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = 'translate3d(0,0,0)';
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3.5 text-base'
  };

  const variants = {
    primary: clsx(
      'bg-cyan text-ink font-semibold',
      'hover:shadow-glow-cyan-strong hover:bg-cyan',
      'border border-cyan/60'
    ),
    ghost: clsx(
      'bg-transparent text-magenta border border-magenta/50',
      'hover:bg-magenta/10 hover:shadow-glow-magenta-soft hover:border-magenta'
    ),
    outline: clsx(
      'bg-ink/40 text-cyan border border-cyan/40',
      'hover:bg-cyan/10 hover:shadow-glow-cyan-soft hover:border-cyan'
    )
  };

  const base = clsx(
    'group relative inline-flex items-center justify-center gap-2',
    'font-mono uppercase tracking-[0.18em]',
    'rounded-btn select-none whitespace-nowrap',
    'transition-all duration-200 ease-out',
    'will-change-transform',
    'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:shadow-none',
    sizes[size],
    variants[variant],
    className
  );

  const content = (
    <>
      {leading && <span className="shrink-0">{leading}</span>}
      <span>{children}</span>
      {trailing && (
        <span className="shrink-0 transition-transform duration-200 group-hover:translate-x-0.5">
          {trailing}
        </span>
      )}
    </>
  );

  if (href && !disabled) {
    return (
      <a
        ref={ref}
        href={href}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        className={base}
        {...rest}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={base}
      {...rest}
    >
      {content}
    </button>
  );
}
