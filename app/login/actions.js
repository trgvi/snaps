'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE, checkPassword, makeToken } from '../../lib/auth';

const safeNext = n => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/login') ? n : '/');

export async function login(formData) {
  const next = safeNext(formData.get('next'));
  if (!(await checkPassword(formData.get('pw')))) {
    await new Promise(r => setTimeout(r, 800)); // slow down guessing
    redirect(`/login?villa=1${next !== '/' ? `&next=${encodeURIComponent(next)}` : ''}`);
  }
  const { value, expires } = await makeToken();
  (await cookies()).set(COOKIE, value, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', expires });
  redirect(next);
}
