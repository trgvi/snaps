// Minimal S3 SigV4 presigner for Cloudflare R2 (no dependencies; Web Crypto).
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, enc.encode(msg));
}
const uriEncode = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

/** Presigned GET URL. `now` lets callers round the time so URLs stay cacheable. */
export async function presign({ host, path, accessKeyId, secretAccessKey, region = 'auto', expires = 86400, now = new Date(), protocol = 'https', params = {} }) {
  const amzDate = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${region}/s3/aws4_request`;
  const query = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
    ...params,
  };
  const qs = Object.keys(query).sort().map(k => `${uriEncode(k)}=${uriEncode(query[k])}`).join('&');
  const canonicalPath = path.split('/').map(p => uriEncode(p)).join('/');
  const canonical = ['GET', canonicalPath, qs, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, await sha256(canonical)].join('\n');
  let key = await hmac('AWS4' + secretAccessKey, day);
  for (const part of [region, 's3', 'aws4_request']) key = await hmac(key, part);
  return `${protocol}://${host}${canonicalPath}?${qs}&X-Amz-Signature=${hex(await hmac(key, toSign))}`;
}

export const r2Configured = () => Boolean(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET);

/** Signed URL for an object in the snaps bucket. Time is rounded to the day so the browser can cache images. */
export function r2Url(key, params) {
  const start = new Date(); start.setUTCHours(0, 0, 0, 0);
  return presign({
    host: `${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    path: `/${process.env.R2_BUCKET}${key ? '/' + key : ''}`,
    params,
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    expires: 2 * 86400, // valid all of today and tomorrow
    now: start,
  });
}

/** Album folders in the bucket: names of the prefixes directly under albums/. */
export async function listAlbumFolders() {
  const url = await r2Url('', { 'list-type': '2', prefix: 'albums/', delimiter: '/' });
  const res = await fetch(url, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`R2 list ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<Prefix>albums\/([^<]+)\/<\/Prefix>/g)].map(m => m[1].replace(/&amp;/g, '&'));
}
