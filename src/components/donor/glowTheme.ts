// Shared dark "glow" theme tokens for the whole Donor section.
// Palette source: "ReGrowth" sample — #1B2922 / #1C1C1C / #435146 / #4A6958.
export const GLOW_BG = 'linear-gradient(135deg, #1B2922 0%, #1C1C1C 55%, #141414 100%)';
export const GLOW_PAGE_BG = 'linear-gradient(160deg, #141a16 0%, #1c1c1c 50%, #11140f 100%)';
export const GLOW_RING = '0 0 0 1px rgba(74,105,88,0.4), 0 0 40px rgba(67,81,70,0.2)';

export const GLOW_COLORS = {
  sage: '#4A6958',
  forest: '#435146',
  blue: '#3b82f6',
  green: '#4ade80',
  amber: '#f59e0b',
  gold: '#f59e0b',
  purple: '#8b5cf6',
  red: '#ef4444',
  cyan: '#06b6d4',
  /** Primary accent for this section — used wherever NGO's theme used indigo. */
  indigo: '#4A6958',
} as const;

export type GlowColorKey = keyof typeof GLOW_COLORS;

export const STATUS_HEX: Record<string, string> = {
  available: '#4ade80',
  accepted: '#3b82f6',
  in_transit: '#f59e0b',
  completed: '#9ca3af',
  delivered: '#9ca3af',
  expired: '#ef4444',
  cancelled: '#6b7280',
};
