import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { sb, errMsg } from '../lib/supabase';
import { Booking, fmtDate, inr, todayIso } from '../lib/data';
import { dmy, nextMoons } from '../lib/envelope';
import { useOffice } from './Shell';
import SevaSummary, { sevaCsv, sevaTotals } from '../components/SevaSummary';
import { envPlans, isPrinted } from '../components/AnnualEnvelopes';

type Period = 'today' | 'month' | 'event' | 'all';
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Day the money came in (receipt, else booking) — local date. */
const paidDay = (b: Booking) => ymd(new Date(b.receipt_at || b.created_at));
const dayOf = (b: Booking) => b.seva_date || paidDay(b);
const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const daysTo = (iso: string) => Math.round((new Date(iso + 'T00:00:00').getTime() - new Date(todayIso() + 'T00:00:00').getTime()) / 86400000);
const isoUtc = (d: Date) => d.toISOString().slice(0, 10);

export default function Dashboard() {
  const { profile, events, sevas, groups, settings, reload } = useOffice();
  const [opening, setOpening] = useState(false);
  const [rows, setRows] = useState<Booking[]>([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>('month');
  const today = todayIso();
  const upcoming = useMemo(() => events.filter(e => e.event_date && e.event_date >= today).sort((a, b) => a.event_date!.localeCompare(b.event_date!)), [events, today]);
  const [evId, setEvId] = useState<string>(() => String(upcoming[0]?.id || events[0]?.id || ''));

  const load = useCallback(async () => {
    const { data, error } = await sb.from('bookings').select('*').neq('status', 'cancelled').order('created_at', { ascending: false }).limit(10000);
    if (error) setErr(errMsg(error)); else { setRows(data as Booking[]); setErr(''); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) load(); }, 60000); return () => clearInterval(t); }, [load]);

  const month = today.slice(0, 7);
  const inPeriod = rows.filter(b =>
    period === 'all' ? true : period === 'today' ? paidDay(b) === today : period === 'month' ? paidDay(b).startsWith(month) : String(b.event_id) === evId);
  const conf = inPeriod.filter(b => b.status === 'confirmed');
  const qty = conf.reduce((n, b) => n + b.items.reduce((m, i) => m + (i.qty || 1), 0), 0);
  const people = conf.reduce((n, b) => n + 1 + (b.family?.length || 0), 0);
  const amount = conf.reduce((n, b) => n + (b.total || 0), 0);

  // Things waiting for someone (any date)
  const pending = rows.filter(b => b.status === 'pending');
  const confirmed = rows.filter(b => b.status === 'confirmed');
  const post = confirmed.filter(b => b.prasada === 'post' && b.address.trim());
  const postNoAddr = confirmed.filter(b => b.prasada === 'post' && !b.address.trim());
  const pickupToday = confirmed.filter(b => b.prasada === 'none' && !b.prasada_given_at && dayOf(b) === today);
  const envDue = confirmed.reduce((n, b) => n + envPlans(b).filter(x => !isPrinted(b, x.p)).length, 0);

  // Next sankramana + next ಹುಣ್ಣಿಮೆ / ಅಮಾವಾಸ್ಯೆ
  const nextSank = upcoming.find(e => /ಸಂಕ್ರಮಣ/.test(e.name_kn));
  const sankCount = nextSank ? confirmed.filter(b => b.event_id === nextSank.id).length : 0;
  const sankPending = nextSank ? pending.filter(b => b.event_id === nextSank.id).length : 0;
  const now = new Date();
  const moons = (['full', 'new'] as const).map(kind => {
    const d = isoUtc(nextMoons(kind, new Date(now.getTime() - 86400000), 1)[0]);
    // annual poojas that fall on that day: booked earlier and still within their 12
    const n = confirmed.reduce((c, b) => c + envPlans(b).filter(x => x.p.kind === kind && x.dates.some(t => isoUtc(t) === d)).length, 0);
    return { kind, d, n };
  });

  // Last 14 days (by booking date)
  const last = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const perDay = last.map(d => ({ d, amt: rows.filter(b => b.status === 'confirmed' && paidDay(b) === d).reduce((n, b) => n + b.total, 0) }));
  const maxDay = Math.max(1, ...perDay.map(x => x.amt));

  const ev = events.find(e => String(e.id) === evId);
  const pTitle = period === 'today' ? 'ಇಂದು' : period === 'month' ? 'ಈ ತಿಂಗಳು' : period === 'event' ? (ev ? ev.name_kn + (ev.event_date ? ' · ' + fmtDate(ev.event_date) : '') : 'ಉತ್ಸವ') : 'ಎಲ್ಲ ದಿನಗಳು';

  return (
    <main className="wrap page dash">
      <div className="dash-hero">
        <div>
          <small>{fmtDate(today)}</small>
          <h1>ನಮಸ್ಕಾರ{profile.full_name ? ', ' + profile.full_name.split(' ')[0] : ''} 🙏</h1>
          <p>{settings.temple_name} — ಇಂದಿನ ಸಾರಾಂಶ</p>
        </div>
        <button className="btn ghost sm" onClick={() => { setLoading(true); load(); }}>↻ ನವೀಕರಿಸಿ</button>
      </div>
      {err && <p className="err">{err}</p>}
      {settings.use_events && !events.some(e => e.booking_open && (!e.event_date || e.event_date >= today)) && (
        <div className="dash-alert" role="alert">
          <div><b>⚠ ಆನ್‌ಲೈನ್ ಬುಕಿಂಗ್ ಈಗ ಮುಚ್ಚಿದೆ</b>
            <span>ಭಕ್ತರ ಪುಟದಲ್ಲಿ “ಈಗ ಆನ್‌ಲೈನ್ ಬುಕಿಂಗ್ ತೆರೆದಿಲ್ಲ” ಎಂದು ಬರುತ್ತಿದೆ — ಮುಂದಿನ ದಿನಾಂಕದ ಯಾವ ಉತ್ಸವಕ್ಕೂ ಬುಕಿಂಗ್ ತೆರೆದಿಲ್ಲ.</span></div>
          {upcoming[0] && <button className="btn" disabled={opening} onClick={async () => {
            setOpening(true);
            const { error } = await sb.from('events').update({ booking_open: true }).eq('id', upcoming[0].id);
            if (error) setErr(errMsg(error)); else await reload();
            setOpening(false);
          }}>{opening ? '…' : `${upcoming[0].name_kn} ಬುಕಿಂಗ್ ತೆರೆಯಿರಿ`}</button>}
        </div>
      )}

      {/* Next events */}
      <div className="dash-next">
        <article className="nx sank">
          <span className="nx-k">ಮುಂದಿನ ಸಂಕ್ರಮಣ</span>
          {nextSank ? <>
            <b>{nextSank.name_kn}</b>
            <span className="nx-d">{fmtDate(nextSank.event_date)}</span>
            <span className="nx-c">{daysTo(nextSank.event_date!) === 0 ? 'ಇಂದು' : daysTo(nextSank.event_date!) === 1 ? 'ನಾಳೆ' : `${daysTo(nextSank.event_date!)} ದಿನ ಬಾಕಿ`}</span>
            <span className="nx-s">{sankCount} ಸೇವೆ ದೃಢ{sankPending ? ` · ${sankPending} ಪರಿಶೀಲನೆ ಬಾಕಿ` : ''} · {nextSank.booking_open ? 'ಬುಕಿಂಗ್ ತೆರೆದಿದೆ' : 'ಬುಕಿಂಗ್ ಮುಚ್ಚಿದೆ'}</span>
          </> : <span className="nx-s">ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಮುಂದಿನ ಸಂಕ್ರಮಣ ದಿನಾಂಕ ಸೇರಿಸಿ.</span>}
        </article>
        {moons.map(m => (
          <article key={m.kind} className={'nx ' + m.kind}>
            <span className="nx-k">ಮುಂದಿನ {m.kind === 'full' ? 'ಹುಣ್ಣಿಮೆ' : 'ಅಮಾವಾಸ್ಯೆ'}</span>
            <b>{m.kind === 'full' ? '🌕' : '🌑'} {dmy(new Date(m.d + 'T00:00:00Z'))}</b>
            <span className="nx-c">{daysTo(m.d) === 0 ? 'ಇಂದು' : daysTo(m.d) === 1 ? 'ನಾಳೆ' : `${daysTo(m.d)} ದಿನ ಬಾಕಿ`}</span>
            <span className="nx-s">{m.n} ವಾರ್ಷಿಕ {m.kind === 'full' ? 'ಸತ್ಯನಾರಾಯಣ' : 'ನವಗ್ರಹ'} ಪೂಜೆ</span>
          </article>
        ))}
      </div>

      {/* To do */}
      <h2 className="dash-h">ಮಾಡಬೇಕಾದ ಕೆಲಸ</h2>
      <div className="dash-todo">
        <Link to="/office" className={'td' + (pending.length ? ' hot' : '')}><b>{pending.length}</b><span>ಆನ್‌ಲೈನ್ ಪಾವತಿ ಪರಿಶೀಲನೆ ಬಾಕಿ</span></Link>
        <Link to="/office/print" onClick={() => sessionStorage.setItem('print_view', 'labels')} className={'td' + (post.length ? ' hot' : '')}><b>{post.length}</b><span>ಅಂಚೆ ಪ್ರಸಾದ ಕಳುಹಿಸಬೇಕು{postNoAddr.length ? ` (+${postNoAddr.length} ವಿಳಾಸ ಇಲ್ಲ)` : ''}</span></Link>
        <Link to="/office/print" onClick={() => sessionStorage.setItem('print_view', 'labels')} className={'td' + (envDue ? ' hot' : '')}><b>{envDue}</b><span>ವಾರ್ಷಿಕ ಪೂಜೆ ಲಕೋಟೆ ಪ್ರಿಂಟ್ ಬಾಕಿ (×12)</span></Link>
        <Link to="/office/print" onClick={() => sessionStorage.setItem('print_view', 'prasada')} className={'td' + (pickupToday.length ? ' hot' : '')}><b>{pickupToday.length}</b><span>ಇಂದು ದೇವಸ್ಥಾನದಲ್ಲಿ ಪ್ರಸಾದ ಕೊಡಲು ಬಾಕಿ</span></Link>
      </div>

      {/* Period figures */}
      <div className="dash-ph">
        <h2 className="dash-h" style={{ margin: 0 }}>ಸೇವೆಗಳು</h2>
        <div className="tabs" role="group" aria-label="ಅವಧಿ">
          {([['today', 'ಇಂದು'], ['month', 'ಈ ತಿಂಗಳು'], ['event', 'ಉತ್ಸವ'], ['all', 'ಎಲ್ಲ']] as [Period, string][]).map(([k, l]) =>
            <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k)}>{l}</button>)}
        </div>
        {period !== 'event' && period !== 'all' && <small className="mut">ರಸೀದಿ ಆದ ದಿನಾಂಕದ ಪ್ರಕಾರ</small>}
        {period === 'event' && <select className="in" style={{ width: 'auto' }} value={evId} onChange={e => setEvId(e.target.value)} aria-label="ಉತ್ಸವ">
          {events.map(e => <option key={e.id} value={e.id}>{e.name_kn}{e.event_date ? ' · ' + fmtDate(e.event_date, false) : ''}</option>)}
        </select>}
      </div>
      <div className="dash-kpi">
        <div className="k"><span>ಒಟ್ಟು ಸೇವೆಗಳು</span><b>{loading ? '…' : qty}</b></div>
        <div className="k"><span>ಕುಟುಂಬ / ರಸೀದಿ</span><b>{loading ? '…' : conf.length}</b></div>
        <div className="k"><span>ಸಂಕಲ್ಪದ ಹೆಸರುಗಳು</span><b>{loading ? '…' : people}</b></div>
        <div className="k money"><span>ಒಟ್ಟು ಮೊತ್ತ <small>(ಕಾಣಿಕೆ ಸೇರಿ)</small></span><b>{loading ? '…' : inr(amount)}</b></div>
      </div>

      <div className="dash-grid">
        <section className="card">
          <div className="dash-ph" style={{ marginBottom: 8 }}>
            <h3 style={{ marginRight: 'auto' }}>ಸೇವಾವಾರು — {pTitle}</h3>
            <button className="btn ghost sm" onClick={() => sevaCsv(sevaTotals(inPeriod, sevas, groups), 'Sevavaru.csv')}>⬇ Excel</button>
          </div>
          <SevaSummary rows={inPeriod} sevas={sevas} groups={groups} />
        </section>
        <div className="dash-side">
          <section className="card">
            <h3>ಕಳೆದ 14 ದಿನದ ಸಂಗ್ರಹ</h3>
            <div className="spark" role="img" aria-label="ಕಳೆದ 14 ದಿನದ ಮೊತ್ತ">
              {perDay.map(x => (
                <div key={x.d} className={'sp' + (x.d === today ? ' now' : '')} title={`${fmtDate(x.d, false)} · ${inr(x.amt)}`}>
                  <i style={{ height: Math.max(3, (x.amt / maxDay) * 100) + '%' }} /><small>{x.d.slice(8)}</small>
                </div>
              ))}
            </div>
            <p className="mut" style={{ margin: '6px 0 0', fontSize: 13 }}>ಇಂದು {inr(perDay[13].amt)} · 14 ದಿನ {inr(perDay.reduce((n, x) => n + x.amt, 0))}</p>
          </section>
          <section className="card">
            <h3>ಮುಂದಿನ ಉತ್ಸವಗಳು</h3>
            <ul className="up-list">
              {upcoming.slice(0, 5).map(e => (
                <li key={e.id}><span><b>{e.name_kn}</b><small>{fmtDate(e.event_date)}</small></span>
                  <span className="up-n">{confirmed.filter(b => b.event_id === e.id).length}<small>ಸೇವೆ</small></span></li>
              ))}
              {!upcoming.length && <li className="mut">ಮುಂದಿನ ದಿನಾಂಕದ ಉತ್ಸವ ಇಲ್ಲ.</li>}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}
