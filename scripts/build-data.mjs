// Scans albums/<Album name>/full/*.jpg → data.json.
// Rules: photo order = file order (Lightroom sequence), cover = first photo,
// album date = earliest capture date, albums newest first. Optional albums/<name>/album.json {title,date,cover} overrides.
import { readdirSync, writeFileSync, readFileSync, existsSync, openSync, readSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { readExif, exifLine } from './lib/exif.mjs';
const root = process.argv[2] || "content";
const albumsDir = join(root, 'albums');
const natural = (a, b) => a.localeCompare(b, 'is', { numeric: true });
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[ðÐ]/g,'d').replace(/[þÞ]/g,'th').replace(/[æÆ]/g,'ae').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function jpegSize(path) { // width/height from SOF marker
  const fd = openSync(path, 'r'); const b = Buffer.alloc(65536); readSync(fd, b, 0, b.length, 0); closeSync(fd);
  let i = 2; while (i < b.length) { if (b[i] !== 0xFF) { i++; continue; } const m = b[i+1], len = b.readUInt16BE(i+2);
    if (m >= 0xC0 && m <= 0xCF && ![0xC4,0xC8,0xCC].includes(m)) return { w: b.readUInt16BE(i+7), h: b.readUInt16BE(i+5) };
    i += 2 + len; } return { w: 3, h: 2 };
}
const toIso = d => { const m = /^(\d{4}):(\d{2}):(\d{2})/.exec(d || ''); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };
const albums = readdirSync(albumsDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).map(name => {
  const dir = join(albumsDir, name);
  const meta = existsSync(join(dir, 'album.json')) ? JSON.parse(readFileSync(join(dir, 'album.json'), 'utf8')) : {};
  const files = readdirSync(join(dir, 'full')).filter(f => /\.jpe?g$/i.test(f)).sort(natural);
  const photos = files.map(f => { const p = join(dir, 'full', f), x = readExif(p), s = jpegSize(p); return { file: f, w: s.w, h: s.h, date: toIso(x.date), exif: exifLine(x) }; });
  const dates = photos.map(p => p.date).filter(Boolean).sort();
  const cover = meta.cover && files.includes(meta.cover) ? meta.cover : files[0];
  return { name: meta.title || name, slug: slug(meta.title || name), folder: name, date: meta.date || dates[0] || null, cover, count: photos.length, photos };
}).filter(a => a.count).sort((a, b) => (b.date || '').localeCompare(a.date || '') || natural(a.name, b.name));
writeFileSync(join(root, 'data.json'), JSON.stringify({ albums }));
console.log(albums.map(a => `${a.name} → /${a.slug}  ${a.date}  ${a.count} myndir  forsíða ${a.cover}`).join('\n'));
