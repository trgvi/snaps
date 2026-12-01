'use client';
// Album grid + lightbox. URL keeps ?mynd=N so a single photo can be linked.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Gallery({ name, photos }) {
  const [index, setIndex] = useState(null);
  const [zoomed, setZoomed] = useState(false);
  const [box, setBox] = useState(null);
  const imgRef = useRef(null), closeRef = useRef(null), dialogRef = useRef(null), lastFocus = useRef(null), touchX = useRef(null);
  const count = photos.length;

  const setUrl = i => {
    const u = new URL(location.href);
    if (i === null) u.searchParams.delete('mynd'); else u.searchParams.set('mynd', i + 1);
    history.replaceState(null, '', u);
  };
  const open = i => { lastFocus.current = document.activeElement; setZoomed(false); setIndex(i); setUrl(i); };
  const close = useCallback(() => { setIndex(null); setZoomed(false); setUrl(null); lastFocus.current?.focus({ preventScroll: true }); }, []);
  const step = useCallback(d => setIndex(i => { const n = (i + d + count) % count; setUrl(n); setZoomed(false); return n; }), [count]);

  const router = useRouter();
  useEffect(() => { // Esc in the album (lightbox closed) goes back to the album list
    if (index !== null) return;
    const key = e => { if (e.key === 'Escape') router.push('/'); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [index, router]);

  useEffect(() => { // open from ?mynd=N
    const n = Number(new URL(location.href).searchParams.get('mynd'));
    if (n >= 1 && n <= count) setIndex(n - 1);
  }, [count]);

  useEffect(() => {
    if (index === null) return;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus({ preventScroll: true }); // focus the dialog, not a button, so no focus ring shows
    const key = e => {
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'Escape') close();
      else if (e.key === '+' || e.key === '=' || e.key === ' ') { e.preventDefault(); setZoomed(z => !z); }
    };
    const fit = () => fitNow();
    addEventListener('keydown', key); addEventListener('resize', fit);
    for (const d of [-1, 1]) new Image().src = photos[(index + d + count) % count].full; // preload neighbours
    return () => { removeEventListener('keydown', key); removeEventListener('resize', fit); document.body.style.overflow = ''; };
  }, [index, count, photos, step, close]);

  // Landscape screens: controls sit on the photo. Portrait (phones): counter and +/× at the top of the screen, EXIF at the bottom.
  function fitNow() {
    if (matchMedia('(orientation: portrait)').matches) return setBox(null);
    const r = imgRef.current?.getBoundingClientRect();
    if (r?.width) setBox({ left: r.left, top: r.top, width: r.width, height: r.height });
  }
  const p = index === null ? null : photos[index];

  return (
    <>
      <ul className="photos">
        {photos.map((ph, i) => (
          <li key={ph.full}>
            <button type="button" onClick={() => open(i)} aria-label={`Opna mynd ${i + 1}`}>
              <img {...ph.thumb} alt="" loading={i > 8 ? 'lazy' : 'eager'} decoding="async" />
            </button>
          </li>
        ))}
      </ul>

      {p && (
        <div ref={dialogRef} tabIndex={-1} className={`lightbox open${zoomed ? ' zoomed' : ''}`} role="dialog" aria-modal="true" aria-label="Myndaskoðari"
          onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
          onTouchEnd={e => { if (touchX.current === null || zoomed) return; const dx = e.changedTouches[0].clientX - touchX.current; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); touchX.current = null; }}>
          <div className="lb-stage" onClick={e => { if (e.target === e.currentTarget) close(); }}>
            <img ref={imgRef} key={p.full} src={p.full} width={p.w} height={p.h} alt={`${name}, mynd ${index + 1}`}
              onLoad={fitNow} onClick={() => setZoomed(z => !z)} />
          </div>
          <div className="lb-ui" style={box ? { inset: 'auto', ...Object.fromEntries(Object.entries(box).map(([k, v]) => [k, v + 'px'])) } : undefined}>
            <div className="lb-count on-image" aria-live="polite">{index + 1} / {count}</div>
            <div className="lb-tools">
              <button type="button" className="lb-btn" aria-label="Stækka" onClick={() => setZoomed(z => !z)}><svg viewBox="0 0 24 24"><path d="M12 5V19M5 12H19" /></svg></button>
              <button type="button" className="lb-btn" aria-label="Loka" ref={closeRef} onClick={close}><svg viewBox="0 0 24 24"><path d="M6 6L18 18M18 6L6 18" /></svg></button>
            </div>
            <button type="button" className="lb-btn lb-prev" aria-label="Fyrri mynd" onClick={() => step(-1)}><svg viewBox="0 0 48 48"><path d="M30 10L16 24L30 38" /></svg></button>
            <button type="button" className="lb-btn lb-next" aria-label="Næsta mynd" onClick={() => step(1)}><svg viewBox="0 0 48 48"><path d="M18 10L32 24L18 38" /></svg></button>
            <div className="lb-exif on-image">
              {p.exif.map((x, k) => <span key={k}>{k > 0 && <span className="dot">·</span>}{x}</span>)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
