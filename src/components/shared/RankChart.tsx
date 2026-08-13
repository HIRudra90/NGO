// @ts-nocheck
'use client';
import { Star, Trophy, Medal, Award } from 'lucide-react';
import { motion } from 'framer-motion';

export interface RankEntry {
  id: string;
  name: string;
  metric: number;          // people fed (donors) or completed pickups (NGOs)
  metricLabel?: string;    // e.g. "people fed" or "pickups completed"
  avgRating: number;       // 0-5
  avatarUrl?: string | null;
}

interface RankChartProps {
  entries: RankEntry[];
  highlightId?: string;
  type: 'donor' | 'ngo';
  theme?: 'dark' | 'light';
  compact?: boolean;
  maxRows?: number;
}

export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(n => (
        <Star
          key={n}
          className={`${n <= Math.round(rating) ? 'fill-amber-400 text-amber-400' : 'text-gray-500'}`}
          style={{ width: size, height: size }}
        />
      ))}
      {rating > 0 && <span className="text-xs ml-1 opacity-70">{rating.toFixed(1)}</span>}
    </div>
  );
}

function RankIcon({ rank }: { rank: number }) {
  if (rank === 1) return <Trophy className="w-5 h-5 text-yellow-400" />;
  if (rank === 2) return <Medal className="w-5 h-5 text-gray-300" />;
  if (rank === 3) return <Award className="w-5 h-5 text-amber-600" />;
  return <span className="text-sm font-bold opacity-60">#{rank}</span>;
}

function getBg(rank: number, isHighlighted: boolean, theme: 'dark' | 'light') {
  if (isHighlighted) {
    return theme === 'dark'
      ? 'bg-amber-400/15 border-amber-400/40'
      : 'bg-amber-50 border-amber-300';
  }
  if (rank === 1) return theme === 'dark' ? 'bg-yellow-400/10 border-yellow-400/30' : 'bg-yellow-50 border-yellow-200';
  if (rank === 2) return theme === 'dark' ? 'bg-gray-400/10 border-gray-400/20' : 'bg-gray-50 border-gray-200';
  if (rank === 3) return theme === 'dark' ? 'bg-amber-600/10 border-amber-600/20' : 'bg-amber-50/50 border-amber-200/50';
  return theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-100';
}

export default function RankChart({ entries, highlightId, type, theme = 'dark', compact = false, maxRows }: RankChartProps) {
  const isDark = theme === 'dark';
  const shown = maxRows ? entries.slice(0, maxRows) : entries;
  const metricUnit = type === 'donor' ? 'people fed' : 'pickups done';

  if (entries.length === 0) {
    return (
      <div className={`text-center py-8 text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
        No rankings available yet.
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {shown.map((entry, i) => {
        const rank = i + 1;
        const isMe = entry.id === highlightId;
        return (
          <motion.div
            key={entry.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03 }}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl border transition-colors ${getBg(rank, isMe, theme)} ${isMe ? 'ring-1 ring-amber-400/60' : ''}`}
          >
            {/* Rank badge */}
            <div className="w-8 h-8 flex items-center justify-center shrink-0">
              <RankIcon rank={rank} />
            </div>

            {/* Avatar */}
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden ${
              isDark ? 'bg-white/10 text-white' : 'bg-gray-100 text-gray-700'
            }`}>
              {entry.avatarUrl ? (
                <img src={entry.avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                entry.name?.charAt(0).toUpperCase() || '?'
              )}
            </div>

            {/* Name + metric */}
            <div className="flex-1 min-w-0">
              <div className={`text-sm font-semibold truncate ${isDark ? 'text-white' : 'text-gray-900'} ${isMe ? 'text-amber-300' : ''}`}>
                {entry.name}
                {isMe && <span className="text-xs font-normal ml-1.5 opacity-70">(You)</span>}
              </div>
              {!compact && (
                <div className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                  {entry.metric.toLocaleString()} {entry.metricLabel || metricUnit}
                </div>
              )}
            </div>

            {/* Stars + metric on right */}
            <div className="flex flex-col items-end gap-0.5 shrink-0">
              <Stars rating={entry.avgRating} size={compact ? 11 : 13} />
              {compact && (
                <span className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                  {entry.metric.toLocaleString()}
                </span>
              )}
            </div>
          </motion.div>
        );
      })}
      {maxRows && entries.length > maxRows && (
        <div className={`text-center text-xs py-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
          +{entries.length - maxRows} more
        </div>
      )}
    </div>
  );
}

