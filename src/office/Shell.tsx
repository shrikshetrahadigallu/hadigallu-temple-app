import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { sb, errMsg } from '../lib/supabase';
import { Group, Profile, Seva, Settings, TEvent } from '../lib/data';

type Ctx = {
  profile: Profile; isAdmin: boolean; can: (p: string) => boolean; settings: Settings; groups: Group[]; sevas: Seva[]; events: TEvent[];
  reload: () => Promise<void>;
};
const C = createContext<Ctx | null>(null);
export const useOffice = () => useContext(C)!;

export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

export default function Shell() {
  const session = useSession();
  const loc = useLocation();
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [err, setErr] = useState('');
  const [inactive, setInactive] = useState(false);

  const load = useCallback(async () => {
    if (!session) return;
    try {
      const p = await sb.from('profiles').select('*').eq('id', session.user.id).single();
      if (p.error) throw p.error;
      const prof = p.data as Profile;
      if (!prof.active) { setInactive(true); return; }
      const [a, b, c, d] = await Promise.all([
        sb.from('settings').select('*').single(),
        sb.from('seva_groups').select('*').order('sort'),
        sb.from('sevas').select('*').order('sort'),
        sb.from('events').select('*').order('event_date', { ascending: true, nullsFirst: true }),
      ]);
      for (const r of [a, b, c, d]) if (r.error) throw r.error;
      const isAdmin = prof.role === 'admin';
      setCtx({ profile: prof, isAdmin, can: (x: string) => isAdmin || (prof.perms || []).includes(x), settings: a.data as Settings, groups: b.data as Group[], sevas: c.data as Seva[], events: d.data as TEvent[], reload: load });
    } catch (x) { setErr(errMsg(x)); }
  }, [session]);

  useEffect(() => { load(); }, [load]);

  if (session === undefined) return <div className="wrap page"><div className="empty">ಲೋಡ್ ಆಗುತ್ತಿದೆ…</div></div>;
  if (!session) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (inactive) return (
    <div className="wrap narrow page">
      <h1>ಖಾತೆ ಇನ್ನೂ ಚಾಲೂ ಆಗಿಲ್ಲ</h1>
      <p>ನೀವು ({session.user.email}) login ಆಗಿದ್ದೀರಿ, ಆದರೆ admin ಇನ್ನೂ ನಿಮ್ಮ ಖಾತೆಯನ್ನು ಚಾಲೂ ಮಾಡಿಲ್ಲ. ದಯವಿಟ್ಟು admin ಗೆ ತಿಳಿಸಿ.</p>
      <div><button className="btn ghost" onClick={() => sb.auth.signOut()}>Logout</button></div>
    </div>
  );
  if (err) return <div className="wrap narrow page"><p className="err">{err}</p><div className="btns"><button className="btn" onClick={() => { setErr(''); load(); }}>ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ</button><button className="btn ghost" onClick={() => sb.auth.signOut()}>Logout</button></div></div>;
  if (!ctx) return <div className="wrap page"><div className="empty">ಲೋಡ್ ಆಗುತ್ತಿದೆ…</div></div>;

  const all: [string, string, boolean][] = [
    ['/office', 'ರಿಜಿಸ್ಟರ್', ctx.can('register') || ctx.can('confirm')],
    ['/office/new', 'ಕೌಂಟರ್ ಸೇವೆ', ctx.can('counter')],
    ['/office/devotees', 'ಭಕ್ತರು', ctx.can('devotees')],
    ['/office/print', 'ಸಂಕಲ್ಪ · ಲೇಬಲ್', ctx.can('prints')],
    ['/office/settings', 'ಸೆಟ್ಟಿಂಗ್ಸ್', ctx.isAdmin],
  ];
  const nav = all.filter(x => x[2]);
  // Page guard: a page this login may not use → send to the first allowed page.
  const path = loc.pathname.replace(/\/$/, '') || '/office';
  const hit = all.find(x => x[0] === path);
  const receiptOk = path.startsWith('/office/receipt/');
  if (!receiptOk && hit && !hit[2]) {
    if (!nav.length) return <div className="wrap narrow page"><h1>ಯಾವ ಕೆಲಸಕ್ಕೂ ಅನುಮತಿ ಇಲ್ಲ</h1><p>Admin ಗೆ ತಿಳಿಸಿ.</p><div><button className="btn ghost" onClick={() => sb.auth.signOut()}>Logout</button></div></div>;
    return <Navigate to={nav[0][0]} replace />;
  }
  return (
    <C.Provider value={ctx}>
      <header className="top">
        <div className="wrap">
          <NavLink to="/office" className="brand">ಶ್ರೀ ಕ್ಷೇತ್ರ ಹಾದಿಗಲ್ಲು · ಕಚೇರಿ</NavLink>
          <nav>{nav.map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}</nav>
          <span className="who">{ctx.profile.full_name || ctx.profile.email}{ctx.isAdmin ? ' · admin' : ''}</span>
          <button className="btn ghost sm" style={{ color: '#f5ecd6', borderColor: '#3b5480' }} onClick={() => sb.auth.signOut()}>Logout</button>
        </div>
      </header>
      <Outlet />
    </C.Provider>
  );
}
