'use client';
import { ButtonHTMLAttributes } from 'react';
import { GLOW_COLORS } from './glowTheme';

interface GlowButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  color?: string;
  variant?: 'solid' | 'outline';
}

/** Glowing pill button used for actions across the Donor section. */
export default function GlowButton({
  color = GLOW_COLORS.indigo,
  variant = 'solid',
  className = '',
  style,
  children,
  ...props
}: GlowButtonProps) {
  const variantStyle =
    variant === 'solid'
      ? {
          background: `linear-gradient(135deg, ${color}, ${color}cc)`,
          boxShadow: `0 0 18px ${color}66, 0 0 0 1px ${color}55`,
          color: '#fff',
        }
      : {
          background: `${color}1a`,
          boxShadow: `0 0 0 1px ${color}55`,
          color,
        };

  return (
    <button
      {...props}
      className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:brightness-100 flex items-center justify-center gap-2 ${className}`}
      style={{ ...variantStyle, ...style }}
    >
      {children}
    </button>
  );
}
