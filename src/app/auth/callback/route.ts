// @ts-nocheck
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');

  if (code) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from('profiles').select('role').eq('id', user.id).single();
        if (profile?.role) {
          return NextResponse.redirect(`${origin}/${profile.role}/dashboard`);
        }
        // Authenticated (e.g. via Google) but no profile yet — finish setup.
        return NextResponse.redirect(`${origin}/auth/register?resume=1`);
      }
    }
  }
  return NextResponse.redirect(`${origin}/auth/login?error=callback_error`);
}
