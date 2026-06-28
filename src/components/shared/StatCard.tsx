import { LucideIcon, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import clsx from 'clsx';

interface StatCardProps {
  title: string;
  value: string | number;
  sub?: string;
  icon: LucideIcon;
  color?: 'green' | 'blue' | 'amber' | 'red' | 'purple';
  trend?: { value: number; label: string };
  index?: number;
  href?: string;
  /** Toggle/expand handler for in-page interactions (mutually exclusive with href) */
  onClick?: () => void;
  /** Highlights the card as currently active/expanded, when used with onClick */
  active?: boolean;
}

const colors = {
  green: { bg: 'bg-green-50', icon: 'text-green-600', border: 'border-green-100' },
  blue: { bg: 'bg-blue-50', icon: 'text-blue-600', border: 'border-blue-100' },
  amber: { bg: 'bg-amber-50', icon: 'text-amber-600', border: 'border-amber-100' },
  red: { bg: 'bg-red-50', icon: 'text-red-600', border: 'border-red-100' },
  purple: { bg: 'bg-purple-50', icon: 'text-purple-600', border: 'border-purple-100' },
};

export function StatCard({ title, value, sub, icon: Icon, color = 'green', trend, href, onClick, active }: StatCardProps) {
  const c = colors[color];

  const content = (
    <>
      <div className="flex items-start justify-between mb-4">
        <div className={clsx('w-10 h-10 rounded-xl flex items-center justify-center', c.bg)}>
          <Icon className={clsx('w-5 h-5', c.icon)} />
        </div>
        {trend && (
          <span className={clsx(
            'text-xs font-semibold px-2 py-1 rounded-full',
            trend.value >= 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'
          )}>
            {trend.value >= 0 ? '+' : ''}{trend.value}% {trend.label}
          </span>
        )}
        {(href || onClick) && !trend && (
          <ArrowRight className={clsx(
            'w-4 h-4 transition-all',
            active ? 'text-brand-500 translate-x-0.5' : 'text-gray-300 group-hover:text-gray-500 group-hover:translate-x-0.5'
          )} />
        )}
      </div>
      <div className="text-2xl font-bold text-gray-900">{value}</div>
      <div className="text-sm text-gray-500 mt-1">{title}</div>
      {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="stat-card card-hover group block cursor-pointer hover:border-gray-200 hover:shadow-md transition-all"
      >
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={clsx(
          'stat-card card-hover group block w-full text-left cursor-pointer transition-all',
          active ? 'ring-2 ring-brand-400 border-brand-300' : 'hover:border-gray-200 hover:shadow-md'
        )}
      >
        {content}
      </button>
    );
  }

  return <div className="stat-card card-hover">{content}</div>;
}
