// @ts-nocheck
import { redirect } from 'next/navigation';
import { getCurrentAdmin } from '@/lib/admin/current';
import { createServiceClient } from '@/lib/supabase/server';
import Sidebar from '@/components/shared/Sidebar';

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');

  const supabase = createServiceClient();
  const [{ count: openFlags }, { count: unreadEvents }, { data: profile }] = await Promise.all([
    supabase.from('flags').select('*', { count: 'exact', head: true }).eq('status', 'open'),
    supabase.from('admin_logs').select('*', { count: 'exact', head: true }).eq('is_read', false),
    supabase.from('admin_credentials').select('display_name, avatar_url').eq('id', admin.id).maybeSingle(),
  ]);

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#eef1f4' }}>
      <Sidebar
        role="admin"
        userName={profile?.display_name || admin.username}
        orgName={profile?.display_name ? admin.username : 'Administrator'}
        avatarUrl={profile?.avatar_url}
        notificationCount={(openFlags || 0) + (unreadEvents || 0)}
      />
      <main className="flex-1 overflow-y-auto pt-14 md:pt-0">
        <div className="page-enter">{children}</div>
      </main>
    </div>
  );
}
