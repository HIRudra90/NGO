// Shared dark "glow" theme tokens for the whole NGO section.
export const GLOW_BG = 'linear-gradient(135deg, #0f0c29 0%, #1a1a3d 55%, #0c0c1d 100%)';
export const GLOW_PAGE_BG = 'linear-gradient(160deg, #0a0a1a 0%, #11102b 50%, #0a0a1a 100%)';
export const GLOW_RING = '0 0 0 1px rgba(99,102,241,0.25), 0 0 40px rgba(99,102,241,0.12)';

export const GLOW_COLORS = {
  blue: '#3b82f6',
  green: '#22c55e',
  amber: '#f59e0b',
  purple: '#8b5cf6',
  red: '#ef4444',
  cyan: '#06b6d4',
  indigo: '#6366f1',
} as const;

export type GlowColorKey = keyof typeof GLOW_COLORS;
