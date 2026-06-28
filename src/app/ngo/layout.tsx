// @ts-nocheck
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import Sidebar from '@/components/shared/Sidebar';

export default async function NGOLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/auth/login');

  let { data: profile } = await supabase
    .from('profiles').select('*').eq('id', user.id).single();
  if (!profile || profile.role !== 'ngo') redirect('/auth/login');

  const { data: ngo } = await supabase
    .from('ngos').select('org_name').eq('user_id', user.id).order('created_at', { ascending: true }).limit(1).maybeSingle();
  // No NGO record means registration never finished (e.g. it failed partway through
  // before id checks were added) — send them back to complete it instead of faking
  // an org name, which would otherwise silently break every NGO-scoped feature.
  if (!ngo) redirect('/auth/register?role=ngo');

  const { count } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id).eq('is_read', false);

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ background: 'linear-gradient(160deg, #0a0a1a 0%, #11102b 50%, #0a0a1a 100%)' }}
    >
      <Sidebar
        role="ngo"
        userId={user.id}
        userName={profile.full_name || user.email}
        orgName={ngo?.org_name}
        avatarUrl={profile.avatar_url}
        notificationCount={count || 0}
      />
      <main className="flex-1 overflow-y-auto pt-14 md:pt-0">
        <div className="page-enter">{children}</div>
      </main>
    </div>
  );
}
