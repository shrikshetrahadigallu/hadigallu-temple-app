import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { sb, errMsg } from '../lib/supabase';
import { Group, Member, NAK, RASHI, Seva, Settings, TEvent, fmtDate, inr, ls, nakKn, rashiKn, todayIso } from '../lib/data';
import { Devotee, GroupedSevaPicker, Pick, Qty, UpiQr, emptyDevotee } from '../components/Fields';

type Done = { booking_no: string; total: number; ev: TEvent | null; date: string | null; d: Devotee; items: { name: string; price: number; qty: number }[]; utr: string; extra: number; post: boolean };
type Step = 0 | 1 | 2;

const STEPS = ['ಸೇವೆ', 'ನಿಮ್ಮ ವಿವರ', 'ಪಾವತಿ'];
const WD = ['ಭಾನು', 'ಸೋಮ', 'ಮಂಗಳ', 'ಬುಧ', 'ಗುರು', 'ಶುಕ್ರ', 'ಶನಿ'];
const MON = ['ಜನ', 'ಫೆಬ್ರ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿ', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗ', 'ಸೆಪ್ಟೆಂ', 'ಅಕ್ಟೋ', 'ನವೆಂ', 'ಡಿಸೆಂ'];
const KANIKE = [101, 251, 501, 1001];

const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
function nextDays(n: number) {
  const out: { iso: string; d: Date }[] = [];
  const base = new Date(todayIso() + 'T00:00:00');
  for (let i = 0; i < n; i++) { const d = new Date(base); d.setDate(base.getDate() + i); out.push({ iso: iso(d), d }); }
  return out;
}
const ss = {
  get<T>(k: string, f: T): T { try { const v = sessionStorage.getItem(k); return v ? (JSON.parse(v) as T) : f; } catch { return f; } },
  set(k: string, v: unknown) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
  del(k: string) { try { sessionStorage.removeItem(k); } catch { /* ignore */ } },
};

export default function Booking() {
  const [st, setSt] = useState<Settings | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [sevas, setSevas] = useState<Seva[]>([]);
  const [events, setEvents] = useState<TEvent[]>([]);
  const [loadErr, setLoadErr] = useState('');
  const [loading, setLoading] = useState(true);

  const [step, setStep] = useState<Step>(0);
  const [evId, setEvId] = useState<number | null>(null);
  const [date, setDate] = useState<string>(() => ss.get('bk_date', ''));
  const [qty, setQty] = useState<Qty>(() => ss.get('bk_qty', {}));
  const [extra, setExtra] = useState<string>(() => ss.get('bk_extra', ''));
  const [d, setD] = useState<Devotee>(() => ls.get('bk_devotee', emptyDevotee()));
  const [post, setPost] = useState<boolean>(() => ls.get('bk_post', true));
  const [utr, setUtr] = useState('');
  const [err, setErr] = useState('');
  const [bad, setBad] = useState<Record<string, string>>({});
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      try {
        const today = todayIso();
        const [a, b, c, e] = await Promise.all([
          sb.from('settings').select('*').single(),
          sb.from('seva_groups').select('*').order('sort'),
          sb.from('sevas').select('*').eq('active', true).gt('price', 0).order('sort'),
          sb.from('events').select('*').eq('booking_open', true).or(`event_date.is.null,event_date.gte.${today}`).order('event_date', { ascending: true, nullsFirst: false }),
        ]);
        for (const r of [a, b, c, e]) if (r.error) throw r.error;
        setSt(a.data as Settings); setGroups(b.data as Group[]); setSevas(c.data as Seva[]);
        const evs = (e.data as TEvent[]).slice(0, 6);
        setEvents(evs);
        if (evs.length) setEvId(evs[0].id);
      } catch (x) { setLoadErr(errMsg(x)); }
      setLoading(false);
    })();
  }, []);

  useEffect(() => { ls.set('bk_devotee', d); }, [d]);
  useEffect(() => { ls.set('bk_post', post); }, [post]);
  useEffect(() => { ss.set('bk_qty', qty); ss.set('bk_date', date); ss.set('bk_extra', extra); }, [qty, date, extra]);

  // Browser/phone back button moves between steps instead of leaving the page.
  useEffect(() => {
    history.replaceState({ ...(history.state || {}), bk: 0 }, '');
    const on = (e: PopStateEvent) => { const s = (e.state?.bk ?? 0) as Step; setStep(s); setErr(''); setBad({}); };
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  const go = useCallback((n: Step) => {
    setErr(''); setBad({});
    if (n > step) { history.pushState({ ...(history.state || {}), bk: n }, ''); setStep(n); }
    else if (n < step) history.go(n - step);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [step]);

  const useEv = !!st?.use_events;
  const ev = useEv ? events.find(x => x.id === evId) || null : null;
  const evSevas = useMemo(() => (useEv ? (ev ? sevas.filter(s => s.group_id === ev.group_id) : []) : sevas), [useEv, ev, sevas]);
  const needDate = !useEv || (!!ev && !ev.event_date);
  const chosen = evSevas.filter(s => qty[s.id]);
  const count = chosen.reduce((a, s) => a + qty[s.id], 0);
  const sevaTotal = chosen.reduce((a, s) => a + s.price * qty[s.id], 0);
  const ex = Number(extra) || 0;
  const total = sevaTotal + ex;
  const sevaDate = ev?.event_date || date;
  const groupName = (id: number) => groups.find(g => g.id === id)?.name_kn || '';

  function fail(msg: string, fields: Record<string, string> = {}) {
    setErr(msg); setBad(fields); setShake(x => x + 1);
    const first = Object.keys(fields)[0];
    if (first) setTimeout(() => document.getElementById('bk-' + first)?.focus(), 50);
  }
  function check0() {
    if (useEv && !ev) return fail('ಉತ್ಸವ ಆಯ್ಕೆ ಮಾಡಿ'), false;
    if (needDate && !date) return fail('ಸೇವೆಯ ದಿನಾಂಕ ಆಯ್ಕೆ ಮಾಡಿ'), false;
    if (!chosen.length) return fail('ಕನಿಷ್ಠ ಒಂದು ಸೇವೆ ಆಯ್ಕೆ ಮಾಡಿ'), false;
    return true;
  }
  function check1() {
    const b: Record<string, string> = {};
    if (!d.name.trim()) b.name = 'ಹೆಸರು ಬರೆಯಿರಿ';
    if (!/^[6-9]\d{9}$/.test(d.phone)) b.phone = d.phone ? '10 ಅಂಕಿಯ ಸರಿಯಾದ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಬೇಕು' : 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಬೇಕು';
    if (!d.address.trim()) b.address = post ? 'ಪ್ರಸಾದ ಕಳುಹಿಸಲು ವಿಳಾಸ ಬೇಕು' : 'ನಿಮ್ಮ ಊರು ಬರೆಯಿರಿ';
    if (d.pincode && !/^\d{6}$/.test(d.pincode)) b.pincode = '6 ಅಂಕಿಯ ಪಿನ್ ಕೋಡ್';
    if (Object.keys(b).length) return fail('ಕೆಂಪು ಗುರುತಿನ ವಿವರ ಸರಿಪಡಿಸಿ', b), false;
    return true;
  }
  function next() {
    if (step === 0 && check0()) go(1);
    else if (step === 1 && check1()) go(2);
    else if (step === 2) submit();
  }

  async function submit() {
    if (!check0()) { go(0); return; }
    if (!check1()) { go(1); return; }
    setBusy(true); setErr('');
    try {
      const fam = d.family.filter(m => m.name.trim());
      const payload = {
        event_id: ev ? ev.id : null, seva_date: needDate ? date : null,
        items: chosen.map(s => ({ seva_id: s.id, qty: qty[s.id] })), extra: ex,
        name: d.name.trim(), phone: d.phone, gotra: d.gotra.trim(), nakshatra: d.nakshatra, rashi: d.rashi,
        family: fam, address: d.address.trim(), pincode: d.pincode, utr: utr.trim(), no_post: !post,
      };
      const { data, error } = await sb.rpc('create_public_booking', { p: payload });
      if (error) throw error;
      const row = (data as { booking_no: string; total: number }[])[0];
      setDone({ booking_no: row.booking_no, total: row.total, ev, date: sevaDate, d: { ...d, family: fam }, items: chosen.map(s => ({ name: s.name_kn, price: s.price, qty: qty[s.id] })), utr: utr.trim(), extra: ex, post });
      setQty({}); setExtra(''); setUtr(''); setDate('');
      ss.del('bk_qty'); ss.del('bk_extra'); ss.del('bk_date');
      window.scrollTo({ top: 0 });
    } catch (x) { fail(errMsg(x)); }
    setBusy(false);
  }

  const head = (
    <header className="wz-band">
      <div className="om" aria-hidden="true">ॐ</div>
      <div>
        <h1>{st?.temple_name || 'ಶ್ರೀ ಅಭಯಲಕ್ಷ್ಮೀನೃಸಿಂಹ ದೇವಸ್ಥಾನ, ಹಾದಿಗಲ್ಲು'}</h1>
        <p>ಆನ್‌ಲೈನ್ ಸೇವಾ ಬುಕಿಂಗ್</p>
      </div>
    </header>
  );

  if (loading) return <div className="wz">{head}<div className="wz-body"><div className="wz-skel" /><div className="wz-skel" /><div className="wz-skel" /></div></div>;
  if (loadErr) return <div className="wz">{head}<div className="wz-body"><p className="err">{loadErr}</p><button className="btn" onClick={() => location.reload()}>ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ</button></div></div>;
  if (done) return <div className="wz">{head}<Success done={done} st={st} onAgain={() => { setDone(null); setStep(0); history.replaceState({ ...(history.state || {}), bk: 0 }, ''); }} /></div>;

  if (useEv && !events.length) {
    return (
      <div className="wz">{head}
        <div className="wz-body"><div className="empty">ಈಗ ಆನ್‌ಲೈನ್ ಬುಕಿಂಗ್ ತೆರೆದಿಲ್ಲ. ದಯವಿಟ್ಟು ದೇವಸ್ಥಾನವನ್ನು ಸಂಪರ್ಕಿಸಿ{st?.whatsapp ? ` (WhatsApp +${st.whatsapp})` : ''}.</div></div>
      </div>
    );
  }

  const primary = step === 0 ? 'ಮುಂದೆ' : step === 1 ? 'ಪಾವತಿಗೆ ಮುಂದೆ' : busy ? 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…' : 'ಬುಕಿಂಗ್ ದೃಢಪಡಿಸಿ';

  return (
    <div className="wz">
      {head}
      <nav className="wz-steps" aria-label="ಹಂತಗಳು" ref={topRef as unknown as React.RefObject<HTMLElement>}>
        <ol>
          {STEPS.map((label, i) => {
            const state = i < step ? 'done' : i === step ? 'now' : 'todo';
            return (
              <li key={label} className={state}>
                <button type="button" disabled={i >= step} onClick={() => go(i as Step)} aria-current={i === step ? 'step' : undefined}>
                  <span className="dot">{i < step ? '✓' : i + 1}</span><span className="lb">{label}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="wz-prog" aria-hidden="true"><i style={{ width: `${((step + 1) / 3) * 100}%` }} /></div>
      </nav>

      <main className="wz-body">
        <div key={step} className="wz-pane">
          {step === 0 && (
            <>
              <div className="wz-h"><h2>ಸೇವೆ ಆಯ್ಕೆ ಮಾಡಿ</h2><p>ಸೇವೆಯ ಮೇಲೆ ಒತ್ತಿದರೆ ಆಯ್ಕೆಯಾಗುತ್ತದೆ. ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಆರಿಸಬಹುದು.</p></div>

              {useEv && events.length > 1 && (
                <section className="wz-card">
                  <h3 className="wz-t">ಉತ್ಸವ</h3>
                  <div className="evs" role="radiogroup" aria-label="ಉತ್ಸವ">
                    {events.map(x => (
                      <label key={x.id}>
                        <input type="radio" name="ev" checked={evId === x.id} onChange={() => { setEvId(x.id); setQty({}); }} />
                        <span><b>{x.name_kn}</b><br /><small className="mut">{x.event_date ? fmtDate(x.event_date) : groupName(x.group_id)}</small></span>
                      </label>
                    ))}
                  </div>
                </section>
              )}
              {useEv && events.length === 1 && ev && <section className="wz-card"><b style={{ fontSize: 19 }}>{ev.name_kn}</b><span className="mut">{fmtDate(ev.event_date)}</span></section>}

              {needDate && (
                <section className="wz-card">
                  <h3 className="wz-t">ಸೇವೆಯ ದಿನಾಂಕ</h3>
                  <DateChips value={date} onChange={setDate} />
                </section>
              )}
              {ev?.note && <p className="note">{ev.note}</p>}

              <section className="wz-card wz-sevas">
                <h3 className="wz-t">ಸೇವೆಗಳು</h3>
                <GroupedSevaPicker sevas={evSevas} groups={groups.length > 1 && new Set(evSevas.map(s => s.group_id)).size > 1 ? groups : []} qty={qty} setQty={setQty} />
              </section>

              <section className="wz-card">
                <h3 className="wz-t">ಹೆಚ್ಚುವರಿ ಕಾಣಿಕೆ <small>ಐಚ್ಛಿಕ</small></h3>
                <div className="wz-chips">
                  {KANIKE.map(k => (
                    <button key={k} type="button" className={'chip' + (ex === k ? ' on' : '')} aria-pressed={ex === k} onClick={() => setExtra(ex === k ? '' : String(k))}>{inr(k)}</button>
                  ))}
                  <label className={'chip inp' + (ex && !KANIKE.includes(ex) ? ' on' : '')}>
                    <span>₹</span><input inputMode="numeric" placeholder="ಬೇರೆ ಮೊತ್ತ" aria-label="ಬೇರೆ ಮೊತ್ತ" value={ex && !KANIKE.includes(ex) ? extra : ''} onChange={e => setExtra(e.target.value.replace(/\D/g, '').slice(0, 7))} />
                  </label>
                </div>
              </section>
            </>
          )}

          {step === 1 && <DetailsStep d={d} setD={setD} post={post} setPost={setPost} bad={bad} clearBad={k => setBad(b => { const n = { ...b }; delete n[k]; return n; })} />}

          {step === 2 && st && (
            <>
              <div className="wz-h"><h2>ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಪಾವತಿಸಿ</h2><p>ವಿವರ ಸರಿಯಿದೆಯೇ ನೋಡಿ, ನಂತರ UPI ಮೂಲಕ ಕಾಣಿಕೆ ಸಲ್ಲಿಸಿ.</p></div>
              <section className="wz-card wz-sum">
                <div className="sh"><h3 className="wz-t">ಸೇವೆಗಳು</h3><button type="button" className="lnk" onClick={() => go(0)}>ಬದಲಿಸಿ</button></div>
                <p className="when">📅 {ev ? ev.name_kn + ' · ' : ''}{fmtDate(sevaDate)}</p>
                <ul>
                  {chosen.map(s => <li key={s.id}><span>{s.name_kn}{qty[s.id] > 1 && <i> × {qty[s.id]}</i>}</span><b>{inr(s.price * qty[s.id])}</b></li>)}
                  {ex > 0 && <li><span>ಹೆಚ್ಚುವರಿ ಕಾಣಿಕೆ</span><b>{inr(ex)}</b></li>}
                </ul>
                <div className="tl"><span>ಒಟ್ಟು</span><b>{inr(total)}</b></div>
              </section>
              <section className="wz-card wz-sum">
                <div className="sh"><h3 className="wz-t">ಸೇವಾರ್ಥಿ</h3><button type="button" className="lnk" onClick={() => go(1)}>ಬದಲಿಸಿ</button></div>
                <p className="who"><b>{d.name}</b> · {d.phone}</p>
                {(d.nakshatra || d.rashi || d.gotra) && <p className="mut">{[nakKn(d.nakshatra), rashiKn(d.rashi), d.gotra && 'ಗೋತ್ರ: ' + d.gotra].filter(Boolean).join(' · ')}</p>}
                {d.family.some(m => m.name.trim()) && <p className="mut">ಕುಟುಂಬ: {d.family.filter(m => m.name.trim()).map(m => m.name).join(', ')}</p>}
                <p className="mut">{post ? '📦 ಪ್ರಸಾದ ಅಂಚೆಯಲ್ಲಿ: ' : '🛕 ಪ್ರಸಾದ ದೇವಸ್ಥಾನದಲ್ಲಿ · '}{d.address}{d.pincode ? ' - ' + d.pincode : ''}</p>
              </section>
              <section className="wz-card wz-pay">
                <h3 className="wz-t">UPI ಮೂಲಕ ಪಾವತಿ</h3>
                <UpiQr upi={st.upi_id} payee={st.upi_payee} amount={total} note={'Seva ' + (d.name || '').slice(0, 30)} />
                <label className="f"><span>UPI ವಹಿವಾಟು ಸಂಖ್ಯೆ (UTR) <small>— ಪಾವತಿಯ ನಂತರ, ಐಚ್ಛಿಕ</small></span>
                  <input inputMode="numeric" value={utr} onChange={e => setUtr(e.target.value.slice(0, 40))} placeholder="ಉದಾ: 412345678901" />
                  <small className="mut">ಪಾವತಿ ಆದ ಮೇಲೆ UPI ಆಪ್‌ನಲ್ಲಿ ಕಾಣುವ 12 ಅಂಕಿಯ ಸಂಖ್ಯೆ. ಇದರಿಂದ ಕಚೇರಿ ಬೇಗ ಪರಿಶೀಲಿಸುತ್ತದೆ.</small>
                </label>
              </section>
              <p className="note" style={{ textAlign: 'center' }}>"ಬುಕಿಂಗ್ ದೃಢಪಡಿಸಿ" ಒತ್ತಿದ ಕೂಡಲೇ ಬುಕಿಂಗ್ ಸಂಖ್ಯೆ ಸಿಗುತ್ತದೆ. ಪಾವತಿ ಪರಿಶೀಲಿಸಿದ ಮೇಲೆ ಅಧಿಕೃತ ರಸೀದಿ ಬರುತ್ತದೆ.</p>
            </>
          )}
        </div>

        <p className="note wz-foot">
          {st?.whatsapp && <>ಸಹಾಯಕ್ಕೆ WhatsApp <a href={`https://wa.me/${st.whatsapp}`} target="_blank" rel="noopener">+{st.whatsapp}</a> · </>}<Link to="/office">ಕಚೇರಿ ಲಾಗಿನ್</Link>
        </p>
      </main>

      <div className="wz-bar">
        <div className="in">
          {err && <p key={shake} className="wz-err" role="alert">{err}</p>}
          <div className="row2">
            {step > 0
              ? <button type="button" className="wz-back" onClick={() => go((step - 1) as Step)} aria-label="ಹಿಂದೆ">←</button>
              : null}
            <div className="sum">
              <small>{count ? `${count} ಸೇವೆ` : 'ಸೇವೆ ಆರಿಸಿಲ್ಲ'}</small>
              <b key={total} className="bump">{inr(total)}</b>
            </div>
            <button type="button" className={'wz-next' + (step === 2 ? ' fin' : '') + (shake ? ' sh' + (shake % 2) : '')} disabled={busy} onClick={next}>
              {primary}{step < 2 && <span aria-hidden="true"> →</span>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DateChips({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const days = useMemo(() => nextDays(14), []);
  const inList = days.some(x => x.iso === value);
  const pickRef = useRef<HTMLInputElement>(null);
  return (
    <div className="wz-dates" role="radiogroup" aria-label="ಸೇವೆಯ ದಿನಾಂಕ">
      {days.map(({ iso: v, d }, i) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={'dt' + (value === v ? ' on' : '')} onClick={() => onChange(v)}>
          <small>{i === 0 ? 'ಇಂದು' : i === 1 ? 'ನಾಳೆ' : WD[d.getDay()]}</small>
          <b>{d.getDate()}</b>
          <small>{MON[d.getMonth()]}</small>
        </button>
      ))}
      <label className={'dt more' + (value && !inList ? ' on' : '')}>
        <small>{value && !inList ? WD[new Date(value + 'T00:00:00').getDay()] : 'ಬೇರೆ'}</small>
        <b>{value && !inList ? new Date(value + 'T00:00:00').getDate() : '📅'}</b>
        <small>{value && !inList ? MON[new Date(value + 'T00:00:00').getMonth()] : 'ದಿನ'}</small>
        <input ref={pickRef} type="date" min={todayIso()} value={value} aria-label="ಬೇರೆ ದಿನ ಆರಿಸಿ" onChange={e => onChange(e.target.value)}
          onClick={() => { try { pickRef.current?.showPicker(); } catch { /* older browsers open on tap */ } }} />
      </label>
    </div>
  );
}

function DetailsStep({ d, setD, post, setPost, bad, clearBad }: {
  d: Devotee; setD: (d: Devotee) => void; post: boolean; setPost: (b: boolean) => void; bad: Record<string, string>; clearBad: (k: string) => void;
}) {
  const up = (k: keyof Devotee, v: unknown) => { setD({ ...d, [k]: v }); clearBad(k); };
  const upM = (i: number, k: keyof Member, v: string) => setD({ ...d, family: d.family.map((m, j) => (j === i ? { ...m, [k]: v } : m)) });
  const [more, setMore] = useState(() => !!(d.nakshatra || d.rashi || d.gotra || d.family.length));
  const fld = (k: 'name' | 'phone' | 'address' | 'pincode') => ({ id: 'bk-' + k, 'aria-invalid': !!bad[k] || undefined, 'aria-describedby': bad[k] ? 'bk-' + k + '-e' : undefined });
  const E = ({ k }: { k: string }) => (bad[k] ? <small id={'bk-' + k + '-e'} className="fe">{bad[k]}</small> : null);
  return (
    <>
      <div className="wz-h"><h2>ಸೇವಾರ್ಥಿಯ ವಿವರ</h2><p>ಸಂಕಲ್ಪದಲ್ಲಿ ಹೇಳಲು ಮತ್ತು ರಸೀದಿಗಾಗಿ.</p></div>
      <section className="wz-card">
        <label className={'f' + (bad.name ? ' bad' : '')}><span>ಹೆಸರು *</span>
          <input {...fld('name')} value={d.name} onChange={e => up('name', e.target.value)} autoComplete="name" maxLength={100} placeholder="ಉದಾ: ರಾಮಚಂದ್ರ ಭಟ್" />
          <E k="name" />
        </label>
        <label className={'f' + (bad.phone ? ' bad' : '')}><span>ಮೊಬೈಲ್ ಸಂಖ್ಯೆ *</span>
          <span className="wz-ph"><i>+91</i><input {...fld('phone')} type="tel" inputMode="numeric" maxLength={10} value={d.phone} onChange={e => up('phone', e.target.value.replace(/\D/g, ''))} autoComplete="tel-national" placeholder="10 ಅಂಕಿ" /></span>
          <E k="phone" />
        </label>
      </section>

      <section className="wz-card">
        <button type="button" className="wz-more" aria-expanded={more} onClick={() => setMore(!more)}>
          <span><b>ನಕ್ಷತ್ರ, ರಾಶಿ, ಗೋತ್ರ, ಕುಟುಂಬ</b><small>ಸಂಕಲ್ಪಕ್ಕಾಗಿ · ಐಚ್ಛಿಕ</small></span><i aria-hidden="true">{more ? '−' : '+'}</i>
        </button>
        {more && (
          <div className="wz-morebody">
            <div className="row">
              <label className="f"><span>ನಕ್ಷತ್ರ</span><Pick list={NAK} value={d.nakshatra} onChange={v => up('nakshatra', v)} /></label>
              <label className="f"><span>ರಾಶಿ</span><Pick list={RASHI} value={d.rashi} onChange={v => up('rashi', v)} /></label>
            </div>
            <label className="f"><span>ಗೋತ್ರ</span><input value={d.gotra} onChange={e => up('gotra', e.target.value)} maxLength={60} /></label>
            <div className="f">
              <span>ಕುಟುಂಬ ಸದಸ್ಯರು</span>
              <div className="fam">
                {d.family.map((m, i) => (
                  <div className="famr" key={i}>
                    <input className="in" value={m.name} placeholder="ಹೆಸರು" aria-label={`ಸದಸ್ಯ ${i + 1} ಹೆಸರು`} onChange={e => upM(i, 'name', e.target.value)} maxLength={100} />
                    <Pick list={NAK} value={m.nakshatra} onChange={v => upM(i, 'nakshatra', v)} label={`ಸದಸ್ಯ ${i + 1} ನಕ್ಷತ್ರ`} />
                    <Pick list={RASHI} value={m.rashi} onChange={v => upM(i, 'rashi', v)} label={`ಸದಸ್ಯ ${i + 1} ರಾಶಿ`} />
                    <button type="button" aria-label="ತೆಗೆಯಿರಿ" onClick={() => setD({ ...d, family: d.family.filter((_, j) => j !== i) })}>×</button>
                  </div>
                ))}
              </div>
              <div><button type="button" className="btn ghost sm" onClick={() => setD({ ...d, family: [...d.family, { name: '', nakshatra: '', rashi: '' }] })}>+ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ</button></div>
            </div>
          </div>
        )}
      </section>

      <section className="wz-card">
        <h3 className="wz-t">ಪ್ರಸಾದ</h3>
        <div className="wz-opt" role="radiogroup" aria-label="ಪ್ರಸಾದ">
          <button type="button" role="radio" aria-checked={post} className={post ? 'on' : ''} onClick={() => setPost(true)}><span className="ic">📦</span><b>ಅಂಚೆಯಲ್ಲಿ ಕಳುಹಿಸಿ</b><small>ಮನೆಗೆ ಬರುತ್ತದೆ</small></button>
          <button type="button" role="radio" aria-checked={!post} className={!post ? 'on' : ''} onClick={() => setPost(false)}><span className="ic">🛕</span><b>ದೇವಸ್ಥಾನದಲ್ಲಿ ಪಡೆಯುತ್ತೇನೆ</b><small>ಅಂಚೆ ಬೇಡ</small></button>
        </div>
        <label className={'f' + (bad.address ? ' bad' : '')}><span>{post ? 'ಪ್ರಸಾದ ಕಳುಹಿಸುವ ವಿಳಾಸ *' : 'ನಿಮ್ಮ ಊರು *'}</span>
          <textarea {...fld('address')} rows={post ? 3 : 1} value={d.address} onChange={e => up('address', e.target.value)} autoComplete="street-address" maxLength={500} placeholder={post ? 'ಮನೆ, ಊರು, ತಾಲ್ಲೂಕು, ಜಿಲ್ಲೆ' : 'ಉದಾ: ತೀರ್ಥಹಳ್ಳಿ'} />
          <E k="address" />
        </label>
        {post && (
          <label className={'f' + (bad.pincode ? ' bad' : '')} style={{ maxWidth: 220 }}><span>ಪಿನ್ ಕೋಡ್</span>
            <input {...fld('pincode')} inputMode="numeric" maxLength={6} value={d.pincode} onChange={e => up('pincode', e.target.value.replace(/\D/g, ''))} autoComplete="postal-code" />
            <E k="pincode" />
          </label>
        )}
      </section>
      <p className="note" style={{ textAlign: 'center' }}>🔒 ನಿಮ್ಮ ವಿವರ ದೇವಸ್ಥಾನದ ಕಚೇರಿಗೆ ಮಾತ್ರ. ಮುಂದಿನ ಬಾರಿ ಈ ಫೋನ್‌ನಲ್ಲಿ ತಾನಾಗಿ ತುಂಬುತ್ತದೆ.</p>
    </>
  );
}

function Success({ done, st, onAgain }: { done: Done; st: Settings | null; onAgain: () => void }) {
  const [copied, setCopied] = useState(false);
  const wa = st?.whatsapp ? `https://wa.me/${st.whatsapp}?text=${encodeURIComponent(`🙏 ಸೇವಾ ಬುಕಿಂಗ್ ${done.booking_no}\n${done.ev ? done.ev.name_kn + ' · ' : ''}${fmtDate(done.date)}\nಹೆಸರು: ${done.d.name}\nಒಟ್ಟು: ${inr(done.total)}\nUTR: ${done.utr || '—'}\n(ಪಾವತಿಯ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಲಗತ್ತಿಸಿದ್ದೇನೆ)`)}` : '';
  return (
    <main className="wz-body wz-done">
      <div className="wz-ok" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M15 27l7 7 15-16" /></svg></div>
      <h2>ಬುಕಿಂಗ್ ದಾಖಲಾಗಿದೆ 🙏</h2>
      <p className="mut" style={{ textAlign: 'center', margin: 0 }}>ಪಾವತಿ ಪರಿಶೀಲಿಸಿದ ಮೇಲೆ ದೇವಸ್ಥಾನದಿಂದ ಅಧಿಕೃತ ರಸೀದಿ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.</p>
      <button type="button" className="wz-bno" onClick={async () => { try { await navigator.clipboard.writeText(done.booking_no); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ } }}>
        <small>ಬುಕಿಂಗ್ ಸಂಖ್ಯೆ</small><b>{done.booking_no}</b><small>{copied ? 'Copied ✓' : 'ಒತ್ತಿ copy ಮಾಡಿ'}</small>
      </button>
      <div className="rc">
        <div className="rh"><div className="om">ॐ</div><h2>{st?.temple_name}</h2><p>{st?.address}</p></div>
        <div className="rt">ಸೇವಾ ಬುಕಿಂಗ್ (ತಾತ್ಕಾಲಿಕ ರಸೀದಿ)</div>
        <div className="rb">
          <div className="rn"><span>ಬುಕಿಂಗ್ ಸಂ. {done.booking_no}</span></div>
          <dl>
            {done.ev && <><dt>ಉತ್ಸವ</dt><dd>{done.ev.name_kn}</dd></>}
            <dt>ಸೇವೆಯ ದಿನ</dt><dd>{fmtDate(done.date)}</dd>
            <dt>ಹೆಸರು</dt><dd>{done.d.name}</dd>
            {(done.d.nakshatra || done.d.rashi) && <><dt>ನಕ್ಷತ್ರ / ರಾಶಿ</dt><dd>{[nakKn(done.d.nakshatra), rashiKn(done.d.rashi)].filter(Boolean).join(' / ')}</dd></>}
            {done.d.gotra && <><dt>ಗೋತ್ರ</dt><dd>{done.d.gotra}</dd></>}
            {done.d.family.length > 0 && <><dt>ಕುಟುಂಬ</dt><dd>{done.d.family.map(m => m.name).join(', ')}</dd></>}
            <dt>ಪ್ರಸಾದ</dt><dd>{done.post ? 'ಅಂಚೆಯಲ್ಲಿ' : 'ದೇವಸ್ಥಾನದಲ್ಲಿ'}</dd>
          </dl>
          <table><tbody>
            {done.items.map((i, k) => <tr key={k}><td>{i.name}{i.qty > 1 ? ` × ${i.qty}` : ''}</td><td className="r">{inr(i.price * i.qty)}</td></tr>)}
            {done.extra > 0 && <tr><td>ಹೆಚ್ಚುವರಿ ಕಾಣಿಕೆ</td><td className="r">{inr(done.extra)}</td></tr>}
          </tbody><tfoot><tr><td>ಒಟ್ಟು</td><td className="r">{inr(done.total)}</td></tr></tfoot></table>
          <p className="note">ಪಾವತಿ: UPI {done.utr ? '· UTR ' + done.utr : '· UTR ನೀಡಿಲ್ಲ'}</p>
        </div>
        <div className="foot">ಈ ಪುಟದ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ತೆಗೆದು ಇಟ್ಟುಕೊಳ್ಳಿ</div>
      </div>
      {wa && <a className="btn wa full" href={wa} target="_blank" rel="noopener">ಪಾವತಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ WhatsApp ಮಾಡಿ</a>}
      <button className="btn ghost full" onClick={onAgain}>ಇನ್ನೊಂದು ಬುಕಿಂಗ್ ಮಾಡಿ</button>
    </main>
  );
}
