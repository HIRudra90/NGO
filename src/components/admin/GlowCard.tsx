import { GLOW_BG, GLOW_RING } from './glowTheme';

interface GlowCardProps {
  children: React.ReactNode;
  className?: string;
  /** Hex color used to tint the glow border/shadow. Defaults to brushed silver. */
  accent?: string;
  onClick?: () => void;
}

/** Shiny silver/white gradient card — the base surface for every Admin page. */
export default function GlowCard({ children, className = '', accent, onClick }: GlowCardProps) {
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl p-5 text-gray-900 relative overflow-hidden border border-white/60 ${className}`}
      style={{
        background: GLOW_BG,
        boxShadow: accent ? `0 0 0 1px ${accent}40, 0 0 36px ${accent}22` : GLOW_RING,
      }}
    >
      {children}
    </div>
  );
}
