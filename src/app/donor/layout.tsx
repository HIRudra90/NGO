// @ts-nocheck
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import Sidebar from '@/components/shared/Sidebar';

export default async function DonorLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  let { data: profile } = await supabase
    .from('profiles').select('*').eq('id', user.id).single();
  if (!profile || profile.role !== 'donor') redirect('/auth/login');

  const { data: donor } = await supabase
    .from('donors').select('org_name').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle();
  // No donor record means registration never finished — send them back to complete it
  // instead of faking an org name, which would otherwise silently break donor features.
  if (!donor) redirect('/auth/register?role=donor');

  const { count } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .eq('is_read', false);

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ background: 'linear-gradient(160deg, #141a16 0%, #1c1c1c 50%, #11140f 100%)' }}
    >
      <Sidebar
        role="donor"
        userId={user.id}
        userName={profile.full_name || user.email}
        orgName={donor?.org_name}
        avatarUrl={profile.avatar_url}
        notificationCount={count || 0}
      />
      <main className="flex-1 overflow-y-auto pt-14 md:pt-0">
        <div className="page-enter">{children}</div>
      </main>
    </div>
  );
}
