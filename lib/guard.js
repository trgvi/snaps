// Page-level check, in addition to proxy.js, so nothing renders without a valid cookie.
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE, validToken } from './auth';
export async function requireLogin(next = '/') {
  const jar = await cookies();
  if (!(await validToken(jar.get(COOKIE)?.value))) redirect(next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`);
}
