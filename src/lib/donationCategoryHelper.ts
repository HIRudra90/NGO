// @ts-nocheck

export const CATEGORY_EMOJI: Record<string, string> = {
  food: '🍱', cloth: '👕', blanket: '🧣',
  medicine: '💊', tree: '🌳', financial_support: '💰',
  cooked: '🍱', raw: '🥩', bakery: '🥖',
  vegetables: '🥦', fruits: '🍎', dairy: '🥛',
  canned: '🥫', mixed: '🍽️', other: '📦',
};

export interface ParsedDonationCategory {
  category: string;
  cause?: string;
  amount?: number;
  paymentMethod?: string;
  cleanDescription: string;
}

/** Parses encoded category & cause metadata stored in the description string */
export function parseDonationCategory(rawCategory: string, description: string | null | undefined): ParsedDonationCategory {
  let category = rawCategory || 'food';
  let cause: string | undefined;
  let amount: number | undefined;
  let paymentMethod: string | undefined;
  let cleanDescription = description || '';

  if (description && description.startsWith('[Category:')) {
    const matchCat = description.match(/\[Category:\s*([^\]]+)\]/);
    if (matchCat) category = matchCat[1].trim();

    const matchCause = description.match(/\[Cause:\s*([^\]]+)\]/);
    if (matchCause) cause = matchCause[1].trim();

    const matchAmount = description.match(/\[Amount:\s*([^\]]+)\]/);
    if (matchAmount) amount = parseFloat(matchAmount[1]);

    const matchPayment = description.match(/\[Payment:\s*([^\]]+)\]/);
    if (matchPayment) paymentMethod = matchPayment[1].trim();

    // Strip bracket tags to get clean description text for display
    cleanDescription = description.replace(/\[(Category|Cause|Amount|Payment):\s*[^\]]+\]/g, '').trim();
  } else if (category === 'cooked' || category === 'raw' || category === 'bakery' || category === 'vegetables' || category === 'fruits' || category === 'dairy' || category === 'canned' || category === 'mixed') {
    category = 'food';
  }

  return { category, cause, amount, paymentMethod, cleanDescription };
}

/** Formats structured description tag for DB insertion */
export function formatDonationDescription(category: string, cause?: string, amount?: number, paymentMethod?: string, notes?: string): string {
  let tag = `[Category: ${category}]`;
  if (cause) tag += `[Cause: ${cause}]`;
  if (amount) tag += `[Amount: ${amount}]`;
  if (paymentMethod) tag += `[Payment: ${paymentMethod}]`;
  if (notes && notes.trim()) tag += ` ${notes.trim()}`;
  return tag;
}
