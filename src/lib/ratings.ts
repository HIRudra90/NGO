// @ts-nocheck
import { SupabaseClient } from '@supabase/supabase-js';

/**
 * Recalculates and updates the donor's average rating in the `donors` table.
 * Takes into account ratings given by NGOs for food/donations and auto 5-star financial support donations.
 */
export async function updateDonorRating(supabase: SupabaseClient, donorId: string) {
  if (!donorId) return;

  try {
    // Fetch all donations by this donor
    const { data: donations } = await supabase
      .from('donations')
      .select('id, category, description, pickups(food_rating, donor_rating, rating)')
      .eq('donor_id', donorId);

    if (!donations || donations.length === 0) return;

    const ratings: number[] = [];

    for (const d of donations) {
      const isFinancial = d.category === 'financial_support' || d.description?.includes('[Financial Support');
      if (isFinancial) {
        // Financial donations are auto 5-star
        ratings.push(5);
      } else if (d.pickups && d.pickups.length > 0) {
        for (const p of d.pickups) {
          const r = p.food_rating ?? p.donor_rating ?? p.rating;
          if (typeof r === 'number' && r > 0) {
            ratings.push(r);
          }
        }
      }
    }

    if (ratings.length > 0) {
      const avg = Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10;
      await supabase
        .from('donors')
        .update({ rating: avg })
        .eq('id', donorId);
    }
  } catch (err) {
    console.error('Error updating donor rating:', err);
  }
}

/**
 * Recalculates and updates the NGO's average rating in the `ngos` table.
 * Takes into account ratings given by donors for volunteers/NGO performance.
 */
export async function updateNgoRating(supabase: SupabaseClient, ngoId: string) {
  if (!ngoId) return;

  try {
    const { data: pickups } = await supabase
      .from('pickups')
      .select('rating, volunteer_rating')
      .eq('ngo_id', ngoId);

    if (!pickups || pickups.length === 0) return;

    const ratings: number[] = [];
    for (const p of pickups) {
      const r = p.volunteer_rating ?? p.rating;
      if (typeof r === 'number' && r > 0) {
        ratings.push(r);
      }
    }

    if (ratings.length > 0) {
      const avg = Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10;
      await supabase
        .from('ngos')
        .update({ rating: avg })
        .eq('id', ngoId);
    }
  } catch (err) {
    console.error('Error updating NGO rating:', err);
  }
}

/**
 * Submits a rating for a volunteer (by a donor) and updates the NGO rating.
 */
export async function submitPickupVolunteerRating(supabase: SupabaseClient, pickupId: string, stars: number) {
  const { data: pickup, error } = await supabase
    .from('pickups')
    .update({ volunteer_rating: stars, rating: stars })
    .eq('id', pickupId)
    .select('ngo_id')
    .single();

  if (error) throw error;

  if (pickup?.ngo_id) {
    await updateNgoRating(supabase, pickup.ngo_id);
  }

  return pickup;
}

/**
 * Submits a rating for a donor (by an NGO) and updates the donor rating.
 */
export async function submitPickupDonorRating(supabase: SupabaseClient, pickupId: string, stars: number) {
  const { data: pickup, error } = await supabase
    .from('pickups')
    .update({ food_rating: stars, donor_rating: stars })
    .eq('id', pickupId)
    .select('donation_id, donations(donor_id)')
    .single();

  if (error) throw error;

  const donorId = pickup?.donations?.donor_id;
  if (donorId) {
    await updateDonorRating(supabase, donorId);
  }

  return pickup;
}
