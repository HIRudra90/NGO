// Shiny "brushed silver / white" theme tokens for the Admin panel — mirrors the
// donor/NGO Glow* component pattern but in a metallic silver palette instead of
// green (donor) or indigo (NGO), per the reference image.
export const GLOW_BG = 'linear-gradient(135deg, #f4f6f8 0%, #e7ebef 45%, #d7dde3 100%)';
export const GLOW_PAGE_BG = 'linear-gradient(160deg, #eef1f4 0%, #e2e7ec 50%, #d4dae0 100%)';
export const GLOW_RING = '0 0 0 1px rgba(148,163,184,0.5), 0 0 40px rgba(148,163,184,0.25)';

export const GLOW_COLORS = {
  silver: '#94a3b8',
  steel: '#64748b',
  slate: '#475569',
  blue: '#3b82f6',
  green: '#22c55e',
  amber: '#f59e0b',
  purple: '#8b5cf6',
  red: '#ef4444',
  /** Primary accent for this section. */
  indigo: '#64748b',
} as const;

export type GlowColorKey = keyof typeof GLOW_COLORS;

export const STATUS_HEX: Record<string, string> = {
  available: '#22c55e',
  accepted: '#3b82f6',
  in_transit: '#f59e0b',
  completed: '#94a3b8',
  delivered: '#94a3b8',
  expired: '#ef4444',
  cancelled: '#6b7280',
  open: '#ef4444',
  reviewed: '#f59e0b',
  resolved: '#22c55e',
};
