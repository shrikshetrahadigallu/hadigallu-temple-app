import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { sb, errMsg } from '../lib/supabase';
import { DEFAULT_PERMS, PERMS, Profile, Seva, Settings, TEvent, rno } from '../lib/data';
import { useOffice } from './Shell';

function Msg({ m }: { m: { ok?: string; err?: string } }) {
  return <>{m.err && <p className="err">{m.err}</p>}{m.ok && <p className="ok">{m.ok}</p>}</>;
}

export default function SettingsPage() {
  const o = useOffice();
  if (!o.isAdmin) return <Navigate to="/office" replace />;
  return (
    <main className="wrap page">
      <h1>ಸೆಟ್ಟಿಂಗ್ಸ್</h1>
      <UseEventsCard />
      {o.settings.use_events && <EventsCard />}
      <SevasCard />
      <ReceiptNoCard />
      <TempleCard />
      <StaffCard />
    </main>
  );
}

function TempleCard() {
  const { settings, reload } = useOffice();
  const [s, setS] = useState<Settings>(settings);
  const [m, setM] = useState({});
  const f = (k: Exclude<keyof Settings, 'use_events'>, label: string, hint?: string) => (
    <label className="f"><span>{label}{hint && <small> — {hint}</small>}</span><input value={s[k]} onChange={e => setS({ ...s, [k]: e.target.value })} /></label>
  );
  return (
    <section className="card">
      <h2>ದೇವಸ್ಥಾನದ ವಿವರ</h2>
      {f('temple_name', 'ಹೆಸರು')}
      {f('address', 'ವಿಳಾಸ', 'ರಸೀದಿ ಮತ್ತು ಲೇಬಲ್‌ನಲ್ಲಿ ಬರುತ್ತದೆ')}
      <div className="row">{f('upi_id', 'UPI ID')}{f('upi_payee', 'UPI ಹೆಸರು')}</div>
      <div className="row">{f('whatsapp', 'WhatsApp', '91 ಸೇರಿಸಿ, ಉದಾ 919663702615')}{f('email', 'ಇಮೇಲ್')}</div>
      <Msg m={m} />
      <div><button className="btn" onClick={async () => {
        const { temple_name, address, upi_id, upi_payee, whatsapp, email } = s;
        const { error } = await sb.from('settings').update({ temple_name, address, upi_id, upi_payee, whatsapp, email, updated_at: new Date().toISOString() }).eq('id', 1);
        setM(error ? { err: errMsg(error) } : { ok: 'ಉಳಿಸಲಾಗಿದೆ.' }); if (!error) reload();
      }}>ಉಳಿಸಿ</button></div>
    </section>
  );
}

function UseEventsCard() {
  const { settings, reload } = useOffice();
  const [m, setM] = useState({});
  const on = settings.use_events;
  return (
    <section className="card">
      <h2>ಉತ್ಸವ ಆಯ್ಕೆ</h2>
      <label className="chk" style={{ fontSize: 17 }}>
        <input type="checkbox" checked={on} onChange={async e => {
          const { error } = await sb.from('settings').update({ use_events: e.target.checked, updated_at: new Date().toISOString() }).eq('id', 1);
          setM(error ? { err: errMsg(error) } : {}); if (!error) reload();
        }} />
        <b>{on ? 'ಉತ್ಸವ ಆಯ್ಕೆ ಚಾಲೂ ಇದೆ' : 'ಉತ್ಸವ ಆಯ್ಕೆ ಆಫ್ ಆಗಿದೆ'}</b>
      </label>
      <p className="note">{on
        ? 'ಭಕ್ತರು ಮತ್ತು ಕೌಂಟರ್ ಮೊದಲು ಉತ್ಸವ (ಉದಾ: ಮಕರ ಸಂಕ್ರಮಣ) ಆರಿಸುತ್ತಾರೆ; ಆ ಉತ್ಸವದ ಸೇವೆಗಳು ಮಾತ್ರ ಕಾಣುತ್ತವೆ. ರಿಜಿಸ್ಟರ್ ಮತ್ತು ಸಂಕಲ್ಪ ಪಟ್ಟಿ ಉತ್ಸವವಾರು.'
        : 'ಉತ್ಸವ ಕೇಳುವುದಿಲ್ಲ — ಎಲ್ಲ ಸೇವೆಗಳು ಗುಂಪುಗಳಾಗಿ ಕಾಣುತ್ತವೆ, ಸೇವೆಯ ದಿನಾಂಕ ಮಾತ್ರ ಆರಿಸಬೇಕು. ರಿಜಿಸ್ಟರ್ ಮತ್ತು ಸಂಕಲ್ಪ ಪಟ್ಟಿ ದಿನಾಂಕವಾರು. ನವರಾತ್ರಿಯಂತಹ ಉತ್ಸವಕ್ಕೆ ಬೇಕಾದಾಗ ಚಾಲೂ ಮಾಡಿ.'}</p>
      <Msg m={m} />
    </section>
  );
}

function EventsCard() {
  const { events, groups, reload } = useOffice();
  const [m, setM] = useState({});
  const [nw, setNw] = useState({ group_id: groups[0]?.id || 0, name_kn: '', event_date: '' });
  const gname = (id: number) => groups.find(g => g.id === id)?.name_kn;
  async function upd(e: TEvent, patch: Partial<TEvent>) {
    const { error } = await sb.from('events').update(patch).eq('id', e.id);
    setM(error ? { err: errMsg(error) } : { ok: 'ಉಳಿಸಲಾಗಿದೆ.' }); if (!error) reload();
  }
  return (
    <section className="card">
      <h2>ಉತ್ಸವಗಳು ಮತ್ತು ದಿನಾಂಕಗಳು</h2>
      <p className="note">"ಬುಕಿಂಗ್ ತೆರೆದಿದೆ" ಆಗಿರುವ, ಇಂದು ಅಥವಾ ಮುಂದಿನ ದಿನಾಂಕದ ಉತ್ಸವಗಳು ಮಾತ್ರ ಭಕ್ತರ ಪುಟದಲ್ಲಿ ಕಾಣುತ್ತವೆ (ಮೊದಲ 6). ಸಂಕ್ರಮಣ ದಿನಾಂಕಗಳನ್ನು ಪಂಚಾಂಗದೊಂದಿಗೆ ಹೋಲಿಸಿ ನೋಡಿ. ದಿನಾಂಕ ಖಾಲಿ ಬಿಟ್ಟರೆ ಭಕ್ತರೇ ದಿನಾಂಕ ಆರಿಸುತ್ತಾರೆ.</p>
      <div className="sv-list">
        {events.map(e => <EventItem key={e.id} e={e} gname={gname(e.group_id) || ''} upd={upd} onDel={async () => {
          const { error } = await sb.from('events').delete().eq('id', e.id);
          setM(error ? { err: errMsg(error) } : { ok: 'ಅಳಿಸಲಾಗಿದೆ.' }); if (!error) reload();
        }} />)}
      </div>
      <h3 className="add-h">+ ಹೊಸ ಉತ್ಸವ ಸೇರಿಸಿ</h3>
      <div className="row add-row" style={{ alignItems: 'end' }}>
        <label className="f"><span>ವಿಧ</span><select value={nw.group_id} onChange={e => setNw({ ...nw, group_id: Number(e.target.value) })}>{groups.map(g => <option key={g.id} value={g.id}>{g.name_kn}</option>)}</select></label>
        <label className="f"><span>ಹೊಸ ಉತ್ಸವದ ಹೆಸರು</span><input value={nw.name_kn} onChange={e => setNw({ ...nw, name_kn: e.target.value })} placeholder="ಉದಾ: ನವರಾತ್ರಿ 2027" /></label>
        <label className="f"><span>ದಿನಾಂಕ</span><input type="date" value={nw.event_date} onChange={e => setNw({ ...nw, event_date: e.target.value })} /></label>
        <button className="btn" onClick={async () => {
          if (!nw.name_kn.trim()) { setM({ err: 'ಹೆಸರು ಬೇಕು' }); return; }
          const { error } = await sb.from('events').insert({ group_id: nw.group_id, name_kn: nw.name_kn.trim(), event_date: nw.event_date || null, booking_open: true });
          setM(error ? { err: errMsg(error) } : { ok: 'ಸೇರಿಸಲಾಗಿದೆ.' }); if (!error) { setNw({ ...nw, name_kn: '', event_date: '' }); reload(); }
        }}>+ ಸೇರಿಸಿ</button>
      </div>
      <Msg m={m} />
    </section>
  );
}


function SevasCard() {
  const { sevas, groups, reload } = useOffice();
  const [m, setM] = useState({});
  const [g, setG] = useState(groups[0]?.id || 0);
  const [nw, setNw] = useState({ name_kn: '', name_en: '', price: '' });
  const list = sevas.filter(s => s.group_id === g).sort((a, b) => a.sort - b.sort || a.id - b.id);
  return (
    <section className="card">
      <h2>ಸೇವೆಗಳು ಮತ್ತು ಬೆಲೆ</h2>
      <div className="tabs">{groups.map(x => <button key={x.id} aria-pressed={g === x.id} onClick={() => setG(x.id)}>{x.name_kn}</button>)}</div>
      <p className="note">ಬೆಲೆ 0 ಇದ್ದರೆ ಆ ಸೇವೆ ಭಕ್ತರ ಪುಟದಲ್ಲಿ ಕಾಣುವುದಿಲ್ಲ; ಕೌಂಟರ್‌ನಲ್ಲಿ ಮೊತ್ತ ಬರೆದು ರಸೀದಿ ಕೊಡಬಹುದು. ಬೇಡವಾದ ಸೇವೆಯನ್ನು "ಚಾಲೂ" ತೆಗೆದು ನಿಲ್ಲಿಸಿ — ಹಳೆಯ ರಸೀದಿಗಳು ಹಾಗೆಯೇ ಇರುತ್ತವೆ.</p>
      <div className="sv-list">
        {list.map((x, i) => <SevaItem key={x.id} s={x} first={i === 0} last={i === list.length - 1}
          onMove={async dir => {
            const order = [...list]; const j = i + dir; [order[i], order[j]] = [order[j], order[i]];
            const changes = order.map((y, k) => ({ id: y.id, sort: k + 1 })).filter((c, k) => order[k].sort !== c.sort);
            const res = await Promise.all(changes.map(c => sb.from('sevas').update({ sort: c.sort }).eq('id', c.id)));
            const bad = res.find(r => r.error); setM(bad ? { err: errMsg(bad.error) } : {}); reload();
          }}
          onSave={async p => {
            const { error } = await sb.from('sevas').update(p).eq('id', x.id);
            setM(error ? { err: errMsg(error) } : {}); if (!error) reload();
            return !error;
          }} />)}
      </div>
      <h3 className="add-h">+ ಹೊಸ ಸೇವೆ ಸೇರಿಸಿ</h3>
      <div className="row add-row" style={{ alignItems: 'end' }}>
        <label className="f"><span>ಸೇವೆಯ ಹೆಸರು (ಕನ್ನಡ)</span><input value={nw.name_kn} onChange={e => setNw({ ...nw, name_kn: e.target.value })} /></label>
        <label className="f"><span>English</span><input value={nw.name_en} onChange={e => setNw({ ...nw, name_en: e.target.value })} /></label>
        <label className="f"><span>ಬೆಲೆ ₹</span><input inputMode="numeric" value={nw.price} onChange={e => setNw({ ...nw, price: e.target.value.replace(/\D/g, '') })} /></label>
        <button className="btn" onClick={async () => {
          if (!nw.name_kn.trim()) { setM({ err: 'ಹೆಸರು ಬೇಕು' }); return; }
          const { error } = await sb.from('sevas').insert({ group_id: g, name_kn: nw.name_kn.trim(), name_en: nw.name_en.trim(), price: Number(nw.price) || 0, sort: list.length + 1 });
          setM(error ? { err: errMsg(error) } : { ok: 'ಸೇರಿಸಲಾಗಿದೆ.' }); if (!error) { setNw({ name_kn: '', name_en: '', price: '' }); reload(); }
        }}>+ ಸೇರಿಸಿ</button>
      </div>
      <Msg m={m} />
    </section>
  );
}


function ReceiptNoCard() {
  const [next, setNext] = useState<number | null>(null);
  const [v, setV] = useState('');
  const [m, setM] = useState({});
  const load = () => sb.rpc('next_receipt_no').then(({ data }) => setNext(data as number));
  useEffect(() => { load(); }, []);
  return (
    <section className="card">
      <h2>ರಸೀದಿ ಸಂಖ್ಯೆ</h2>
      <p style={{ margin: 0 }}>ಮುಂದಿನ ರಸೀದಿ ಸಂಖ್ಯೆ: <b style={{ fontSize: 22 }}>{next == null ? '…' : rno(next)}</b></p>
      <p className="note">ಹಳೆಯ ರಸೀದಿ ಪುಸ್ತಕದ ಸಂಖ್ಯೆಯಿಂದ ಮುಂದುವರಿಸಬೇಕಾದರೆ, ಮುಂದಿನ ಸಂಖ್ಯೆಯನ್ನು ಇಲ್ಲಿ ಹಾಕಿ. ಈಗಾಗಲೇ ಬಳಸಿದ ಸಂಖ್ಯೆಗಿಂತ ಕಡಿಮೆ ಹಾಕಲು ಆಗುವುದಿಲ್ಲ.</p>
      <div className="btns">
        <input className="in" style={{ maxWidth: 160 }} inputMode="numeric" value={v} onChange={e => setV(e.target.value.replace(/\D/g, ''))} placeholder="ಉದಾ: 1251" aria-label="ಮುಂದಿನ ರಸೀದಿ ಸಂಖ್ಯೆ" />
        <button className="btn" onClick={async () => {
          if (!Number(v)) return;
          const { error } = await sb.rpc('set_next_receipt_no', { p_next: Number(v) });
          setM(error ? { err: errMsg(error) } : { ok: 'ಬದಲಾಯಿಸಲಾಗಿದೆ.' }); if (!error) { setV(''); load(); }
        }}>ಬದಲಿಸಿ</button>
      </div>
      <Msg m={m} />
    </section>
  );
}

function StaffCard() {
  const { profile } = useOffice();
  const [list, setList] = useState<Profile[]>([]);
  const [m, setM] = useState({});
  const [pw, setPw] = useState<Profile | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const load = () => sb.from('profiles').select('*').order('created_at').then(({ data, error }) => (error ? setM({ err: errMsg(error) }) : setList(data as Profile[])));
  useEffect(() => { load(); }, []);
  async function upd(p: Profile, patch: Partial<Profile>) {
    const { error } = await sb.from('profiles').update(patch).eq('id', p.id);
    if (error) setM({ err: errMsg(error) }); else { setM({}); setSaved(p.id); setTimeout(() => setSaved(x => (x === p.id ? null : x)), 1800); }
    load();
  }
  return (
    <section className="card">
      <h2>ಸಿಬ್ಬಂದಿ ಖಾತೆಗಳು</h2>
      <p className="note">ಹೊಸ ಸಿಬ್ಬಂದಿಯನ್ನು ಕೆಳಗಿನ "ಹೊಸ ಸಿಬ್ಬಂದಿ ಸೇರಿಸಿ" ಭಾಗದಲ್ಲಿ ಸೇರಿಸಿ — ಅವರು ಕೂಡಲೇ ಆ ಇಮೇಲ್, ಪಾಸ್‌ವರ್ಡ್‌ನಿಂದ ಲಾಗಿನ್ ಆಗಬಹುದು. "ಚಾಲೂ" ತೆಗೆದರೆ ಅವರ ಪ್ರವೇಶ ನಿಲ್ಲುತ್ತದೆ. ಸಿಬ್ಬಂದಿಗೆ ಸೆಟ್ಟಿಂಗ್ಸ್ ಕಾಣುವುದಿಲ್ಲ.</p>      <Msg m={m} />
      <div className="stf-list">
        {list.map(p => {
          const me = p.id === profile.id;
          const ini = (p.full_name || p.email || '?').trim().split(/\s+/).map(w => [...w][0] || '').slice(0, 2).join('').toUpperCase();
          return (
            <article key={p.id} className={'stf' + (p.active ? '' : ' is-off') + (saved === p.id ? ' saved' : '')}>
              <header>
                <span className="av" aria-hidden="true">{ini}</span>
                <div className="who">
                  <NameInput p={p} onSave={n => upd(p, { full_name: n })} />
                  <small>{p.email}</small>
                </div>
                {me ? <span className="tag">ನೀವು</span> : <span className={'tag ' + (p.active ? 'on' : '')}>{p.active ? 'ಚಾಲೂ' : 'ನಿಲ್ಲಿಸಿದೆ'}</span>}
              </header>
              <div className="stf-row">
                <label className="f"><span>ಪಾತ್ರ</span>
                  <select className="in" value={p.role} disabled={me} onChange={e => upd(p, { role: e.target.value as Profile['role'] })}><option value="staff">ಸಿಬ್ಬಂದಿ</option><option value="admin">Admin</option></select>
                </label>
                <label className={'sw' + (me ? ' dis' : '')}>
                  <input type="checkbox" role="switch" checked={p.active} disabled={me} onChange={e => upd(p, { active: e.target.checked })} />
                  <span className="tr" aria-hidden="true"><i /></span><span>ಲಾಗಿನ್ ಚಾಲೂ</span>
                </label>
              </div>
              {p.role === 'admin'
                ? <p className="mut" style={{ margin: 0 }}>Admin — ಎಲ್ಲ ಕೆಲಸಕ್ಕೂ ಅನುಮತಿ ಇದೆ.</p>
                : <div className="f"><span>ಅನುಮತಿಗಳು <small>({(p.perms || []).length}/{PERMS.length})</small></span><PermBoxes value={p.perms || []} onChange={v => upd(p, { perms: v })} /></div>}
              {!me && <div><button className="btn sm ghost" onClick={() => setPw(p)}>🔑 ಪಾಸ್‌ವರ್ಡ್ ಬದಲಿಸಿ</button></div>}
              {saved === p.id && <span className="stf-ok" role="status">✓ ಉಳಿಸಲಾಗಿದೆ</span>}
            </article>
          );
        })}
      </div>
      <AddStaff onDone={load} />
      {pw && <PasswordDialog p={pw} onClose={() => setPw(null)} />}
    </section>
  );
}

function NameInput({ p, onSave }: { p: Profile; onSave: (n: string) => void }) {
  const [v, setV] = useState(p.full_name);
  return <input className="in" style={{ minHeight: 38 }} value={v} placeholder="ಹೆಸರು" onChange={e => setV(e.target.value)} onBlur={() => v !== p.full_name && onSave(v.trim())} aria-label="ಹೆಸರು" />;
}

/** Calls the staff-admin Edge Function (runs with admin rights on the server). */
async function staffAdmin(body: Record<string, unknown>): Promise<string | null> {
  const { data, error } = await sb.functions.invoke('staff-admin', { body });
  if (!error) return (data as { error?: string })?.error || null;
  const ctx = (error as { context?: Response }).context;
  try { const j = await ctx?.json(); if (j?.error) return j.error; } catch { /* ignore */ }
  return errMsg(error);
}

function genPass() {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = ''; const r = crypto.getRandomValues(new Uint32Array(10));
  r.forEach(n => { s += a[n % a.length]; });
  return s;
}

function AddStaff({ onDone }: { onDone: () => void }) {
  const blank = { full_name: '', email: '', password: '', role: 'staff', perms: DEFAULT_PERMS };
  const [v, setV] = useState(blank);
  const [m, setM] = useState<{ ok?: string; err?: string }>({});
  const [busy, setBusy] = useState(false);
  return (
    <div className="addstaff" style={{ borderTop: '1px solid #e5dcc3', marginTop: 16, paddingTop: 12 }}>
      <h3 style={{ margin: '0 0 8px' }}>ಹೊಸ ಸಿಬ್ಬಂದಿ ಸೇರಿಸಿ</h3>
      <div className="row">
        <label className="f"><span>ಹೆಸರು</span><input value={v.full_name} onChange={e => setV({ ...v, full_name: e.target.value })} /></label>
        <label className="f"><span>ಇಮೇಲ್ <small>— ಲಾಗಿನ್‌ಗೆ</small></span><input type="email" inputMode="email" autoComplete="off" value={v.email} onChange={e => setV({ ...v, email: e.target.value })} /></label>
      </div>
      <div className="row">
        <label className="f"><span>ಪಾಸ್‌ವರ್ಡ್ <small>— ಕನಿಷ್ಠ 8 ಅಕ್ಷರ</small></span>
          <span style={{ display: 'flex', gap: 6 }}>
            <input type="text" autoComplete="new-password" value={v.password} onChange={e => setV({ ...v, password: e.target.value })} />
            <button type="button" className="btn sm ghost" onClick={() => setV({ ...v, password: genPass() })}>ರಚಿಸಿ</button>
          </span>
        </label>
        <label className="f"><span>ಪಾತ್ರ</span><select value={v.role} onChange={e => setV({ ...v, role: e.target.value })}><option value="staff">ಸಿಬ್ಬಂದಿ</option><option value="admin">Admin</option></select></label>
      </div>
      {v.role === 'staff' && <div className="f"><span>ಅನುಮತಿಗಳು <small>— ಏನೇನು ಮಾಡಬಹುದು</small></span><PermBoxes value={v.perms} onChange={perms => setV({ ...v, perms })} /></div>}
      <Msg m={m} />
      <div><button className="btn" disabled={busy} onClick={async () => {
        setBusy(true); setM({});
        const err = await staffAdmin({ action: 'create', ...v });
        setBusy(false);
        if (err) { setM({ err }); return; }
        setM({ ok: `${v.full_name} ಸೇರಿಸಲಾಗಿದೆ. ಲಾಗಿನ್: ${v.email.trim().toLowerCase()} · ಪಾಸ್‌ವರ್ಡ್: ${v.password} — ಇದನ್ನು ಅವರಿಗೆ ತಿಳಿಸಿ.` });
        setV(blank); onDone();
      }}>{busy ? 'ಸೇರಿಸುತ್ತಿದೆ…' : 'ಸೇರಿಸಿ'}</button></div>
    </div>
  );
}

function PasswordDialog({ p, onClose }: { p: Profile; onClose: () => void }) {
  const [pw, setPw] = useState(genPass());
  const [m, setM] = useState<{ ok?: string; err?: string }>({});
  const [busy, setBusy] = useState(false);
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-label="ಪಾಸ್‌ವರ್ಡ್ ಬದಲಿಸಿ" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="dlg" style={{ maxWidth: 420 }}>
        <h2>ಪಾಸ್‌ವರ್ಡ್ ಬದಲಿಸಿ</h2>
        <p className="note">{p.full_name || p.email} ಅವರ ಹೊಸ ಪಾಸ್‌ವರ್ಡ್:</p>
        <label className="f"><span>ಹೊಸ ಪಾಸ್‌ವರ್ಡ್</span><input value={pw} onChange={e => setPw(e.target.value)} /></label>
        <Msg m={m} />
        <div style={{ display: 'flex', gap: 8 }}>
          {!m.ok && <button className="btn" disabled={busy} onClick={async () => {
            setBusy(true); const err = await staffAdmin({ action: 'set_password', user_id: p.id, password: pw }); setBusy(false);
            setM(err ? { err } : { ok: `ಬದಲಾಯಿತು. ಹೊಸ ಪಾಸ್‌ವರ್ಡ್: ${pw} — ಅವರಿಗೆ ತಿಳಿಸಿ.` });
          }}>ಉಳಿಸಿ</button>}
          <button className="btn ghost" onClick={onClose}>ಮುಚ್ಚಿ</button>
        </div>
      </div>
    </div>
  );
}

function PermBoxes({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="perms" role="group" aria-label="ಅನುಮತಿಗಳು">
      {PERMS.map(([k, label]) => {
        const on = value.includes(k);
        return (
          <button key={k} type="button" className={'perm' + (on ? ' on' : '')} aria-pressed={on}
            onClick={() => onChange(on ? value.filter(x => x !== k) : [...value, k])}>
            <span className="bx" aria-hidden="true">{on ? '✓' : ''}</span>{label}
          </button>
        );
      })}
    </div>
  );
}

function SevaItem({ s, first, last, onMove, onSave }: {
  s: Seva; first: boolean; last: boolean; onMove: (dir: 1 | -1) => void; onSave: (p: Partial<Seva>) => Promise<boolean>;
}) {
  const [v, setV] = useState({ name_kn: s.name_kn, name_en: s.name_en, price: String(s.price) });
  const [ok, setOk] = useState(false);
  useEffect(() => { setV({ name_kn: s.name_kn, name_en: s.name_en, price: String(s.price) }); }, [s.name_kn, s.name_en, s.price]);
  const dirty = v.name_kn !== s.name_kn || v.name_en !== s.name_en || v.price !== String(s.price);
  const flash = () => { setOk(true); setTimeout(() => setOk(false), 1600); };
  return (
    <article className={'svc' + (s.active ? '' : ' is-off') + (ok ? ' saved' : '') + (dirty ? ' dirty' : '')}>
      <div className="sv-ord">
        <button type="button" disabled={first} onClick={() => onMove(-1)} aria-label="ಮೇಲೆ ಸರಿಸಿ">▲</button>
        <button type="button" disabled={last} onClick={() => onMove(1)} aria-label="ಕೆಳಗೆ ಸರಿಸಿ">▼</button>
      </div>
      <div className="sv-main">
        <input className="in sv-kn" value={v.name_kn} onChange={e => setV({ ...v, name_kn: e.target.value })} aria-label="ಸೇವೆಯ ಹೆಸರು (ಕನ್ನಡ)" />
        <input className="in sv-en" value={v.name_en} placeholder="English name" onChange={e => setV({ ...v, name_en: e.target.value })} aria-label="English name" />
        <div className="sv-row">
          <label className="sv-price"><span>₹</span><input inputMode="numeric" value={v.price} onChange={e => setV({ ...v, price: e.target.value.replace(/\D/g, '').slice(0, 7) })} aria-label="ಬೆಲೆ" /></label>
          {Number(v.price) === 0 && <small className="tag">ಕೌಂಟರ್ ಮಾತ್ರ</small>}
          <label className="sw">
            <input type="checkbox" role="switch" checked={s.active} onChange={async e => { if (await onSave({ active: e.target.checked })) flash(); }} />
            <span className="tr" aria-hidden="true"><i /></span><span>{s.active ? 'ಚಾಲೂ' : 'ನಿಲ್ಲಿಸಿದೆ'}</span>
          </label>
        </div>
        {dirty && (
          <div className="sv-act">
            <button className="btn sm" onClick={async () => { if (await onSave({ name_kn: v.name_kn.trim(), name_en: v.name_en.trim(), price: Number(v.price) || 0 })) flash(); }}>ಉಳಿಸಿ</button>
            <button className="btn sm ghost" onClick={() => setV({ name_kn: s.name_kn, name_en: s.name_en, price: String(s.price) })}>ಬೇಡ</button>
          </div>
        )}
      </div>
      {ok && <span className="stf-ok" role="status">✓ ಉಳಿಸಲಾಗಿದೆ</span>}
    </article>
  );
}

function EventItem({ e, gname, upd, onDel }: { e: TEvent; gname: string; upd: (e: TEvent, p: Partial<TEvent>) => void; onDel: () => void }) {
  const [name, setName] = useState(e.name_kn);
  const [date, setDate] = useState(e.event_date || '');
  const [sure, setSure] = useState(false);
  const dirty = name !== e.name_kn || date !== (e.event_date || '');
  return (
    <article className={'svc ev' + (e.booking_open ? '' : ' is-off') + (dirty ? ' dirty' : '')}>
      <div className="sv-main">
        <small className="tag">{gname}</small>
        <input className="in sv-kn" value={name} onChange={x => setName(x.target.value)} aria-label="ಉತ್ಸವದ ಹೆಸರು" />
        <div className="sv-row">
          <input className="in" style={{ maxWidth: 200 }} type="date" value={date} onChange={x => setDate(x.target.value)} aria-label="ದಿನಾಂಕ" />
          <label className="sw">
            <input type="checkbox" role="switch" checked={e.booking_open} onChange={x => upd(e, { booking_open: x.target.checked })} />
            <span className="tr" aria-hidden="true"><i /></span><span>{e.booking_open ? 'ಬುಕಿಂಗ್ ತೆರೆದಿದೆ' : 'ಮುಚ್ಚಿದೆ'}</span>
          </label>
        </div>
        <div className="sv-act">
          {dirty && <button className="btn sm" onClick={() => upd(e, { name_kn: name.trim(), event_date: date || null })}>ಉಳಿಸಿ</button>}
          <button className="btn sm ghost del" onClick={() => (sure ? onDel() : (setSure(true), setTimeout(() => setSure(false), 4000)))}>{sure ? 'ಖಚಿತವೇ? ಮತ್ತೆ ಒತ್ತಿ' : '🗑 ಅಳಿಸಿ'}</button>
        </div>
      </div>
    </article>
  );
}
