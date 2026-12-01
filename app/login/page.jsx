import Logo, { ThemeDot } from '../../components/Logo';
import { configured } from '../../lib/auth';
import { login } from './actions';

export const metadata = { title: 'Snaps' };

export default async function LoginPage({ searchParams }) {
  const sp = await searchParams;
  const next = typeof sp.next === 'string' ? sp.next : '/';
  return (
    <main className="login">
      <div className="login-box">
        <Logo />
        <form action={login}>
          <input type="hidden" name="next" value={next} />
          <input type="password" name="pw" placeholder="LYKILORÐ" aria-label="Lykilorð" autoComplete="current-password" autoFocus required />
          <button className="btn secondary" type="submit">Enter</button>
        </form>
        {sp.villa && <p className="login-error" role="alert">Rangt lykilorð</p>}
        {!configured() && <p className="login-error" role="alert">Lykilorð vantar í stillingar á Vercel</p>}
        <ThemeDot />
      </div>
    </main>
  );
}
