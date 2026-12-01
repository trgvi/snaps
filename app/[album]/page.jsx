import { notFound } from 'next/navigation';
import { Header } from '../../components/Logo';
import Gallery from '../../components/Gallery';
import { findAlbum, thumbProps, fullSrc } from '../../lib/data';
import { requireLogin } from '../../lib/guard';

export async function generateMetadata({ params }) {
  const hit = await findAlbum((await params).album);
  return { title: hit ? `${hit.album.name} · Snaps` : 'Snaps' };
}

export default async function AlbumPage({ params }) {
  const { album: slug } = await params;
  await requireLogin(`/${slug}`);
  const hit = await findAlbum(slug);
  if (!hit) notFound();
  const { album: a, source } = hit;
  // The cover opens the album; the rest follow capture time.
  const ordered = [...a.photos].sort((x, y) => (y.file === a.cover) - (x.file === a.cover));
  const photos = await Promise.all(ordered.map(async p => ({
    thumb: await thumbProps(source, a, p.file), full: await fullSrc(source, a, p.file), w: p.w, h: p.h, exif: p.exif,
  })));
  return (
    <main className="page">
      <Header />
      <h1 className="album-title">{a.name}</h1>
      <Gallery name={a.name} photos={photos} />
    </main>
  );
}
