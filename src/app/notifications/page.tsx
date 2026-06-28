// @ts-nocheck
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, Check, CheckCheck, Package, Truck, AlertTriangle, ChevronRight, Star, X } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { pruneStaleDonationNotifications } from '@/lib/notify';

interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  data: { donation_id?: string } | null;
  is_read: boolean;
  created_at: string;
}

const TYPE_ICONS: Record<string, React.ElementType> = {
  new_donation: Package,
  donation_assigned_direct: Package,
  pickup_accepted: Truck,
  pickup_completed: CheckCheck,
  donor_review_received: Star,
  ngo_review_received: Star,
  alert: AlertTriangle,
};

const TYPE_COLORS: Record<string, string> = {
  new_donation: 'bg-green-100 text-green-600',
  donation_assigned_direct: 'bg-blue-100 text-blue-600',
  pickup_accepted: 'bg-blue-100 text-blue-600',
  pickup_completed: 'bg-purple-100 text-purple-600',
  donor_review_received: 'bg-amber-100 text-amber-600',
  ngo_review_received: 'bg-amber-100 text-amber-600',
  alert: 'bg-red-100 text-red-600',
};

const TYPE_COLORS_DARK: Record<string, string> = {
  new_donation: 'bg-green-500/15 text-green-400',
  donation_assigned_direct: 'bg-blue-500/15 text-blue-400',
  pickup_accepted: 'bg-blue-500/15 text-blue-400',
  pickup_completed: 'bg-purple-500/15 text-purple-400',
  donor_review_received: 'bg-amber-500/15 text-amber-400',
  ngo_review_received: 'bg-amber-500/15 text-amber-400',
  alert: 'bg-red-500/15 text-red-400',
};

export default function NotificationsPage() {
  const supabase = createClient();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
    // Listen for every change (new notifications, read-state updates from another tab, archives) so this list always reflects real data
    const channel = supabase.channel('notifications-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, fetchNotifications)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  async function fetchNotifications() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [{ data: notifData }, { data: profile }] = await Promise.all([
      supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50),
      supabase.from('profiles').select('role').eq('id', user.id).single(),
    ]);

    const fresh = await pruneStaleDonationNotifications(supabase, (notifData as Notification[]) || []);
    setNotifications(fresh);
    setRole(profile?.role || null);
    setLoading(false);
  }

  async function markRead(id: string) {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  }

  async function markAllRead() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    toast.success('All marked as read');
  }

  // Archive = permanently dismiss; once archived it's gone for good, on this device and every other
  async function archive(id: string, e?: React.MouseEvent) {
    e?.stopPropagation();
    setNotifications(prev => prev.filter(n => n.id !== id));
    const { error } = await supabase.from('notifications').delete().eq('id', id);
    if (error) toast.error('Failed to archive notification');
  }

  // Resolve where a notification should take the user, based on its type and role
  function resolveDestination(n: Notification): string | null {
    const donationId = n.data?.donation_id;
    if (!donationId) return null;

    if (n.type === 'new_donation' && role === 'ngo') {
      return `/ngo/map?donationId=${donationId}`;
    }
    if ((n.type === 'pickup_accepted' || n.type === 'pickup_completed' || n.type === 'donor_review_received') && role === 'donor') {
      return `/donor/donations/${donationId}`;
    }
    if (n.type === 'ngo_review_received' && role === 'ngo') {
      return `/ngo/analytics`;
    }
    if (n.type === 'donation_assigned_direct' && role === 'ngo') {
      return `/ngo/pickups`;
    }
    return null;
  }

  function handleClick(n: Notification) {
    if (!n.is_read) markRead(n.id);
    const destination = resolveDestination(n);
    if (destination) router.push(destination);
  }

  const unreadCount = notifications.filter(n => !n.is_read).length;
  const dark = role === 'ngo' || role === 'donor';
  // Tailwind needs full literal class names (not interpolated strings) to pick them up at build time,
  // so branch into complete pre-built class sets per role instead of templating the color name.
  const accent = role === 'donor'
    ? { icon: 'text-green-400', link: 'text-green-400 hover:text-green-300', dot: 'bg-green-400', unreadBg: 'bg-green-500/10 border-green-500/20 hover:bg-green-500/15' }
    : { icon: 'text-blue-400', link: 'text-blue-400 hover:text-blue-300', dot: 'bg-blue-400', unreadBg: 'bg-blue-500/10 border-blue-500/20 hover:bg-blue-500/15' };

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className={`text-2xl font-bold flex items-center gap-2 ${dark ? 'text-white' : 'text-gray-900'}`}>
            <Bell className={`w-6 h-6 ${dark ? accent.icon : 'text-brand-500'}`} /> Notifications
          </h1>
          <p className={`text-sm mt-1 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>{unreadCount} unread</p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead}
            className={`flex items-center gap-2 text-sm transition-colors ${dark ? accent.link : 'text-brand-600 hover:text-brand-700'}`}>
            <CheckCheck className="w-4 h-4" /> Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => (
            <div key={i} className={`rounded-2xl p-4 animate-pulse ${dark ? 'bg-white/5' : 'bg-white'}`}>
              <div className={`h-4 rounded w-1/2 mb-2 ${dark ? 'bg-white/10' : 'bg-gray-200'}`} />
              <div className={`h-3 rounded w-3/4 ${dark ? 'bg-white/5' : 'bg-gray-100'}`} />
            </div>
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className={`text-center py-16 ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
          <Bell className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>No notifications yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {notifications.map((n, i) => {
              const Icon = TYPE_ICONS[n.type] || Bell;
              const iconColor = dark
                ? (TYPE_COLORS_DARK[n.type] || 'bg-white/10 text-gray-400')
                : (TYPE_COLORS[n.type] || 'bg-gray-100 text-gray-500');
              const clickable = !!resolveDestination(n);
              return (
                <motion.div key={n.id}
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 40, height: 0, marginBottom: 0 }}
                  transition={{ delay: i * 0.03 }}
                  onClick={() => handleClick(n)}
                  className={`group flex items-start gap-4 p-4 rounded-2xl border transition-all cursor-pointer relative ${
                    dark
                      ? n.is_read ? 'bg-white/5 border-white/10 hover:border-white/20' : accent.unreadBg
                      : n.is_read ? 'bg-white border-gray-100 hover:border-gray-200' : 'bg-brand-50 border-brand-100 hover:bg-brand-50/70'
                  }`}>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${iconColor}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`font-medium text-sm ${dark ? (n.is_read ? 'text-gray-300' : 'text-white') : (n.is_read ? 'text-gray-700' : 'text-gray-900')}`}>
                        {n.title}
                      </p>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {!n.is_read && <div className={`w-2 h-2 rounded-full ${dark ? accent.dot : 'bg-brand-500'}`} />}
                        <span className={`text-xs ${dark ? 'text-gray-500' : 'text-gray-400'}`}>
                          {format(new Date(n.created_at), 'dd MMM, h:mm a')}
                        </span>
                      </div>
                    </div>
                    {n.body && <p className={`text-xs mt-0.5 ${dark ? 'text-gray-400' : 'text-gray-500'}`}>{n.body}</p>}
                    {clickable && (
                      <p className={`text-xs font-medium mt-1.5 flex items-center gap-0.5 ${dark ? accent.icon : 'text-brand-600'}`}>
                        {n.type === 'new_donation' ? 'View & accept on map'
                          : n.type === 'ngo_review_received' ? 'View ratings'
                          : n.type === 'donation_assigned_direct' ? 'View in Pickups'
                          : 'View donation details'}
                        <ChevronRight className="w-3 h-3" />
                      </p>
                    )}
                  </div>
                  <button
                    onClick={(e) => archive(n.id, e)}
                    title="Archive notification"
                    className={`opacity-0 group-hover:opacity-100 transition-opacity shrink-0 p-1 rounded-lg ${
                      dark ? 'text-gray-500 hover:text-gray-300 hover:bg-white/10' : 'text-gray-300 hover:text-gray-500 hover:bg-gray-100'
                    }`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
