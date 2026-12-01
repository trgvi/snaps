import data from '../content/data.json';
export const albums = data.albums;
export const findAlbum = slug => albums.find(a => a.slug === slug);
const base = folder => `/media/${encodeURIComponent(folder)}`;
export const fullSrc = (a, file) => `${base(a.folder)}/full/${encodeURIComponent(file)}`;
export function thumbProps(a, file) {
  const b = `${base(a.folder)}/thumb/${encodeURIComponent(file.replace(/\.jpe?g$/i, ''))}`;
  return { src: `${b}-640.webp`, srcSet: `${b}-640.webp 640w, ${b}-1280.webp 1280w`,
    sizes: '(max-width:640px) 100vw, (max-width:1024px) 50vw, 33vw' };
}
