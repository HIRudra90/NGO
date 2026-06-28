// @ts-nocheck
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import Sidebar from '@/components/shared/Sidebar';

export default async function NotificationsLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  const { data: profile } = await supabase
    .from('profiles').select('*').eq('id', user.id).single();

  const role = profile?.role || 'donor';

  let orgName: string | undefined;
  if (role === 'donor') {
    const { data: donor } = await supabase.from('donors').select('org_name').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle();
    orgName = donor?.org_name;
  } else if (role === 'ngo') {
    const { data: ngo } = await supabase.from('ngos').select('org_name').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle();
    orgName = ngo?.org_name;
  } else {
    orgName = 'Administrator';
  }

  const { count } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .eq('is_read', false);

  const pageBg =
    role === 'ngo' ? 'linear-gradient(160deg, #0a0a1a 0%, #11102b 50%, #0a0a1a 100%)'
    : role === 'donor' ? 'linear-gradient(160deg, #141a16 0%, #1c1c1c 50%, #11140f 100%)'
    : '#f9fafb';

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ background: pageBg }}
    >
      <Sidebar
        role={role}
        userId={user.id}
        userName={profile?.full_name || user.email}
        orgName={orgName}
        avatarUrl={profile?.avatar_url}
        notificationCount={count || 0}
      />
      <main className="flex-1 overflow-y-auto">
        <div className="page-enter">{children}</div>
      </main>
    </div>
  );
}
