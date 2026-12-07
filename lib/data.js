import { BASE } from './base';
// Albums come from R2 (data.json in the bucket) when it is configured and populated,
// otherwise from content/ in the repo. Image URLs follow the same source.
import local from '../content/data.json';
import { r2Configured, r2Url, listAlbumFolders } from './r2';

const getJson = async key => {
  const res = await fetch(await r2Url(key), { cache: 'no-store' }); // always fresh: a Lightroom publish shows on the next page load
  return res.ok ? res.json() : null;
};
const byDate = (a, b) => (b.date || '').localeCompare(a.date || '') || a.name.localeCompare(b.name, 'is');

// Each album is self-describing: albums/<folder>/album.json, written by the Lightroom publish service.
// Older uploads used one data.json for everything; it is used only when no album.json exists.
async function fromR2() {
  const folders = await listAlbumFolders();
  const metas = await Promise.all(folders.map(f => getJson(`albums/${f}/album.json`).catch(() => null)));
  const albums = metas
    .map((m, i) => m && Array.isArray(m.photos) && m.photos.length ? {
      name: m.title || folders[i], slug: m.slug || folders[i], folder: folders[i], date: m.date || null,
      cover: m.cover || m.photos[0].file, count: m.photos.length, thumbExt: m.thumbExt || 'webp', photos: m.photos,
    } : null)
    .filter(Boolean);
  if (albums.length) return albums.sort(byDate);
  const data = await getJson('data.json');
  return data && Array.isArray(data.albums) && data.albums.length ? data.albums : null;
}

export async function getLibrary() {
  if (r2Configured()) {
    try { const albums = await fromR2(); if (albums) return { albums, source: 'r2' }; }
    catch (e) { console.error('R2 data.json failed, using repo content', e); }
  }
  return { albums: local.albums, source: 'local' };
}

export async function findAlbum(slug) {
  const lib = await getLibrary();
  const album = lib.albums.find(a => a.slug === slug);
  return album ? { album, source: lib.source } : null;
}

const media = (source, folder, kind, file) => source === 'r2'
  ? r2Url(`albums/${folder}/${kind}/${file}`)
  : Promise.resolve(`${BASE}/media/${encodeURIComponent(folder)}/${kind}/${encodeURIComponent(file)}`);

export const fullSrc = (source, a, file) => media(source, a.folder, 'full', file);

export async function thumbProps(source, a, file) {
  const stem = file.replace(/\.jpe?g$/i, ''), ext = a.thumbExt || 'webp';
  const [s640, s1280] = await Promise.all([media(source, a.folder, 'thumb', `${stem}-640.${ext}`), media(source, a.folder, 'thumb', `${stem}-1280.${ext}`)]);
  return { src: s640, srcSet: `${s640} 640w, ${s1280} 1280w`, sizes: '(max-width:640px) 100vw, (max-width:1024px) 50vw, 33vw' };
}
