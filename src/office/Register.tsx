import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { sb, errMsg } from '../lib/supabase';
import { Booking, PAY, STATUS, fmtDate, fmtDateTime, inr, itemsText, nakKn, rashiKn, rno, todayIso } from '../lib/data';
import { useOffice } from './Shell';
import { Devotee, DevoteeFields } from '../components/Fields';

export function useEventChoice() {
  const { events } = useOffice();
  const def = useMemo(() => {
    const t = todayIso();
    const up = events.filter(e => e.event_date && e.event_date >= t);
    return String(up[0]?.id ?? events[events.length - 1]?.id ?? 'all');
  }, [events]);
  const [ev, setEv] = useState<string>(() => sessionStorage.getItem('office_ev') || def);
  useEffect(() => { try { sessionStorage.setItem('office_ev', ev); } catch { /* ignore */ } }, [ev]);
  return [ev, setEv] as const;
}

export function EventSelect({ value, onChange, all = true }: { value: string; onChange: (v: string) => void; all?: boolean }) {
  const { events, groups } = useOffice();
  return (
    <select className="in" value={value} onChange={e => onChange(e.target.value)} aria-label="ಉತ್ಸವ">
      {all && <option value="all">ಎಲ್ಲ ಉತ್ಸವಗಳು</option>}
      {groups.map(g => (
        <optgroup key={g.id} label={g.name_kn}>
          {events.filter(e => e.group_id === g.id).map(e => <option key={e.id} value={e.id}>{e.name_kn}{e.event_date ? ' · ' + fmtDate(e.event_date, false) : ''}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

export function useDayChoice() {
  const [day, setDay] = useState<string>(() => sessionStorage.getItem('office_day') ?? todayIso());
  useEffect(() => { try { sessionStorage.setItem('office_day', day); } catch { /* ignore */ } }, [day]);
  return [day, setDay] as const;
}

/** Event dropdown when events are on in Settings, otherwise a date box ('' = all dates). */
export function Filter({ ev, setEv, day, setDay }: { ev: string; setEv: (v: string) => void; day: string; setDay: (v: string) => void }) {
  const { settings } = useOffice();
  if (settings.use_events) return <EventSelect value={ev} onChange={setEv} />;
  return (
    <div className="btns" style={{ flex: 1, minWidth: 200 }}>
      <input className="in" type="date" value={day} onChange={e => setDay(e.target.value)} aria-label="ಸೇವೆಯ ದಿನಾಂಕ" style={{ maxWidth: 200 }} />
      <button className={'btn sm ' + (day === todayIso() ? '' : 'ghost')} onClick={() => setDay(todayIso())}>ಇಂದು</button>
      <button className={'btn sm ' + (day === '' ? '' : 'ghost')} onClick={() => setDay('')}>ಎಲ್ಲ ದಿನಗಳು</button>
    </div>
  );
}

export async function fetchBookings(ev: string, day = ''): Promise<Booking[]> {
  let q = sb.from('bookings').select('*').order('created_at', { ascending: false }).limit(2000);
  if (ev !== 'all') q = q.eq('event_id', Number(ev));
  if (day) q = q.eq('seva_date', day);
  const { data, error } = await q;
  if (error) throw error;
  return data as Booking[];
}

type Tab = 'pending' | 'confirmed' | 'cancelled' | 'all';

export default function Register() {
  const { events, settings, can, isAdmin } = useOffice();
  const useEv = settings.use_events;
  const nav = useNavigate();
  const [ev, setEv] = useEventChoice();
  const [day, setDay] = useDayChoice();
  const [rows, setRows] = useState<Booking[]>([]);
  const [tab, setTab] = useState<Tab>('pending');
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState<Booking[] | null>(null);
  const toggleSel = (id: string) => setSel(x => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const load = useCallback(async () => {
    try { setRows(await fetchBookings(useEv ? ev : 'all', useEv ? '' : day)); setErr(''); } catch (x) { setErr(errMsg(x)); }
    setLoading(false);
  }, [ev, day, useEv]);
  useEffect(() => { setLoading(true); load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 60000);
    return () => clearInterval(t);
  }, [load]);

  const evName = (id: number | null) => events.find(e => e.id === id)?.name_kn || '';
  const counts = { pending: 0, confirmed: 0, cancelled: 0, all: rows.length } as Record<Tab, number>;
  rows.forEach(r => counts[r.status]++);
  const ok = rows.filter(r => r.status === 'confirmed');
  const sum = (f: (b: Booking) => boolean) => ok.filter(f).reduce((a, b) => a + b.total, 0);
  const shown = rows.filter(r => (tab === 'all' || r.status === tab) && (!q.trim() || [r.name, r.phone, r.booking_no, rno(r.receipt_no), r.utr, r.address].join(' ').toLowerCase().includes(q.trim().toLowerCase())));
  if (tab === 'confirmed') shown.sort((a, b) => (b.receipt_no || 0) - (a.receipt_no || 0));

  async function togglePrasada(b: Booking) {
    const next = b.prasada === 'sent' ? 'post' : 'sent';
    const { error } = await sb.from('bookings').update({ prasada: next }).eq('id', b.id);
    if (error) setErr(errMsg(error)); else setRows(rs => rs.map(r => (r.id === b.id ? { ...r, prasada: next } : r)));
  }

  return (
    <main className="wrap page">
      <div className="tools">
        <h1 style={{ marginRight: 'auto' }}>ಸೇವಾ ರಿಜಿಸ್ಟರ್</h1>
        <Link className="btn gold" to="/office/new">+ ಕೌಂಟರ್ ಸೇವೆ</Link>
      </div>
      <div className="tools">
        <Filter ev={ev} setEv={setEv} day={day} setDay={setDay} />
        <input className="in" type="search" placeholder="ಹೆಸರು / ಮೊಬೈಲ್ / ರಸೀದಿ / ಬುಕಿಂಗ್ ಸಂ. / UTR" value={q} onChange={e => setQ(e.target.value)} aria-label="ಹುಡುಕಿ" />
        <button className="btn ghost sm" onClick={() => { setLoading(true); load(); }}>↻ Refresh</button>
      </div>
      <div className="figs">
        <div className="fig hl"><b>{counts.pending}</b><span>ಪರಿಶೀಲನೆ ಬಾಕಿ</span></div>
        <div className="fig"><b>{ok.length}</b><span>ರಸೀದಿಗಳು</span></div>
        <div className="fig"><b>{inr(sum(() => true))}</b><span>ಒಟ್ಟು ಕಾಣಿಕೆ</span></div>
        <div className="fig"><b>{inr(sum(b => b.pay_mode === 'cash'))}</b><span>ನಗದು</span></div>
        <div className="fig"><b>{inr(sum(b => b.pay_mode !== 'cash'))}</b><span>UPI / ಬ್ಯಾಂಕ್</span></div>
      </div>
      <div className="tabs" role="group" aria-label="ಸ್ಥಿತಿ">
        {(['pending', 'confirmed', 'cancelled', 'all'] as Tab[]).map(t => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t === 'all' ? 'ಎಲ್ಲ' : STATUS[t]}<i>{counts[t]}</i></button>
        ))}
      </div>
      {err && <p className="err">{err}</p>}
      {loading ? <div className="empty">ಲೋಡ್ ಆಗುತ್ತಿದೆ…</div> : !shown.length ? (
        <div className="empty">{tab === 'pending' ? 'ಪರಿಶೀಲನೆಗೆ ಬಾಕಿ ಇರುವ ಬುಕಿಂಗ್ ಇಲ್ಲ.' : 'ಇಲ್ಲಿ ಏನೂ ಇಲ್ಲ.'}</div>
      ) : (
        <div className="list">
          {shown.map(b => (
            <article key={b.id} className={'bk ' + b.status + (sel.has(b.id) ? ' picked' : '')}>
              <div>
                <div>
                  {isAdmin && <label className="bk-sel" title="ಆರಿಸಿ"><input type="checkbox" checked={sel.has(b.id)} onChange={() => toggleSel(b.id)} aria-label={`${b.name} ಆರಿಸಿ`} /></label>}
                  <span className={'pill ' + b.status}>{b.receipt_no ? 'ರಸೀದಿ ' + rno(b.receipt_no) : STATUS[b.status]}</span>
                  {b.status === 'cancelled' && b.receipt_no && <span className="pill cancelled">ರದ್ದು</span>}
                  <span className="pill">{b.source === 'online' ? 'ಆನ್‌ಲೈನ್' : 'ಕೌಂಟರ್'}</span>
                  {b.prasada === 'post' && b.status === 'confirmed' && <span className="pill pending">ಪ್ರಸಾದ ಕಳುಹಿಸಬೇಕು</span>}
                  {b.prasada === 'sent' && <span className="pill confirmed">ಪ್ರಸಾದ ಕಳುಹಿಸಲಾಗಿದೆ</span>}
                </div>
                <div className="nm">{b.name}</div>
                <div className="meta">{[nakKn(b.nakshatra), rashiKn(b.rashi), b.gotra && b.gotra + ' ಗೋತ್ರ', b.phone].filter(Boolean).join(' · ')}</div>
                {b.family.length > 0 && <div className="meta">ಕುಟುಂಬ: {b.family.map(m => m.name).join(', ')}</div>}
                <div className="meta"><b style={{ color: 'var(--ink)' }}>{itemsText(b.items)}</b>{b.extra ? ` + ಕಾಣಿಕೆ ${inr(b.extra)}` : ''}</div>
                <div className="meta">{(!useEv || ev === 'all') && b.event_id ? evName(b.event_id) + ' · ' : ''}{b.seva_date ? fmtDate(b.seva_date, false) + ' · ' : ''}{b.booking_no} · {fmtDateTime(b.created_at)}</div>
                {b.note && <div className="meta">ಟಿಪ್ಪಣಿ: {b.note}</div>}
                {b.cancel_note && <div className="meta" style={{ color: 'var(--red)' }}>ರದ್ದು ಕಾರಣ: {b.cancel_note}</div>}
              </div>
              <div className="amt">{inr(b.total)}<div className="meta" style={{ fontWeight: 400 }}>{PAY[b.pay_mode]}{b.utr ? ' · ' + b.utr : ''}</div></div>
              <div className="acts">
                {b.status === 'pending' && can('confirm') && <button className="btn green sm" onClick={() => setConfirming(b)}>✓ ಪಾವತಿ ಬಂದಿದೆ — ರಸೀದಿ ನೀಡಿ</button>}
                {b.status !== 'pending' && <Link className="btn sm" to={`/office/receipt/${b.id}`}>ರಸೀದಿ</Link>}
                {b.status === 'confirmed' && b.prasada !== 'none' && (can('edit') || can('prints')) && <button className="btn ghost sm" onClick={() => togglePrasada(b)}>{b.prasada === 'sent' ? 'ಪ್ರಸಾದ: ಕಳುಹಿಸಿಲ್ಲ ಎಂದು ಬದಲಿಸಿ' : '✓ ಪ್ರಸಾದ ಕಳುಹಿಸಲಾಗಿದೆ'}</button>}
                {b.status !== 'cancelled' && can('edit') && <button className="btn ghost sm" onClick={() => setEditing(b)}>ವಿವರ ತಿದ್ದಿ</button>}
                {b.status !== 'cancelled' && can('cancel') && <button className="btn red sm" onClick={() => setCancelling(b)}>ರದ್ದು</button>}
                {isAdmin && <button className="btn ghost sm del" onClick={() => setDeleting([b])} aria-label={`${b.name} ಅಳಿಸಿ`}>🗑 ಅಳಿಸಿ</button>}
              </div>
            </article>
          ))}
        </div>
      )}

      {isAdmin && sel.size > 0 && (
        <div className="selbar" role="region" aria-label="ಆರಿಸಿದ ಬುಕಿಂಗ್">
          <b>{sel.size} ಆರಿಸಲಾಗಿದೆ</b>
          <button className="btn ghost sm" onClick={() => setSel(new Set(shown.map(b => b.id)))}>ಈ ಪಟ್ಟಿಯ ಎಲ್ಲವನ್ನೂ ಆರಿಸಿ ({shown.length})</button>
          <button className="btn ghost sm" onClick={() => setSel(new Set())}>ತೆರವು</button>
          <button className="btn red sm" onClick={() => setDeleting(rows.filter(b => sel.has(b.id)))}>🗑 ಆರಿಸಿದವನ್ನು ಅಳಿಸಿ</button>
        </div>
      )}
      {deleting && <DeleteDlg list={deleting} onClose={() => setDeleting(null)} onDone={() => { setDeleting(null); setSel(new Set()); load(); }} />}
      {confirming && <ConfirmDlg b={confirming} onClose={() => setConfirming(null)} onDone={id => { setConfirming(null); nav(`/office/receipt/${id}`); }} />}
      {cancelling && <CancelDlg b={cancelling} onClose={() => setCancelling(null)} onDone={() => { setCancelling(null); load(); }} />}
      {editing && <EditDlg b={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); load(); }} />}
    </main>
  );
}

function ConfirmDlg({ b, onClose, onDone }: { b: Booking; onClose: () => void; onDone: (id: string) => void }) {
  const [mode, setMode] = useState(b.pay_mode);
  const [utr, setUtr] = useState(b.utr);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-label="ರಸೀದಿ ನೀಡಿ" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dlg">
        <h2>ಪಾವತಿ ಪರಿಶೀಲಿಸಿ — ರಸೀದಿ ನೀಡಿ</h2>
        <p style={{ margin: 0 }}><b>{b.name}</b> · {itemsText(b.items)}<br /><span className="tot" style={{ fontSize: 24 }}>{inr(b.total)}</span></p>
        <p className="note">ಬ್ಯಾಂಕ್ / UPI ಆಪ್‌ನಲ್ಲಿ ಈ ಮೊತ್ತ ಬಂದಿದೆಯೇ ಎಂದು ನೋಡಿ{b.utr ? ` (ಭಕ್ತರು ನೀಡಿದ UTR: ${b.utr})` : ''}. ರಸೀದಿ ಸಂಖ್ಯೆ ನೀಡಿದ ಮೇಲೆ ಬದಲಿಸಲು ಆಗುವುದಿಲ್ಲ.</p>
        <div className="seg">{(['upi', 'bank', 'cash'] as const).map(m => <label key={m}><input type="radio" name="pm" checked={mode === m} onChange={() => setMode(m)} />{PAY[m]}</label>)}</div>
        {mode !== 'cash' && <label className="f"><span>UTR / ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ</span><input value={utr} onChange={e => setUtr(e.target.value)} /></label>}
        {err && <p className="err">{err}</p>}
        <div className="btns">
          <button className="btn green" disabled={busy} onClick={async () => {
            setBusy(true); setErr('');
            const { error } = await sb.rpc('confirm_booking', { p_id: b.id, p_pay_mode: mode, p_utr: mode === 'cash' ? '' : utr.trim() });
            setBusy(false);
            if (error) setErr(errMsg(error)); else onDone(b.id);
          }}>{busy ? '…' : '✓ ರಸೀದಿ ನೀಡಿ'}</button>
          <button className="btn ghost" onClick={onClose}>ಹಿಂದೆ</button>
        </div>
      </div>
    </div>
  );
}

function CancelDlg({ b, onClose, onDone }: { b: Booking; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-label="ರದ್ದು" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dlg">
        <h2>ಬುಕಿಂಗ್ ರದ್ದು ಮಾಡಬೇಕೆ?</h2>
        <p style={{ margin: 0 }}><b>{b.name}</b> · {inr(b.total)}{b.receipt_no ? ` · ರಸೀದಿ ${rno(b.receipt_no)}` : ''}</p>
        <p className="note">ಇದು ಅಳಿಸಿಹೋಗುವುದಿಲ್ಲ — "ರದ್ದು" ಎಂದು ಗುರುತಾಗಿ ಉಳಿಯುತ್ತದೆ, ಲೆಕ್ಕದಿಂದ ಹೊರಗೆ ಹೋಗುತ್ತದೆ.</p>
        <label className="f"><span>ಕಾರಣ</span><input value={note} onChange={e => setNote(e.target.value)} placeholder="ಉದಾ: ಪಾವತಿ ಬಂದಿಲ್ಲ / ಎರಡು ಬಾರಿ ಬುಕ್" /></label>
        {err && <p className="err">{err}</p>}
        <div className="btns">
          <button className="btn red" onClick={async () => {
            const { error } = await sb.rpc('cancel_booking', { p_id: b.id, p_note: note.trim() });
            if (error) setErr(errMsg(error)); else onDone();
          }}>ರದ್ದು ಮಾಡಿ</button>
          <button className="btn ghost" onClick={onClose}>ಬೇಡ</button>
        </div>
      </div>
    </div>
  );
}

function EditDlg({ b, onClose, onDone }: { b: Booking; onClose: () => void; onDone: () => void }) {
  const [d, setD] = useState<Devotee>({ name: b.name, phone: b.phone, gotra: b.gotra, nakshatra: b.nakshatra, rashi: b.rashi, family: b.family, address: b.address, pincode: b.pincode });
  const [prasada, setPrasada] = useState(b.prasada);
  const [note, setNote] = useState(b.note);
  const [err, setErr] = useState('');
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-label="ವಿವರ ತಿದ್ದಿ" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dlg" style={{ maxWidth: 680 }}>
        <h2>ವಿವರ ತಿದ್ದಿ — {b.receipt_no ? 'ರಸೀದಿ ' + rno(b.receipt_no) : b.booking_no}</h2>
        <p className="note">ಸೇವೆ ಮತ್ತು ಮೊತ್ತ ಬದಲಿಸಲು ಆಗುವುದಿಲ್ಲ. ತಪ್ಪಿದ್ದರೆ ಇದನ್ನು ರದ್ದು ಮಾಡಿ ಹೊಸದಾಗಿ ನಮೂದಿಸಿ.</p>
        <DevoteeFields d={d} set={setD} office />
        <div className="row">
          <label className="f"><span>ಪ್ರಸಾದ</span>
            <select value={prasada} onChange={e => setPrasada(e.target.value as Booking['prasada'])}>
              <option value="post">ಅಂಚೆಯಲ್ಲಿ ಕಳುಹಿಸಬೇಕು</option><option value="sent">ಕಳುಹಿಸಲಾಗಿದೆ</option><option value="none">ಬೇಡ / ದೇವಸ್ಥಾನದಲ್ಲೇ</option>
            </select></label>
          <label className="f"><span>ಟಿಪ್ಪಣಿ</span><input value={note} onChange={e => setNote(e.target.value)} /></label>
        </div>
        {err && <p className="err">{err}</p>}
        <div className="btns">
          <button className="btn" onClick={async () => {
            if (!d.name.trim()) { setErr('ಹೆಸರು ಬೇಕು'); return; }
            const { error } = await sb.from('bookings').update({
              name: d.name.trim(), phone: d.phone, gotra: d.gotra.trim(), nakshatra: d.nakshatra, rashi: d.rashi,
              family: d.family.filter(m => m.name.trim()), address: d.address.trim(), pincode: d.pincode, prasada, note: note.trim(),
            }).eq('id', b.id);
            if (error) setErr(errMsg(error)); else onDone();
          }}>ಉಳಿಸಿ</button>
          <button className="btn ghost" onClick={onClose}>ಹಿಂದೆ</button>
        </div>
      </div>
    </div>
  );
}

function DeleteDlg({ list, onClose, onDone }: { list: Booking[]; onClose: () => void; onDone: () => void }) {
  const [sure, setSure] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const receipts = list.filter(b => b.receipt_no).map(b => b.receipt_no as number).sort((a, b) => a - b);
  const total = list.reduce((a, b) => a + (b.status === 'cancelled' ? 0 : b.total), 0);
  if (done !== null) {
    return (
      <div className="ov" role="dialog" aria-modal="true" aria-label="ಅಳಿಸಲಾಗಿದೆ">
        <div className="dlg">
          <h2>✓ {done} ಬುಕಿಂಗ್ ಅಳಿಸಲಾಗಿದೆ</h2>
          {receipts.length > 0 && <p className="note">ರಸೀದಿ ಸಂಖ್ಯೆ {receipts.map(rno).join(', ')} ಬಿಡುವಾಗಿದೆ. ಮುಂದಿನ ರಸೀದಿ ಅದೇ ಸಂಖ್ಯೆಯಿಂದ ಶುರುವಾಗಬೇಕಾದರೆ <b>ಸೆಟ್ಟಿಂಗ್ಸ್ → ರಸೀದಿ ಸಂಖ್ಯೆ</b> ಯಲ್ಲಿ ಬದಲಿಸಿ.</p>}
          <div className="btns">
            {receipts.length > 0 && <Link className="btn" to="/office/settings">ಸೆಟ್ಟಿಂಗ್ಸ್‌ಗೆ ಹೋಗಿ</Link>}
            <button className="btn ghost" onClick={onDone}>ಸರಿ</button>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-label="ಅಳಿಸಿ" onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="dlg">
        <h2>{list.length === 1 ? 'ಈ ಬುಕಿಂಗ್ ಅಳಿಸಬೇಕೆ?' : `${list.length} ಬುಕಿಂಗ್ ಅಳಿಸಬೇಕೆ?`}</h2>
        <ul className="del-list">
          {list.slice(0, 8).map(b => <li key={b.id}><span><b>{b.name}</b> · {b.receipt_no ? 'ರಸೀದಿ ' + rno(b.receipt_no) : b.booking_no}</span><span>{inr(b.total)}</span></li>)}
          {list.length > 8 && <li className="mut">ಇನ್ನೂ {list.length - 8}…</li>}
        </ul>
        <p className="note" style={{ color: 'var(--red)' }}>ಇವು ರಿಜಿಸ್ಟರ್, ಲೆಕ್ಕ ಮತ್ತು ಸಂಕಲ್ಪ ಪಟ್ಟಿಯಿಂದ ಪೂರ್ತಿ ತೆಗೆದುಹೋಗುತ್ತವೆ{total ? ` (ಒಟ್ಟು ${inr(total)})` : ''}. ಪರೀಕ್ಷೆ ಅಥವಾ ತಪ್ಪಾಗಿ ಮಾಡಿದ ಬುಕಿಂಗ್‌ಗೆ ಮಾತ್ರ ಬಳಸಿ — ನಿಜವಾದ ಬುಕಿಂಗ್ ಬೇಡವಾದರೆ "ರದ್ದು" ಮಾಡಿ.</p>
        <label className="chk"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} />ಹೌದು, ಇವು ಪರೀಕ್ಷೆ/ತಪ್ಪು ಬುಕಿಂಗ್ — ಅಳಿಸಿ</label>
        {err && <p className="err">{err}</p>}
        <div className="btns">
          <button className="btn red" disabled={!sure || busy} onClick={async () => {
            setBusy(true); setErr('');
            const { data, error } = await sb.rpc('delete_bookings', { p_ids: list.map(b => b.id) });
            setBusy(false);
            if (error) setErr(errMsg(error)); else setDone(Number(data) || 0);
          }}>{busy ? 'ಅಳಿಸಲಾಗುತ್ತಿದೆ…' : '🗑 ಅಳಿಸಿ'}</button>
          <button className="btn ghost" disabled={busy} onClick={onClose}>ಬೇಡ</button>
        </div>
      </div>
    </div>
  );
}
