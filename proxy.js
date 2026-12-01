// Next.js 16 proxy (formerly middleware): everything except login and static assets needs the cookie.
import { NextResponse } from 'next/server';
import { COOKIE, validToken } from './lib/auth';

export async function proxy(request) {
  if (await validToken(request.cookies.get(COOKIE)?.value)) return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith('/media/')) return new NextResponse(null, { status: 403 });
  const url = request.nextUrl.clone();
  url.pathname = '/login';
  url.search = pathname === '/' ? '' : `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}
export const config = {
  matcher: ['/((?!login|_next/|icons/|grunnur\\.js|favicon\\.ico|robots\\.txt).*)'],
};
