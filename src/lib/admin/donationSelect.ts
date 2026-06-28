/** Full detail select used by both the donations list and single-donation lookup,
 * so the admin detail modal renders identically regardless of how it was reached. */
export const DONATION_DETAIL_SELECT = `id, food_name, category, quantity_kg, quantity_pax, description, status, is_urgent, created_at, updated_at,
  expires_at, pickup_address, pickup_lat, pickup_lng, pickup_from, photo_urls,
  donors ( org_name, org_type, address, rating, profiles ( full_name, phone ) ),
  pickups ( id, status, notes, pickup_at, delivered_at, rating, volunteer_rating, food_rating, donor_rating,
    ngos ( org_name, contact_person, address ),
    volunteers ( name, phone, vehicle, plate_no ) )`;
