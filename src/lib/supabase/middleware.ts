// @ts-nocheck
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Public paths that don't require authentication.
  // Use exact match for '/' and prefix match for auth routes.
  const isPublic =
    pathname === '/' ||
    pathname === '/auth' ||
    pathname.startsWith('/auth/login') ||
    pathname.startsWith('/auth/register') ||
    pathname.startsWith('/auth/callback') ||
    pathname.startsWith('/auth/forgot-password');

  // Unauthenticated users trying to access protected pages → send to login
  if (!user && !isPublic) {
    return NextResponse.redirect(new URL('/auth/login', request.url));
  }

  // Note: authenticated visitors landing on /auth, /auth/login etc. are NOT auto-redirected
  // to their dashboard here. Reaching a dashboard always requires the explicit login-form
  // submit flow (see login/page.tsx), never just an ambient session cookie — this prevents
  // anyone who opens these pages on a shared device from landing in someone else's account.

  return supabaseResponse;
}
