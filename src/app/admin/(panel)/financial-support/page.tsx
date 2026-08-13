// @ts-nocheck
import { redirect } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';
import { DollarSign, HeartHandshake, TrendingUp, Users, Star, CheckCircle2 } from 'lucide-react';
import GlowStatCard from '@/components/admin/GlowStatCard';
import { GLOW_COLORS } from '@/components/admin/glowTheme';
import { format } from 'date-fns';

export const revalidate = 0;

export default async function AdminFinancialSupportPage() {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');

  const supabase = createServiceClient();

  // Query all donations that are financial support
  const { data: rawDonations } = await supabase
    .from('donations')
    .select(`
      id, food_name, category, quantity_kg, quantity_pax, description, created_at, status,
      donors ( id, org_name, profiles ( full_name, phone ) )
    `)
    .order('created_at', { ascending: false });

  const financialDonations = (rawDonations || []).filter(d =>
    d.category === 'financial_support' ||
    d.category === 'other' && d.description?.includes('[Financial Support')
  );

  let totalAmount = 0;
  const donorIds = new Set<string>();
  const causeCounts: Record<string, number> = {};

  const items = financialDonations.map(d => {
    const amount = d.quantity_kg || 0;
    totalAmount += amount;
    if (d.donors?.id) donorIds.add(d.donors.id);

    // Extract cause from description or title
    let cause = 'General';
    if (d.description?.includes('[Financial Support →')) {
      const match = d.description.match(/\[Financial Support → ([^\]|]+)/);
      if (match?.[1]) cause = match[1].trim();
    } else if (d.food_name?.includes('(') && d.food_name.includes(')')) {
      const match = d.food_name.match(/\(([^)]+)\)/);
      if (match?.[1]) cause = match[1].replace(' Support', '').trim();
    }
    causeCounts[cause] = (causeCounts[cause] || 0) + 1;

    // Extract payment method
    let method = '💳 Card Payment';
    if (d.description?.includes('Paid via bKash')) method = '📱 bKash';
    else if (d.description?.includes('Paid via Nagad')) method = '📱 Nagad';
    else if (d.description?.includes('Paid via Rocket')) method = '📱 Rocket';
    else if (d.description?.includes('Paid via Upay')) method = '📱 Upay';
    else if (d.description?.includes('Mobile Banking')) method = '📱 Mobile Banking';

    // Clean notes
    let notes = '';
    if (d.description && d.description.includes(']')) {
      notes = d.description.split(']').slice(1).join(']').trim();
    }

    return {
      id: d.id,
      donorName: d.donors?.org_name || d.donors?.profiles?.full_name || 'Anonymous Donor',
      phone: d.donors?.profiles?.phone || null,
      cause,
      amount,
      method,
      notes,
      date: d.created_at,
    };
  });

  const totalDonors = donorIds.size;
  const avgAmount = items.length > 0 ? totalAmount / items.length : 0;
  let topCause = 'None';
  let maxCount = 0;
  for (const [c, cnt] of Object.entries(causeCounts)) {
    if (cnt > maxCount) { maxCount = cnt; topCause = c; }
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      {/* Page Header */}
      <div className="mb-2">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 flex items-center justify-center">
            <DollarSign className="w-6 h-6 text-amber-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Financial Support Management</h1>
            <p className="text-sm text-gray-500">Track all financial contributions directly to the Admin Fund</p>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <GlowStatCard
          title="Total Funds Collected"
          value={`$${totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon="star"
          color={GLOW_COLORS.amber}
          sub="Direct Admin Fund deposit"
        />
        <GlowStatCard
          title="Financial Donors"
          value={totalDonors}
          icon="users"
          color={GLOW_COLORS.blue}
          sub="Unique supporters"
        />
        <GlowStatCard
          title="Top Cause Funded"
          value={topCause}
          icon="shield"
          color={GLOW_COLORS.purple}
          sub={maxCount > 0 ? `${maxCount} contributions` : 'None yet'}
        />
        <GlowStatCard
          title="Avg Contribution"
          value={`$${avgAmount.toFixed(2)}`}
          icon="trending"
          color={GLOW_COLORS.green}
          sub="Per donor"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-amber-50 to-white">
          <div className="flex items-center gap-3">
            <span className="text-2xl">💰</span>
            <div>
              <h2 className="font-semibold text-gray-900">Financial Support Records</h2>
              <p className="text-xs text-gray-500">Who donated, how much, and which cause</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs bg-amber-100 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-full font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            All ⭐ 5-Star Auto-Rating
          </div>
        </div>

        {items.length === 0 ? (
          <div className="py-20 text-center">
            <DollarSign className="w-12 h-12 mx-auto mb-3 text-amber-300" />
            <p className="text-gray-500 font-medium">No financial contributions yet</p>
            <p className="text-xs text-gray-400 mt-1">When donors choose Financial Support, their contributions will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Donor</th>
                  <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Cause</th>
                  <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Amount</th>
                  <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Payment</th>
                  <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase tracking-wider text-center">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {items.map(item => (
                  <tr key={item.id} className="hover:bg-amber-50/40 transition-colors">
                    <td className="py-4 px-5">
                      <p className="font-semibold text-gray-900">{item.donorName}</p>
                      {item.phone && <p className="text-xs text-gray-400">{item.phone}</p>}
                    </td>
                    <td className="py-4 px-5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200 capitalize">
                        ❤️ {item.cause}
                      </span>
                    </td>
                    <td className="py-4 px-5">
                      <span className="text-lg font-bold text-amber-600">${item.amount.toFixed(2)}</span>
                    </td>
                    <td className="py-4 px-5 text-sm text-gray-600">{item.method}</td>
                    <td className="py-4 px-5 text-xs text-gray-500">
                      {format(new Date(item.date), 'MMM d, yyyy · h:mm a')}
                    </td>
                    <td className="py-4 px-5 text-center">
                      <span className="inline-flex items-center gap-1 bg-yellow-100 text-yellow-700 border border-yellow-200 px-2.5 py-1 rounded-full text-xs font-bold">
                        <Star className="w-3.5 h-3.5 fill-yellow-500 text-yellow-500" />
                        5.0
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 border-t border-gray-200">
                <tr>
                  <td className="py-3 px-5 font-semibold text-gray-700" colSpan={2}>
                    Total ({items.length} contribution{items.length !== 1 ? 's' : ''})
                  </td>
                  <td className="py-3 px-5 font-bold text-amber-700 text-base">
                    ${totalAmount.toFixed(2)}
                  </td>
                  <td colSpan={3}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
