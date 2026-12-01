// Signed login cookie: "<expires>.<hmac>". Changing SNAPS_PASSWORD or SNAPS_SECRET logs everyone out.
export const COOKIE = 'snaps_auth';
export const DAYS = 30;
const enc = new TextEncoder();
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

async function hmac(message) {
  const secret = (process.env.SNAPS_SECRET || '') + '|' + (process.env.SNAPS_PASSWORD || '');
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(message)));
}
function same(a, b) { // constant-time string compare
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
export const configured = () => Boolean(process.env.SNAPS_PASSWORD && process.env.SNAPS_SECRET);
export async function makeToken() {
  const expires = Date.now() + DAYS * 864e5;
  return { value: `${expires}.${await hmac(String(expires))}`, expires: new Date(expires) };
}
export async function validToken(value) {
  if (!configured() || typeof value !== 'string') return false;
  const [exp, sig] = value.split('.');
  if (!exp || !sig || !(Number(exp) > Date.now())) return false;
  return same(sig, await hmac(exp));
}
export async function checkPassword(input) {
  if (!configured() || typeof input !== 'string') return false;
  return same(await hmac('pw:' + input.trim()), await hmac('pw:' + process.env.SNAPS_PASSWORD));
}
