import Link from 'next/link';
export default function Logo() {
  const r = [[0,0,9,2],[0,0,2,8],[57,0,9,2],[64,0,2,8],[0,42,9,2],[0,36,2,8],[57,42,9,2],[64,36,2,8]];
  return (
    <Link className="logo" href="/" aria-label="Snaps, forsíða">
      <span className="logo-mark">
        <svg viewBox="0 0 66 44" aria-hidden="true" fill="currentColor" shapeRendering="crispEdges">
          {r.map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} />)}
        </svg>
        <span className="logo-word">Snaps</span>
      </span>
      <span className="logo-url">tryggvihilmars.com</span>
    </Link>
  );
}
export const ThemeDot = () => <button className="theme-toggle" data-theme-toggle aria-label="Skipta um útlit" type="button" />;
export function Header() {
  return <header className="snaps-header"><Logo /><ThemeDot /></header>;
}
