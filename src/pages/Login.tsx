import Credit from '../components/Credit';
import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { sb, errMsg } from '../lib/supabase';
import { useSession } from '../office/Shell';
import { ClockCheck } from '../components/ClockCheck';

export default function Login() {
  const session = useSession();
  const loc = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (session) return <Navigate to={loc.state?.from || '/office'} replace />;
  return (
    <div className="lg">
      <ClockCheck />
      <form className="lg-card" onSubmit={async e => {
        e.preventDefault(); setErr(''); setBusy(true);
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) setErr(errMsg(error));
        setBusy(false);
      }}>
        <div className="lg-head">
          <div className="om lg-badge" aria-hidden="true"><img src="/logo-256.png" alt="" width="256" height="256" decoding="sync" /></div>
          <h1>ಕಚೇರಿ ಲಾಗಿನ್</h1>
          <p>ಶ್ರೀ ಅಭಯಲಕ್ಷ್ಮೀನೃಸಿಂಹ ದೇವಸ್ಥಾನ, ಹಾದಿಗಲ್ಲು</p>
        </div>
        <div className="lg-body">
          <label className="f"><span>ಇಮೇಲ್</span><input type="email" inputMode="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required autoFocus /></label>
          <label className="f"><span>ಪಾಸ್‌ವರ್ಡ್</span>
            <span className="lg-pw">
              <input type={show ? 'text' : 'password'} autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} required />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'ಪಾಸ್‌ವರ್ಡ್ ಮರೆಮಾಡಿ' : 'ಪಾಸ್‌ವರ್ಡ್ ತೋರಿಸಿ'}>{show ? 'ಮರೆಮಾಡಿ' : 'ತೋರಿಸಿ'}</button>
            </span>
          </label>
          {err && <p className="wz-err" role="alert">{err}</p>}
          <button className="wz-next lg-go" disabled={busy}>{busy ? 'ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…' : 'ಲಾಗಿನ್ →'}</button>
          <p className="note" style={{ textAlign: 'center' }}>ಖಾತೆ ಇಲ್ಲವೇ? ದೇವಸ್ಥಾನದ admin ಅವರನ್ನು ಕೇಳಿ.</p>
        </div>
      </form>
      <Link to="/" className="lg-back">← ಭಕ್ತರ ಸೇವಾ ಬುಕಿಂಗ್ ಪುಟ</Link>
      <Credit />
    </div>
  );
}
