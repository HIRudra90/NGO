export type Json = string | number | boolean | null | { [key: string]: Json } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; role: 'donor' | 'ngo' | 'admin'; full_name: string | null; phone: string | null; avatar_url: string | null; is_verified: boolean; is_active: boolean; created_at: string; updated_at: string };
        Insert: { id: string; role: 'donor' | 'ngo' | 'admin'; full_name?: string | null; phone?: string | null; avatar_url?: string | null; is_verified?: boolean; is_active?: boolean };
        Update: { role?: 'donor' | 'ngo' | 'admin'; full_name?: string | null; phone?: string | null; avatar_url?: string | null; is_verified?: boolean; is_active?: boolean };
      };
      donors: {
        Row: { id: string; user_id: string; org_name: string; org_type: 'restaurant' | 'hotel' | 'cafe' | 'supermarket' | 'household' | 'event' | 'other' | null; address: string | null; lat: number | null; lng: number | null; rating: number; total_donated: number; created_at: string };
        Insert: { user_id: string; org_name: string; org_type?: string | null; address?: string | null; lat?: number | null; lng?: number | null };
        Update: { org_name?: string; org_type?: string | null; address?: string | null; lat?: number | null; lng?: number | null; rating?: number; total_donated?: number };
      };
      ngos: {
        Row: { id: string; user_id: string; org_name: string; registration_no: string | null; contact_person: string | null; address: string | null; lat: number | null; lng: number | null; coverage_radius: number; capacity_kg: number; is_verified: boolean; verification_doc_url: string | null; created_at: string };
        Insert: { user_id: string; org_name: string; registration_no?: string | null; contact_person?: string | null; address?: string | null; lat?: number | null; lng?: number | null; coverage_radius?: number; capacity_kg?: number };
        Update: { org_name?: string; registration_no?: string | null; contact_person?: string | null; address?: string | null; lat?: number | null; lng?: number | null; coverage_radius?: number; capacity_kg?: number; is_verified?: boolean };
      };
      donations: {
        Row: { id: string; donor_id: string; food_name: string; category: 'food' | 'cloth' | 'blanket' | 'medicine' | 'tree' | 'financial_support' | 'cooked' | 'raw' | 'bakery' | 'vegetables' | 'fruits' | 'dairy' | 'canned' | 'mixed' | 'other'; quantity_kg: number; quantity_pax: number | null; description: string | null; photo_urls: string[] | null; pickup_address: string | null; pickup_lat: number; pickup_lng: number; pickup_from: string; expires_at: string; status: 'available' | 'accepted' | 'in_transit' | 'completed' | 'expired' | 'cancelled'; is_urgent: boolean; created_at: string; updated_at: string; financial_cause?: string | null };
        Insert: { donor_id: string; food_name: string; category: string; quantity_kg: number; quantity_pax?: number | null; description?: string | null; photo_urls?: string[] | null; pickup_address?: string | null; pickup_lat: number; pickup_lng: number; pickup_from: string; expires_at: string };
        Update: { status?: string; food_name?: string; description?: string | null; quantity_kg?: number; photo_urls?: string[] | null };
      };
      pickups: {
        Row: { id: string; donation_id: string; ngo_id: string; volunteer_id: string | null; status: 'assigned' | 'en_route' | 'arrived' | 'collected' | 'delivered'; pickup_at: string | null; delivered_at: string | null; driver_lat: number | null; driver_lng: number | null; notes: string | null; rating: number | null; volunteer_rating: number | null; food_rating: number | null; donor_rating: number | null; created_at: string };
        Insert: { donation_id: string; ngo_id: string; volunteer_id?: string | null; notes?: string | null };
        Update: { volunteer_id?: string | null; status?: string; pickup_at?: string | null; delivered_at?: string | null; driver_lat?: number | null; driver_lng?: number | null; notes?: string | null; rating?: number | null; volunteer_rating?: number | null; food_rating?: number | null; donor_rating?: number | null };
      };
      volunteers: {
        Row: { id: string; ngo_id: string; name: string; phone: string | null; email: string | null; vehicle: string | null; plate_no: string | null; avatar_url: string | null; is_available: boolean; current_lat: number | null; current_lng: number | null; created_at: string };
        Insert: { ngo_id: string; name: string; phone?: string | null; email?: string | null; vehicle?: string | null; plate_no?: string | null; avatar_url?: string | null };
        Update: { name?: string; phone?: string | null; email?: string | null; vehicle?: string | null; plate_no?: string | null; avatar_url?: string | null; is_available?: boolean; current_lat?: number | null; current_lng?: number | null };
      };
      notifications: {
        Row: { id: string; user_id: string; type: string; title: string; body: string | null; data: Json | null; is_read: boolean; created_at: string };
        Insert: { user_id: string; type: string; title: string; body?: string | null; data?: Json | null };
        Update: { is_read?: boolean; body?: string | null };
      };
      analytics_daily: {
        Row: { id: string; date: string; total_donations: number; total_pickups: number; total_kg_saved: number; total_pax_served: number; active_donors: number; active_ngos: number; expired_count: number };
        Insert: { date: string; total_donations?: number; total_pickups?: number; total_kg_saved?: number; total_pax_served?: number; active_donors?: number; active_ngos?: number; expired_count?: number };
        Update: { total_donations?: number; total_pickups?: number; total_kg_saved?: number; total_pax_served?: number; active_donors?: number; active_ngos?: number; expired_count?: number };
      };
      flags: {
        Row: { id: string; reported_by: string | null; entity_type: 'donor' | 'ngo' | 'donation' | null; entity_id: string; reason: string; status: 'open' | 'reviewed' | 'resolved'; admin_note: string | null; created_at: string };
        Insert: { reported_by?: string | null; entity_type?: string | null; entity_id: string; reason: string };
        Update: { status?: string; admin_note?: string | null };
      };
    };
    Functions: {
      nearby_donations: {
        Args: { user_lat: number; user_lng: number; radius_km?: number };
        Returns: Database['public']['Tables']['donations']['Row'][];
      };
    };
  };
};

// Convenience types
export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Donor = Database['public']['Tables']['donors']['Row'];
export type NGO = Database['public']['Tables']['ngos']['Row'];
export type Donation = Database['public']['Tables']['donations']['Row'];
export type Pickup = Database['public']['Tables']['pickups']['Row'];
export type Volunteer = Database['public']['Tables']['volunteers']['Row'];
export type Notification = Database['public']['Tables']['notifications']['Row'];
export type AnalyticsDaily = Database['public']['Tables']['analytics_daily']['Row'];
export type Flag = Database['public']['Tables']['flags']['Row'];

export type DonationWithDonor = Donation & {
  donors: Donor & { profiles: Profile };
};

export type PickupWithDetails = Pickup & {
  donations: DonationWithDonor;
  ngos: NGO;
  volunteers: Volunteer | null;
};
