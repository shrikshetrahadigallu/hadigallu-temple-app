import { ClockCheck } from '../components/ClockCheck';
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

  const all: [string, string, boolean, string][] = [
    ['/office/dashboard', 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್', ctx.isAdmin, 'chart'],
    ['/office', 'ರಿಜಿಸ್ಟರ್', ctx.can('register') || ctx.can('confirm'), 'list'],
    ['/office/new', 'ಕೌಂಟರ್', ctx.can('counter'), 'plus'],
    ['/office/devotees', 'ಭಕ್ತರು', ctx.can('devotees'), 'people'],
    ['/office/print', 'ಪಟ್ಟಿಗಳು', ctx.can('prints') || ctx.can('prasada'), 'print'],
    ['/office/settings', 'ಸೆಟ್ಟಿಂಗ್ಸ್', ctx.isAdmin, 'gear'],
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
  const inWizard = path === '/office/new';
  return (
    <C.Provider value={ctx}>
      <div className={'off' + (inWizard ? ' wizmode' : '')}>
        <header className="otop">
          <div className="oin">
            <NavLink to={nav[0]?.[0] || '/office'} className="obrand" end>
              <span className="om lg-badge" aria-hidden="true"><img src="/logo-128.png" alt="" width="128" height="128" decoding="sync" /></span>
              <span><b>ಶ್ರೀ ಕ್ಷೇತ್ರ ಹಾದಿಗಲ್ಲು</b><small>ಕಚೇರಿ</small></span>
            </NavLink>
            <nav className="onav" aria-label="ಮುಖ್ಯ ಮೆನು">
              {nav.map(([to, label, , ic]) => <NavLink key={to} to={to} end><Icon n={ic} />{label}</NavLink>)}
            </nav>
            <UserMenu name={ctx.profile.full_name || ctx.profile.email || ''} admin={ctx.isAdmin} />
          </div>
        </header>
        <ClockCheck />
        <div className="obody"><Outlet /></div>
        {nav.length > 1 && (
          <nav className="otabs" aria-label="ಮುಖ್ಯ ಮೆನು">
            {nav.map(([to, label, , ic]) => <NavLink key={to} to={to} end><Icon n={ic} /><span>{to === '/office/dashboard' ? 'ಸಾರಾಂಶ' : label}</span></NavLink>)}
          </nav>
        )}
      </div>
    </C.Provider>
  );
}

function UserMenu({ name, admin }: { name: string; admin: boolean }) {
  const [open, setOpen] = useState(false);
  const initials = name.trim().split(/\s+/).map(w => [...w][0] || '').slice(0, 2).join('').toUpperCase() || '?';
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [open]);
  return (
    <div className="umenu" onClick={e => e.stopPropagation()}>
      <button type="button" className="av" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} title={name}>{initials}</button>
      {open && (
        <div className="pop" role="menu">
          <div className="who"><b>{name}</b><small>{admin ? 'Admin' : 'ಸಿಬ್ಬಂದಿ'}</small></div>
          <a role="menuitem" href="/" target="_blank" rel="noopener">ಭಕ್ತರ ಬುಕಿಂಗ್ ಪುಟ ↗</a>
          <button role="menuitem" type="button" onClick={() => sb.auth.signOut()}>Logout</button>
        </div>
      )}
    </div>
  );
}

const ICONS: Record<string, string> = {
  chart: 'M3 3v18h18M8 17v-5M13 17V8M18 17v-9',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  plus: 'M12 5v14M5 12h14',
  people: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M22 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8',
  print: 'M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
};
function Icon({ n }: { n: string }) {
  return <svg className="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[n]} /></svg>;
}
