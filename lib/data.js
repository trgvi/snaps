// Albums come from R2 (data.json in the bucket) when it is configured and populated,
// otherwise from content/ in the repo. Image URLs follow the same source.
import local from '../content/data.json';
import { r2Configured, r2Url } from './r2';

async function fromR2() {
  const res = await fetch(await r2Url('data.json'), { next: { revalidate: 60 } }); // new albums show within a minute
  if (!res.ok) return null;
  const data = await res.json();
  return Array.isArray(data.albums) && data.albums.length ? data.albums : null;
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
  : Promise.resolve(`/media/${encodeURIComponent(folder)}/${kind}/${encodeURIComponent(file)}`);

export const fullSrc = (source, a, file) => media(source, a.folder, 'full', file);

export async function thumbProps(source, a, file) {
  const stem = file.replace(/\.jpe?g$/i, '');
  const [s640, s1280] = await Promise.all([media(source, a.folder, 'thumb', `${stem}-640.webp`), media(source, a.folder, 'thumb', `${stem}-1280.webp`)]);
  return { src: s640, srcSet: `${s640} 640w, ${s1280} 1280w`, sizes: '(max-width:640px) 100vw, (max-width:1024px) 50vw, 33vw' };
}
