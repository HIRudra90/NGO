import { GLOW_BG, GLOW_RING } from './glowTheme';

interface GlowCardProps {
  children: React.ReactNode;
  className?: string;
  /** Hex color used to tint the glow border/shadow. Defaults to sage green. */
  accent?: string;
}

/** Dark gradient card with a soft glowing border — the base surface for every Donor page. */
export default function GlowCard({ children, className = '', accent }: GlowCardProps) {
  return (
    <div
      className={`rounded-2xl p-5 text-white relative overflow-hidden ${className}`}
      style={{
        background: GLOW_BG,
        boxShadow: accent ? `0 0 0 1px ${accent}40, 0 0 36px ${accent}22` : GLOW_RING,
      }}
    >
      {children}
    </div>
  );
}
