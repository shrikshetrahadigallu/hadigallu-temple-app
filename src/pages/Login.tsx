import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { sb, errMsg } from '../lib/supabase';
import { useSession } from '../office/Shell';

export default function Login() {
  const session = useSession();
  const loc = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (session) return <Navigate to={loc.state?.from || '/office'} replace />;
  return (
    <>
      <header className="band"><div className="om" aria-hidden="true">ॐ</div><h1>ಕಚೇರಿ Login</h1><p>ಶ್ರೀ ಅಭಯಲಕ್ಷ್ಮೀನೃಸಿಂಹ ದೇವಸ್ಥಾನ, ಹಾದಿಗಲ್ಲು</p></header>
      <main className="wrap narrow sec">
        <form className="card" style={{ maxWidth: 420, margin: '0 auto' }} onSubmit={async e => {
          e.preventDefault(); setErr(''); setBusy(true);
          const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: pw });
          if (error) setErr(errMsg(error));
          setBusy(false);
        }}>
          <label className="f"><span>ಇಮೇಲ್</span><input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></label>
          <label className="f"><span>ಪಾಸ್‌ವರ್ಡ್</span><input type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} required /></label>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn full" disabled={busy}>{busy ? 'ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…' : 'Login'}</button>
          <p className="note">ಹೊಸ ಸಿಬ್ಬಂದಿ ಖಾತೆಯನ್ನು admin Supabase ನಲ್ಲಿ ಸೇರಿಸುತ್ತಾರೆ.</p>
        </form>
      </main>
    </>
  );
}
