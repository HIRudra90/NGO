import { cookies } from 'next/headers';
import { ADMIN_SESSION_COOKIE, verifyAdminSession, type AdminSessionPayload } from './session';

/** Server-side: read + verify the admin session cookie. Returns null if absent/invalid/expired. */
export async function getCurrentAdmin(): Promise<AdminSessionPayload | null> {
  const token = cookies().get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSession(token);
}
