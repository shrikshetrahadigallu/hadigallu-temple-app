import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { sb, errMsg } from '../lib/supabase';
import { Profile, Seva, Settings, TEvent, rno } from '../lib/data';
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
      <div className="scroll">
        <table className="tbl">
          <thead><tr><th>ವಿಧ</th><th>ಹೆಸರು</th><th>ದಿನಾಂಕ</th><th>ಬುಕಿಂಗ್</th><th></th></tr></thead>
          <tbody>{events.map(e => <EventRow key={e.id} e={e} gname={gname(e.group_id) || ''} upd={upd} onDel={async () => {
            const { error } = await sb.from('events').delete().eq('id', e.id);
            setM(error ? { err: errMsg(error) } : { ok: 'ಅಳಿಸಲಾಗಿದೆ.' }); if (!error) reload();
          }} />)}</tbody>
        </table>
      </div>
      <div className="row" style={{ alignItems: 'end' }}>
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

function EventRow({ e, gname, upd, onDel }: { e: TEvent; gname: string; upd: (e: TEvent, p: Partial<TEvent>) => void; onDel: () => void }) {
  const [name, setName] = useState(e.name_kn);
  const [date, setDate] = useState(e.event_date || '');
  const [sure, setSure] = useState(false);
  const dirty = name !== e.name_kn || date !== (e.event_date || '');
  return (
    <tr>
      <td><small>{gname}</small></td>
      <td><input className="in" style={{ minHeight: 38 }} value={name} onChange={x => setName(x.target.value)} aria-label="ಹೆಸರು" /></td>
      <td><input className="in" style={{ minHeight: 38 }} type="date" value={date} onChange={x => setDate(x.target.value)} aria-label="ದಿನಾಂಕ" /></td>
      <td><label className="chk"><input type="checkbox" checked={e.booking_open} onChange={x => upd(e, { booking_open: x.target.checked })} />{e.booking_open ? 'ತೆರೆದಿದೆ' : 'ಮುಚ್ಚಿದೆ'}</label></td>
      <td style={{ whiteSpace: 'nowrap' }}>
        {dirty && <button className="btn sm" onClick={() => upd(e, { name_kn: name.trim(), event_date: date || null })}>ಉಳಿಸಿ</button>}{' '}
        <button className="btn red sm" onClick={() => (sure ? onDel() : (setSure(true), setTimeout(() => setSure(false), 4000)))}>{sure ? 'ಖಚಿತವೇ?' : 'ಅಳಿಸಿ'}</button>
      </td>
    </tr>
  );
}

function SevasCard() {
  const { sevas, groups, reload } = useOffice();
  const [m, setM] = useState({});
  const [g, setG] = useState(groups[0]?.id || 0);
  const [nw, setNw] = useState({ name_kn: '', name_en: '', price: '' });
  const list = sevas.filter(s => s.group_id === g);
  return (
    <section className="card">
      <h2>ಸೇವೆಗಳು ಮತ್ತು ಬೆಲೆ</h2>
      <div className="tabs">{groups.map(x => <button key={x.id} aria-pressed={g === x.id} onClick={() => setG(x.id)}>{x.name_kn}</button>)}</div>
      <p className="note">ಬೆಲೆ 0 ಇದ್ದರೆ ಆ ಸೇವೆ ಭಕ್ತರ ಪುಟದಲ್ಲಿ ಕಾಣುವುದಿಲ್ಲ; ಕೌಂಟರ್‌ನಲ್ಲಿ ಮೊತ್ತ ಬರೆದು ರಸೀದಿ ಕೊಡಬಹುದು. ಬೇಡವಾದ ಸೇವೆಯನ್ನು "ಚಾಲೂ" ತೆಗೆದು ನಿಲ್ಲಿಸಿ — ಹಳೆಯ ರಸೀದಿಗಳು ಹಾಗೆಯೇ ಇರುತ್ತವೆ.</p>
      <div className="scroll">
        <table className="tbl">
          <thead><tr><th>ಕನ್ನಡ ಹೆಸರು</th><th>English</th><th>ಬೆಲೆ ₹</th><th>ಕ್ರಮ</th><th>ಚಾಲೂ</th><th></th></tr></thead>
          <tbody>{list.map(s => <SevaRow key={s.id} s={s} onSave={async p => {
            const { error } = await sb.from('sevas').update(p).eq('id', s.id);
            setM(error ? { err: errMsg(error) } : { ok: 'ಉಳಿಸಲಾಗಿದೆ.' }); if (!error) reload();
          }} />)}</tbody>
        </table>
      </div>
      <div className="row" style={{ alignItems: 'end' }}>
        <label className="f"><span>ಹೊಸ ಸೇವೆ (ಕನ್ನಡ)</span><input value={nw.name_kn} onChange={e => setNw({ ...nw, name_kn: e.target.value })} /></label>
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

function SevaRow({ s, onSave }: { s: Seva; onSave: (p: Partial<Seva>) => void }) {
  const [v, setV] = useState({ name_kn: s.name_kn, name_en: s.name_en, price: String(s.price), sort: String(s.sort) });
  const dirty = v.name_kn !== s.name_kn || v.name_en !== s.name_en || v.price !== String(s.price) || v.sort !== String(s.sort);
  const inp = (k: keyof typeof v, w?: number, num?: boolean) => <input className="in" style={{ minHeight: 38, width: w }} inputMode={num ? 'numeric' : undefined} value={v[k]} onChange={e => setV({ ...v, [k]: num ? e.target.value.replace(/\D/g, '') : e.target.value })} aria-label={k} />;
  return (
    <tr style={{ opacity: s.active ? 1 : 0.55 }}>
      <td>{inp('name_kn')}</td><td>{inp('name_en')}</td><td>{inp('price', 100, true)}</td><td>{inp('sort', 60, true)}</td>
      <td><input type="checkbox" style={{ width: 20, height: 20 }} checked={s.active} onChange={e => onSave({ active: e.target.checked })} aria-label="ಚಾಲೂ" /></td>
      <td>{dirty && <button className="btn sm" onClick={() => onSave({ name_kn: v.name_kn.trim(), name_en: v.name_en.trim(), price: Number(v.price) || 0, sort: Number(v.sort) || 0 })}>ಉಳಿಸಿ</button>}</td>
    </tr>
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
  const load = () => sb.from('profiles').select('*').order('created_at').then(({ data, error }) => (error ? setM({ err: errMsg(error) }) : setList(data as Profile[])));
  useEffect(() => { load(); }, []);
  async function upd(p: Profile, patch: Partial<Profile>) {
    const { error } = await sb.from('profiles').update(patch).eq('id', p.id);
    setM(error ? { err: errMsg(error) } : { ok: 'ಉಳಿಸಲಾಗಿದೆ.' }); load();
  }
  return (
    <section className="card">
      <h2>ಸಿಬ್ಬಂದಿ ಖಾತೆಗಳು</h2>
      <p className="note">ಹೊಸ ಸಿಬ್ಬಂದಿ ಸೇರಿಸಲು: Supabase → Authentication → Users → "Add user" → "Create new user" — ಇಮೇಲ್, ಪಾಸ್‌ವರ್ಡ್ ಹಾಕಿ, "Auto Confirm" ಆರಿಸಿ. ಆಮೇಲೆ ಅವರು ಇಲ್ಲಿ ಕಾಣುತ್ತಾರೆ — "ಚಾಲೂ" ಮಾಡಿದ ಮೇಲೆಯೇ ಅವರು ಕೆಲಸ ಮಾಡಬಹುದು. ಸಿಬ್ಬಂದಿಗೆ ಸೆಟ್ಟಿಂಗ್ಸ್ ಕಾಣುವುದಿಲ್ಲ.</p>
      <div className="scroll">
        <table className="tbl">
          <thead><tr><th>ಹೆಸರು</th><th>ಇಮೇಲ್</th><th>ಪಾತ್ರ</th><th>ಚಾಲೂ</th></tr></thead>
          <tbody>{list.map(p => (
            <tr key={p.id}>
              <td><NameInput p={p} onSave={n => upd(p, { full_name: n })} /></td>
              <td><small>{p.email}</small></td>
              <td><select className="in" style={{ minHeight: 38, width: 'auto' }} value={p.role} disabled={p.id === profile.id} onChange={e => upd(p, { role: e.target.value as Profile['role'] })}><option value="staff">ಸಿಬ್ಬಂದಿ</option><option value="admin">Admin</option></select></td>
              <td><input type="checkbox" style={{ width: 20, height: 20 }} checked={p.active} disabled={p.id === profile.id} onChange={e => upd(p, { active: e.target.checked })} aria-label="ಚಾಲೂ" /></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <Msg m={m} />
    </section>
  );
}

function NameInput({ p, onSave }: { p: Profile; onSave: (n: string) => void }) {
  const [v, setV] = useState(p.full_name);
  return <input className="in" style={{ minHeight: 38 }} value={v} placeholder="ಹೆಸರು" onChange={e => setV(e.target.value)} onBlur={() => v !== p.full_name && onSave(v.trim())} aria-label="ಹೆಸರು" />;
}
