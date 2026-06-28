import { LucideIcon } from 'lucide-react';
import { GLOW_BG, GLOW_COLORS } from './glowTheme';

interface GlowStatCardProps {
  title: string;
  value: string | number;
  sub?: string;
  icon: LucideIcon;
  color?: string;
  onClick?: () => void;
  active?: boolean;
}

/** Dark glowing replacement for the shared StatCard, used on NGO dashboard/analytics pages. */
export default function GlowStatCard({
  title, value, sub, icon: Icon, color = GLOW_COLORS.blue, onClick, active,
}: GlowStatCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`rounded-2xl p-5 text-left relative overflow-hidden transition-all w-full ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5' : 'cursor-default'
      }`}
      style={{
        background: GLOW_BG,
        boxShadow: active
          ? `0 0 0 1px ${color}80, 0 0 30px ${color}40`
          : `0 0 0 1px ${color}30, 0 0 18px ${color}14`,
      }}
    >
      <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4" style={{ background: `${color}22` }}>
        <Icon className="w-5 h-5" style={{ color }} />
      </div>
      <div className="text-2xl font-bold text-white">{value}</div>
      <div className="text-sm text-gray-400 mt-1">{title}</div>
      {sub && <div className="text-xs text-gray-500 mt-0.5">{sub}</div>}
    </button>
  );
}
