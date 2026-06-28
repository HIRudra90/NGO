import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { ADMIN_SESSION_COOKIE, verifyAdminSession } from '@/lib/admin/session';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Admin runs on its own cookie-based session, completely separate from Supabase Auth —
  // never run the donor/NGO auth check against /admin/* (it would just fall through, but
  // skipping it avoids an extra unnecessary Supabase call on every admin request).
  if (pathname.startsWith('/admin')) {
    if (pathname === '/admin/login') return NextResponse.next();

    const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const session = await verifyAdminSession(token);
    if (!session) {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }
    return NextResponse.next();
  }

  // /api/admin/* routes verify the session themselves (they need to read the admin's
  // identity, not just whether it's valid) — let those through untouched.
  if (pathname.startsWith('/api/admin')) return NextResponse.next();

  return await updateSession(request);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
