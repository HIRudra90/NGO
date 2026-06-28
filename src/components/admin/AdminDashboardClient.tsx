'use client';
import { StatusBadge } from '@/components/shared/StatusBadge';
import FoodIcon from '@/components/shared/FoodIcon';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';
import { Flag, AlertCircle } from 'lucide-react';

interface Props {
  recentDonations: any[];
  recentFlags: any[];
}

export default function AdminDashboardClient({ recentDonations, recentFlags }: Props) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Left column */}
      <div className="lg:col-span-3 space-y-6">
        {/* Recent donations table */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
            <h2 className="font-semibold text-gray-900 text-sm">Recent Donations</h2>
            <Link href="/admin/donations" className="text-xs text-brand-600 font-semibold hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {recentDonations.map(d => (
              <div key={d.id} className="flex items-center gap-3 px-5 py-3.5">
                <FoodIcon category={d.category} photoUrl={d.photo_urls?.[0]} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-gray-900 truncate">{d.food_name}</div>
                  <div className="text-xs text-gray-400">{d.donors?.org_name} · {d.quantity_kg} kg</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge status={d.status} size="xs" />
                  <span className="text-xs text-gray-400">{formatDistanceToNow(new Date(d.created_at), { addSuffix: true })}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel: flags */}
      <div className="lg:col-span-2 space-y-6">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50">
            <h2 className="font-semibold text-gray-900 text-sm flex items-center gap-2">
              <Flag className="w-4 h-4 text-red-400" />
              Open Flags
            </h2>
            <Link href="/admin/flags" className="text-xs text-brand-600 font-semibold hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-gray-50">
            {recentFlags.map(f => (
              <Link key={f.id} href="/admin/flags" className="flex items-start gap-3 px-5 py-3.5 hover:bg-gray-50 transition-colors">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 capitalize">{f.entity_type} reported</div>
                  <div className="text-xs text-gray-500 truncate">{f.reason}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{formatDistanceToNow(new Date(f.created_at), { addSuffix: true })}</div>
                </div>
                <StatusBadge status={f.status} size="xs" />
              </Link>
            ))}
            {recentFlags.length === 0 && (
              <div className="py-8 text-center text-sm text-gray-400">No open flags 🎉</div>
            )}
          </div>
        </div>

        {/* Quick links */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h2 className="font-semibold text-gray-900 mb-3 text-sm">Quick Actions</h2>
          <div className="space-y-2">
            {[
              { href: '/admin/ngos', label: 'Verify NGOs', color: 'text-amber-600', bg: 'bg-amber-50' },
              { href: '/admin/users', label: 'Manage Users', color: 'text-blue-600', bg: 'bg-blue-50' },
              { href: '/admin/donations', label: 'Monitor Donations', color: 'text-green-600', bg: 'bg-green-50' },
              { href: '/admin/reports', label: 'View Reports', color: 'text-purple-600', bg: 'bg-purple-50' },
              { href: '/admin/flags', label: 'Handle Complaints', color: 'text-red-600', bg: 'bg-red-50' },
            ].map(item => (
              <Link key={item.href} href={item.href}
                className={`flex items-center justify-between px-4 py-3 rounded-xl ${item.bg} ${item.color} text-sm font-semibold hover:opacity-80 transition-opacity`}
              >
                {item.label}
                <span>→</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
