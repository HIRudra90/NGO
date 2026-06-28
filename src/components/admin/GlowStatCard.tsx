import { LucideIcon, Package, Clock, CheckCircle2, TrendingUp, Users, Star, ShieldCheck, Flag } from 'lucide-react';
import Link from 'next/link';
import { GLOW_BG, GLOW_COLORS } from './glowTheme';

const iconMap: Record<string, LucideIcon> = {
  package: Package,
  clock: Clock,
  check: CheckCircle2,
  trending: TrendingUp,
  users: Users,
  star: Star,
  shield: ShieldCheck,
  flag: Flag,
};

interface GlowStatCardProps {
  title: string;
  value: string | number;
  sub?: string;
  icon: string | LucideIcon;
  color?: string;
  href?: string;
  onClick?: () => void;
  active?: boolean;
}

/** Shiny silver stat tile — used on Admin dashboard/list pages. */
export default function GlowStatCard({
  title, value, sub, icon, color = GLOW_COLORS.indigo, href, onClick, active,
}: GlowStatCardProps) {
  const Icon = typeof icon === 'string' ? (iconMap[icon] || Package) : icon;
  const content = (
    <>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4" style={{ background: `${color}1f` }}>
        <Icon className="w-5 h-5" style={{ color }} />
      </div>
      <div className="text-2xl font-bold text-gray-900">{value}</div>
      <div className="text-sm text-gray-500 mt-1">{title}</div>
      {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
    </>
  );

  const sharedStyle = {
    background: GLOW_BG,
    boxShadow: active
      ? `0 0 0 1px ${color}80, 0 0 30px ${color}33`
      : `0 0 0 1px rgba(148,163,184,0.35), 0 0 18px rgba(148,163,184,0.12)`,
  };

  if (href) {
    return (
      <Link href={href} className="rounded-2xl p-5 text-left relative overflow-hidden transition-all w-full block cursor-pointer hover:-translate-y-0.5 border border-white/60" style={sharedStyle}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`rounded-2xl p-5 text-left relative overflow-hidden transition-all w-full border border-white/60 ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5' : 'cursor-default'
      }`}
      style={sharedStyle}
    >
      {content}
    </button>
  );
}
