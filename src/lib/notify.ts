// @ts-nocheck
// Shared helpers to create rows in the `notifications` table from anywhere
// donor- or NGO-facing actions happen (post donation, accept, status change).

export async function notifyUser(supabase, userId, type, title, body, data) {
  if (!userId) return;
  await supabase.from('notifications').insert({
    user_id: userId,
    type,
    title,
    body: body ?? null,
    data: data ?? null,
  });
}

export async function notifyUsers(supabase, userIds, type, title, body, data) {
  const rows = (userIds || [])
    .filter(Boolean)
    .map(userId => ({ user_id: userId, type, title, body: body ?? null, data: data ?? null }));
  if (rows.length) await supabase.from('notifications').insert(rows);
}

// Resolve the donor's auth user_id from a donation id, then notify them.
export async function notifyDonorForDonation(supabase, donationId, type, title, body, data) {
  const { data: donation } = await supabase
    .from('donations')
    .select('donor_id, donors(user_id)')
    .eq('id', donationId)
    .single();

  const userId = donation?.donors?.user_id;
  if (userId) await notifyUser(supabase, userId, type, title, body, data);
}

// Defensive cleanup for notifications created before a donation was accepted/expired/cancelled —
// e.g. if the app crashed mid-accept, or the donation simply expired with no explicit action.
// Returns the list with any stale "new_donation" entries removed (and deletes them from the DB too).
export async function pruneStaleDonationNotifications(supabase, notifications) {
  const candidates = notifications.filter(n => n.type === 'new_donation' && n.data?.donation_id);
  if (candidates.length === 0) return notifications;

  const donationIds = [...new Set(candidates.map(n => n.data.donation_id))];
  const { data: donations } = await supabase
    .from('donations')
    .select('id, status, expires_at')
    .in('id', donationIds);

  const now = Date.now();
  const staleDonationIds = new Set(donationIds.filter(id => {
    const d = donations?.find(x => x.id === id);
    return !d || d.status !== 'available' || new Date(d.expires_at).getTime() <= now;
  }));

  const staleNotifIds = candidates.filter(n => staleDonationIds.has(n.data.donation_id)).map(n => n.id);
  if (staleNotifIds.length === 0) return notifications;

  await supabase.from('notifications').delete().in('id', staleNotifIds);
  return notifications.filter(n => !staleNotifIds.includes(n.id));
}

// Remove "new donation available" notifications once a donation is no longer actually available
// (accepted, expired, cancelled) — keeps "View & accept on map" links from going stale.
export async function archiveDonationNotifications(supabase, donationId, types = ['new_donation']) {
  if (!donationId) return;
  await supabase
    .from('notifications')
    .delete()
    .filter('data->>donation_id', 'eq', donationId)
    .in('type', types);
}

// Notify every NGO (or a single specific one) that a new donation is available.
export async function notifyNgosOfNewDonation(supabase, donation, targetNgoId) {
  if (targetNgoId) {
    // Direct-to-NGO donations create a pickup immediately, so this is informational, not actionable
    // like a broadcast "new_donation" — it must never imply there's still something to accept.
    const { data: ngo } = await supabase.from('ngos').select('user_id, org_name').eq('id', targetNgoId).single();
    if (ngo?.user_id) {
      await notifyUser(
        supabase, ngo.user_id, 'donation_assigned_direct',
        'A donor selected you directly!',
        `${donation.food_name} (${donation.quantity_kg} kg) was sent directly to your NGO and is now in your Pickups.`,
        { donation_id: donation.id }
      );
    }
    return;
  }

  const { data: ngos } = await supabase.from('ngos').select('user_id');
  const userIds = (ngos || []).map(n => n.user_id);
  await notifyUsers(
    supabase, userIds, 'new_donation',
    'New donation available nearby',
    `${donation.food_name} (${donation.quantity_kg} kg) was just posted.`,
    { donation_id: donation.id }
  );
}
