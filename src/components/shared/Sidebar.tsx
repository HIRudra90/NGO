'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  Leaf, LayoutDashboard, PlusCircle, History, User,
  Map, Package, Users, BarChart3, ShieldCheck, Flag,
  Bell, LogOut, ChevronRight, Settings, Menu, X, Trophy, DollarSign
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import toast from 'react-hot-toast';
import clsx from 'clsx';

type Role = 'donor' | 'ngo' | 'admin';

const navItems: Record<Role, { href: string; label: string; icon: React.ElementType }[]> = {
  donor: [
    { href: '/donor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/donor/donations/new', label: 'Post Donation', icon: PlusCircle },
    { href: '/donor/donations', label: 'My Donations', icon: Package },
    { href: '/donor/history', label: 'History', icon: History },
    { href: '/donor/profile', label: 'Profile', icon: User },
  ],
  ngo: [
    { href: '/ngo/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/ngo/map', label: 'Live Map', icon: Map },
    { href: '/ngo/pickups', label: 'Pickups', icon: Package },
    { href: '/ngo/volunteers', label: 'Volunteers', icon: Users },
    { href: '/ngo/analytics', label: 'Analytics', icon: BarChart3 },
    { href: '/ngo/profile', label: 'Profile', icon: User },
  ],
  admin: [
    { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/admin/financial-support', label: 'Financial Support', icon: DollarSign },
    { href: '/admin/rankings', label: 'Rankings', icon: Trophy },
    { href: '/admin/users', label: 'Users', icon: Users },
    { href: '/admin/donations', label: 'Donations', icon: Package },
    { href: '/admin/ngos', label: 'NGO Verification', icon: ShieldCheck },
    { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { href: '/admin/flags', label: 'Flags', icon: Flag },
    { href: '/admin/credentials', label: 'Admin Accounts', icon: Settings },
    { href: '/admin/profile', label: 'Profile', icon: User },
  ],
};

const roleColors: Record<Role, string> = {
  donor: 'bg-brand-600',
  ngo: 'bg-blue-600',
  admin: '',
};

const roleLabels: Record<Role, string> = {
  donor: 'Donor',
  ngo: 'NGO',
  admin: 'Admin',
};

/** Per-role dark "glow" theme. Roles not listed here (admin) stay on the original light theme. */
const DARK_THEME: Partial<Record<Role, { bg: string; accentRgb: string; logoGlowRgba: string; portalColor: string }>> = {
  ngo: {
    bg: 'linear-gradient(180deg, #0f0c29 0%, #11102b 60%, #0a0a1a 100%)',
    accentRgb: '99,102,241',
    logoGlowRgba: 'rgba(59,130,246,0.6)',
    portalColor: '#60a5fa',
  },
  donor: {
    bg: 'linear-gradient(180deg, #1B2922 0%, #1C1C1C 60%, #141414 100%)',
    accentRgb: '74,105,88',
    logoGlowRgba: 'rgba(74,105,88,0.7)',
    portalColor: '#86efac',
  },
};

/** Admin stays on a light background, but gets its own shiny "brushed silver" treatment
 * instead of the plain default — a metallic gradient bg + slate accent, dark text throughout. */
const METALLIC_THEME = {
  bg: 'linear-gradient(180deg, #f4f6f8 0%, #e7ebef 55%, #dde3e9 100%)',
  accentRgb: '71,85,105',
  logoGlowRgba: 'rgba(100,116,139,0.45)',
  portalColor: '#475569',
  logoBg: 'linear-gradient(135deg, #94a3b8, #475569)',
};

interface SidebarProps {
  role: Role;
  userId?: string;
  userName?: string;
  orgName?: string;
  avatarUrl?: string | null;
  notificationCount?: number;
}

export default function Sidebar({ role, userId, userName, orgName, avatarUrl, notificationCount = 0 }: SidebarProps) {
  const pathname = usePathname();
  const profileHref = navItems[role].find(i => i.label === 'Profile')?.href;
  const [unreadCount, setUnreadCount] = useState(notificationCount);
  const theme = DARK_THEME[role];
  const dark = !!theme;
  const metallic = role === 'admin';
  // accentRgb/logoGlow/portalColor below fall back to the metallic theme for admin so the
  // same highlight styling used for donor/NGO's dark themes also lights up active nav items here.
  const accentRgb = theme?.accentRgb ?? (metallic ? METALLIC_THEME.accentRgb : undefined);
  const logoGlowRgba = theme?.logoGlowRgba ?? (metallic ? METALLIC_THEME.logoGlowRgba : undefined);
  const portalColor = theme?.portalColor ?? (metallic ? METALLIC_THEME.portalColor : undefined);
  const asideBg = theme?.bg ?? (metallic ? METALLIC_THEME.bg : undefined);

  // The server layout only fetches this count once per navigation, so it goes stale the moment a
  // notification arrives (or gets read/archived) without a full page reload. Keep it live here instead.
  useEffect(() => {
    setUnreadCount(notificationCount);
    if (!userId) return;
    const supabase = createClient();

    const refreshCount = () =>
      supabase.from('notifications').select('*', { count: 'exact', head: true })
        .eq('user_id', userId).eq('is_read', false)
        .then(({ count }) => setUnreadCount(count || 0));

    const channel = supabase.channel('sidebar-notifications-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, refreshCount)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [userId, notificationCount]);
  const onProfilePage = !!profileHref && (pathname === profileHref || pathname.startsWith(profileHref + '/'));

  // Mobile drawer — the sidebar is `fixed` + slid off-screen below `md`, and reverts to the
  // normal static column at `md:` and up (see the `aside` className below). Closes itself on
  // navigation and Escape so it never lingers open after a route change.
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => { setMobileOpen(false); }, [pathname]);
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // The browser can restore this exact dashboard from its back-forward cache (bfcache) on
  // a back/forward navigation without ever hitting the server — so a logged-out user who
  // hits "back" can briefly see a frozen snapshot of their old session. `pageshow` fires
  // on every bfcache restore; re-check the session then and force a real reload if it's gone.
  useEffect(() => {
    function handlePageShow(e: PageTransitionEvent) {
      if (!e.persisted) return;
      if (role === 'admin') {
        // Admin has no client-readable session (httpOnly cookie) — force a real server
        // round-trip so the panel layout re-validates it and redirects if it's gone.
        window.location.reload();
        return;
      }
      const supabase = createClient();
      supabase.auth.getUser().then(({ data: { user } }) => {
        if (!user) window.location.replace('/auth/login');
      });
    }
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [role]);

  const linkBase = 'flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-150';

  return (
    <>
      {/* Hamburger trigger — mobile only. Fixed so it's always reachable regardless of scroll. */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open menu"
        className={clsx(
          'md:hidden fixed top-4 left-4 z-50 w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-colors',
          dark ? 'bg-white/10 text-white backdrop-blur border border-white/10' : metallic ? 'bg-white/90 text-gray-700 backdrop-blur border border-white' : 'bg-white text-gray-700 border border-gray-200'
        )}
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Backdrop — mobile only, shown while the drawer is open */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-30"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={clsx(
          'w-64 shrink-0 h-screen flex flex-col fixed inset-y-0 left-0 z-40 transition-transform duration-300 md:sticky md:top-0 md:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          dark ? 'border-r border-white/10' : metallic ? 'border-r border-white' : 'bg-white border-r border-gray-100'
        )}
        style={asideBg ? { background: asideBg } : undefined}
      >
      {/* Logo */}
      <div className={clsx('p-5 border-b flex items-center justify-between', dark ? 'border-white/10' : metallic ? 'border-white/60' : 'border-gray-100')}>
        <Link href="/" className="flex items-center gap-2.5">
          <div
            className={clsx('w-9 h-9 rounded-xl flex items-center justify-center', roleColors[role])}
            style={logoGlowRgba ? { boxShadow: `0 0 16px ${logoGlowRgba}`, background: metallic ? METALLIC_THEME.logoBg : undefined } : undefined}
          >
            <Leaf className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className={clsx('font-bold text-sm leading-none', dark ? 'text-white' : 'text-gray-900')}>FoodLink</div>
            <div
              className={clsx('text-xs font-medium mt-0.5', !portalColor && !theme && 'text-brand-600')}
              style={portalColor ? { color: portalColor } : undefined}
            >
              {roleLabels[role]} Portal
            </div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
          className={clsx('md:hidden p-1.5 rounded-lg transition-colors', dark ? 'text-gray-400 hover:bg-white/10 hover:text-white' : 'text-gray-400 hover:bg-black/5 hover:text-gray-700')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* User info — click to open Profile */}
      <div className={clsx('px-4 py-3 border-b', dark ? 'border-white/5' : metallic ? 'border-white/40' : 'border-gray-50')}>
        {profileHref ? (
          <Link href={profileHref}>
            <motion.div
              whileHover={{ scale: 1.01 }}
              className={clsx(
                'flex items-center gap-3 p-2.5 rounded-xl transition-colors cursor-pointer',
                dark
                  ? onProfilePage ? 'bg-white/10' : 'bg-white/5 hover:bg-white/10'
                  : onProfilePage ? 'bg-brand-50 ring-1 ring-brand-100' : 'bg-gray-50 hover:bg-gray-100'
              )}
              style={accentRgb && onProfilePage ? { boxShadow: `0 0 0 1px rgba(${accentRgb},0.4)` } : undefined}
            >
              <div
                className={`w-8 h-8 rounded-lg relative ${roleColors[role]} flex items-center justify-center text-white text-xs font-bold overflow-hidden shrink-0`}
                style={metallic ? { background: METALLIC_THEME.logoBg } : undefined}
              >
                {avatarUrl
                  ? <Image src={avatarUrl} alt="" fill className="object-cover" />
                  : (userName || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className={clsx('text-sm font-semibold truncate', dark ? 'text-white' : 'text-gray-900')}>{userName || 'User'}</div>
                <div className={clsx('text-xs truncate', dark ? 'text-gray-400' : 'text-gray-400')}>{orgName || roleLabels[role]}</div>
              </div>
              <ChevronRight className={clsx('w-3.5 h-3.5 shrink-0', dark ? 'text-gray-500' : 'text-gray-300')} />
            </motion.div>
          </Link>
        ) : (
          <div className={clsx('flex items-center gap-3 p-2.5 rounded-xl', dark ? 'bg-white/5' : metallic ? 'bg-white/50' : 'bg-gray-50')}>
            <div
              className={`w-8 h-8 rounded-lg relative ${roleColors[role]} flex items-center justify-center text-white text-xs font-bold overflow-hidden shrink-0`}
              style={metallic ? { background: METALLIC_THEME.logoBg } : undefined}
            >
              {avatarUrl
                ? <Image src={avatarUrl} alt="" fill className="object-cover" />
                : (userName || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className={clsx('text-sm font-semibold truncate', dark ? 'text-white' : 'text-gray-900')}>{userName || 'User'}</div>
              <div className="text-xs text-gray-400 truncate">{orgName || roleLabels[role]}</div>
            </div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {navItems[role].map(item => {
          const active = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link key={item.href} href={item.href}>
              <motion.div
                whileHover={{ x: 2 }}
                className={
                  dark
                    ? clsx(linkBase, active ? 'text-white font-semibold' : 'text-gray-400 hover:bg-white/5 hover:text-white')
                    : metallic
                      ? clsx(linkBase, active ? 'text-gray-900 font-semibold' : 'text-gray-500 hover:bg-white/50 hover:text-gray-900')
                      : clsx('sidebar-link', active && 'active')
                }
                style={accentRgb && active ? { background: `rgba(${accentRgb},${metallic ? 0.14 : 0.18})`, boxShadow: `0 0 0 1px rgba(${accentRgb},0.4), 0 0 16px rgba(${accentRgb},${metallic ? 0.18 : 0.3})` } : undefined}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {active && <ChevronRight className="w-3.5 h-3.5 ml-auto opacity-50" />}
              </motion.div>
            </Link>
          );
        })}
      </nav>

      {/* Bottom actions */}
      <div className={clsx('p-3 border-t space-y-0.5', dark ? 'border-white/10' : metallic ? 'border-white/50' : 'border-gray-100')}>
        <Link href={role === 'admin' ? '/admin/activity' : '/notifications'}>
          <motion.div
            whileHover={{ x: 2 }}
            className={
              dark
                ? clsx(linkBase, 'w-full relative', pathname === '/notifications' ? 'text-white font-semibold' : 'text-gray-400 hover:bg-white/5 hover:text-white')
                : metallic
                  ? clsx(linkBase, 'w-full relative', pathname === '/admin/activity' ? 'text-gray-900 font-semibold' : 'text-gray-500 hover:bg-white/50 hover:text-gray-900')
                  : clsx('sidebar-link w-full relative', pathname === '/notifications' && 'active')
            }
            style={accentRgb && (pathname === '/notifications' || pathname === '/admin/activity') ? { background: `rgba(${accentRgb},${metallic ? 0.14 : 0.18})`, boxShadow: `0 0 0 1px rgba(${accentRgb},0.4), 0 0 16px rgba(${accentRgb},${metallic ? 0.18 : 0.3})` } : undefined}
          >
            <Bell className="w-4 h-4 shrink-0" />
            <span>{role === 'admin' ? 'Activity Log' : 'Notifications'}</span>
            {unreadCount > 0 && (
              <span
                className="ml-auto bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                style={dark ? { boxShadow: '0 0 10px rgba(239,68,68,0.7)' } : undefined}
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </motion.div>
        </Link>
        <button
          onClick={handleLogout}
          className={
            dark
              ? clsx(linkBase, 'w-full text-red-400 hover:bg-red-500/10 hover:text-red-300')
              : metallic
                ? clsx(linkBase, 'w-full text-red-500 hover:bg-red-50 hover:text-red-600')
                : 'sidebar-link w-full text-red-500 hover:bg-red-50 hover:text-red-600'
          }
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
    </>
  );

  async function handleLogout() {
    if (role === 'admin') {
      await fetch('/api/admin/logout', { method: 'POST' });
      toast.success('Logged out');
      window.location.href = '/admin/login';
      return;
    }
    const supabase = createClient();
    await supabase.auth.signOut();
    toast.success('Logged out');
    window.location.href = '/auth/login';
  }
}
