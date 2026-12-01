import Link from 'next/link';
import { Header } from '../components/Logo';
import { albums, thumbProps } from '../lib/data';
import { requireLogin } from '../lib/guard';

export default async function Overview() {
  await requireLogin('/');
  return (
    <main className="page">
      <Header />
      <ul className="albums">
        {albums.map((a, i) => (
          <li key={a.slug}>
            <Link href={`/${a.slug}`}>
              <span className="frame"><img {...thumbProps(a, a.cover)} alt="" loading={i > 5 ? 'lazy' : 'eager'} decoding="async" /></span>
              <span className="album-meta"><span className="album-name">{a.name}</span><span className="album-count">{a.count} myndir</span></span>
            </Link>
          </li>
        ))}
      </ul>
      {albums.length === 0 && <p className="album-count">Engin albúm komin.</p>}
    </main>
  );
}
