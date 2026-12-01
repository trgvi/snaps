import { notFound } from 'next/navigation';
import { Header } from '../../components/Logo';
import Gallery from '../../components/Gallery';
import { findAlbum, thumbProps, fullSrc } from '../../lib/data';
import { requireLogin } from '../../lib/guard';

export async function generateMetadata({ params }) {
  const a = findAlbum((await params).album);
  return { title: a ? `${a.name} · Snaps` : 'Snaps' };
}

export default async function AlbumPage({ params }) {
  const { album } = await params;
  const a = findAlbum(album);
  if (!a) notFound();
  await requireLogin(`/${a.slug}`);
  const photos = a.photos.map(p => ({ thumb: thumbProps(a, p.file), full: fullSrc(a, p.file), w: p.w, h: p.h, exif: p.exif }));
  return (
    <main className="page">
      <Header />
      <h1 className="album-title">{a.name}</h1>
      <Gallery name={a.name} photos={photos} />
    </main>
  );
}
