interface GlowBadgeProps {
  children: React.ReactNode;
  color: string;
  className?: string;
}

/** Small glowing status pill — tinted background/text from a single hex color. */
export default function GlowBadge({ children, color, className = '' }: GlowBadgeProps) {
  return (
    <span
      className={`text-xs font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${className}`}
      style={{ background: `${color}26`, color }}
    >
      {children}
    </span>
  );
}
