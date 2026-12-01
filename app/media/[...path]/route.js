// Serves photos from content/albums only to logged-in visitors.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { cookies } from 'next/headers';
import { COOKIE, validToken } from '../../../lib/auth';

const ROOT = path.join(process.cwd(), 'content', 'albums');
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif' };

export async function GET(request, { params }) {
  if (!(await validToken((await cookies()).get(COOKIE)?.value))) return new Response(null, { status: 403 });
  const parts = (await params).path.map(decodeURIComponent);
  if (parts.length !== 3 || !['full', 'thumb'].includes(parts[1]) || parts.some(p => !p || p.startsWith('.') || /[\\/\0]/.test(p)))
    return new Response(null, { status: 400 });
  const type = TYPES[path.extname(parts[2]).toLowerCase()];
  if (!type) return new Response(null, { status: 404 });
  try {
    const body = await readFile(path.join(ROOT, ...parts));
    return new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
  } catch {
    return new Response(null, { status: 404 });
  }
}
