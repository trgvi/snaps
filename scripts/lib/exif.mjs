// Minimal EXIF reader for JPEG — no dependencies.
// Returns { make, model, lens, focal, fnumber, exposure, iso, date } (strings/numbers) or {}.
import { readFileSync } from 'node:fs';

const TAGS = {
  0x010f: 'make', 0x0110: 'model', 0x8769: 'exifIFD',
  0x829a: 'exposure', 0x829d: 'fnumber', 0x8827: 'iso',
  0x9003: 'date', 0x920a: 'focal', 0xa434: 'lens',
};

export function readExif(path) {
  const buf = readFileSync(path);
  if (buf.readUInt16BE(0) !== 0xffd8) return {};
  let off = 2;
  while (off < buf.length - 4) {
    const marker = buf.readUInt16BE(off);
    const len = buf.readUInt16BE(off + 2);
    if (marker === 0xffe1 && buf.toString('ascii', off + 4, off + 10) === 'Exif\0\0') {
      return parseTiff(buf, off + 10);
    }
    if (marker === 0xffda) break; // start of scan: no more metadata
    off += 2 + len;
  }
  return {};
}

function parseTiff(buf, start) {
  const le = buf.toString('ascii', start, start + 2) === 'II';
  const u16 = o => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
  const u32 = o => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
  const out = {};
  const readIFD = (ifdOff, depth = 0) => {
    const base = start + ifdOff;
    if (base + 2 > buf.length || depth > 2) return;
    const n = u16(base);
    for (let i = 0; i < n; i++) {
      const e = base + 2 + i * 12;
      const tag = u16(e), type = u16(e + 2), count = u32(e + 4);
      const name = TAGS[tag];
      if (!name) continue;
      const valOff = e + 8;
      if (name === 'exifIFD') { readIFD(u32(valOff), depth + 1); continue; }
      if (type === 2) { // ASCII
        const p = count > 4 ? start + u32(valOff) : valOff;
        out[name] = buf.toString('ascii', p, p + count).replace(/\0+$/, '').trim();
      } else if (type === 3) { // SHORT
        out[name] = u16(valOff);
      } else if (type === 5 || type === 10) { // RATIONAL
        const p = start + u32(valOff);
        out[name] = [u32(p), u32(p + 4)];
      } else if (type === 4) {
        out[name] = u32(valOff);
      }
    }
  };
  readIFD(u32(start + 4));
  return out;
}

// "LEICA CAMERA AG · LEICA Q3 · 28 mm · f/4.5 · 1/320 · ISO 100 · 06/06/2026"
export function exifLine(x) {
  const parts = [];
  const frac = r => (Array.isArray(r) && r[1] ? r[0] / r[1] : null);
  if (x.make) parts.push(x.make);
  if (x.model) parts.push(x.model);
  const focal = frac(x.focal); if (focal) parts.push(`${Math.round(focal)} mm`);
  const f = frac(x.fnumber); if (f) parts.push(`f/${Number(f.toFixed(1))}`);
  const t = frac(x.exposure);
  if (t) parts.push(t >= 1 ? `${Number(t.toFixed(1))}s` : `1/${Math.round(1 / t)}`);
  if (x.iso) parts.push(`ISO ${x.iso}`);
  if (x.date) { const [d] = x.date.split(' '); const [y, m, dd] = d.split(':'); if (dd) parts.push(`${dd}/${m}/${y}`); }
  return parts;
}
