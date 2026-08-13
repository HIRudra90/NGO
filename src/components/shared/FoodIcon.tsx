'use client';
import { useState } from 'react';
import Image from 'next/image';

const CATEGORY_EMOJI: Record<string, string> = {
  food: '🍱', cloth: '👕', blanket: '🧣',
  medicine: '💊', tree: '🌳', financial_support: '💰',
  // Legacy categories (backward compat)
  cooked: '🍱', raw: '🥩', bakery: '🍞',
  vegetables: '🥦', fruits: '🍊', dairy: '🥛',
  canned: '🥫', mixed: '🍽️', other: '📦',
};

export function getCategoryEmoji(category: string): string {
  return CATEGORY_EMOJI[category] || '🍴';
}

interface FoodIconProps {
  category: string;
  photoUrl?: string | null;
  size?: number;
  rounded?: string;
  className?: string;
}

/** Shows the donation's first uploaded photo as a thumbnail; falls back to a category emoji if no photo exists or it fails to load. */
export default function FoodIcon({ category, photoUrl, size = 36, rounded = 'rounded-xl', className = '' }: FoodIconProps) {
  const [errored, setErrored] = useState(false);
  const showPhoto = !!photoUrl && !errored;

  return (
    <div
      className={`${rounded} overflow-hidden flex items-center justify-center bg-brand-50 shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      {showPhoto ? (
        <Image
          src={photoUrl as string}
          alt=""
          width={size}
          height={size}
          className="w-full h-full object-cover"
          onError={() => setErrored(true)}
        />
      ) : (
        <span style={{ fontSize: size * 0.55 }}>{getCategoryEmoji(category)}</span>
      )}
    </div>
  );
}
