import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { sb, errMsg } from '../lib/supabase';
import { fmtDate, inr, nakKn, rashiKn, todayIso } from '../lib/data';
import { useOffice } from './Shell';
import { EventSelect, useEventChoice } from './Register';
import { Devotee, DevoteeFields, GroupedSevaPicker, Qty, UpiQr, emptyDevotee } from '../components/Fields';
import { DateChips, Stepper } from '../components/Wizard';
import { specialDays } from '../lib/special';

type Step = 0 | 1 | 2;
const STEPS = ['ಸೇವೆ', 'ಭಕ್ತರು', 'ಪಾವತಿ'];
const MODES = [
  { k: 'cash', ic: '💵', t: 'ನಗದು' },
  { k: 'upi', ic: '📱', t: 'UPI' },
  { k: 'bank', ic: '🏦', t: 'ಬ್ಯಾಂಕ್' },
] as const;

export default function Counter() {
  const { events, sevas, groups, settings } = useOffice();
  const special = useMemo(() => specialDays(events, todayIso()), [events]);
  const useEv = settings.use_events;
  const nav = useNavigate();
  const [evSel, setEvSel] = useEventChoice();
  const ev = useEv ? events.find(e => String(e.id) === evSel) || null : null;
  const [step, setStep] = useState<Step>(0);
  const [date, setDate] = useState(todayIso());
  const [qty, setQty] = useState<Qty>({});
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [extra, setExtra] = useState('');
  const [params] = useSearchParams();
  const [d, setD] = useState<Devotee>(() => ({ ...emptyDevotee(), phone: (params.get('phone') || '').replace(/\D/g, '').slice(0, 10) }));
  const [mode, setMode] = useState<'cash' | 'upi' | 'bank'>('cash');
  const [utr, setUtr] = useState('');
  const [post, setPost] = useState(false);
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const topRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (useEv && !ev && events.length) {
      const t = todayIso();
      setEvSel(String((events.find(e => e.event_date && e.event_date >= t) || events[events.length - 1]).id));
    }
  }, [useEv, ev, events, setEvSel]);
  useEffect(() => { if (ev?.event_date) setDate(ev.event_date); setQty({}); setPrices({}); }, [ev?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Came from the devotees page with ?phone= : fill the saved details.
  useEffect(() => {
    if (!/^[6-9]\d{9}$/.test(d.phone) || d.name.trim()) return;
    let live = true;
    sb.from('devotees').select('name,phone,gotra,nakshatra,rashi,family,address,pincode').eq('phone', d.phone).maybeSingle()
      .then(({ data }) => { if (live && data) { setD({ ...(data as Devotee), family: (data as Devotee).family || [] }); setStep(1); } });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Back button moves between steps.
  useEffect(() => {
    history.replaceState({ ...(history.state || {}), ct: 0 }, '');
    const on = (e: PopStateEvent) => { setStep((e.state?.ct ?? 0) as Step); setErr(''); };
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  const go = useCallback((n: Step) => {
    setErr('');
    if (n > step) { history.pushState({ ...(history.state || {}), ct: n }, ''); setStep(n); }
    else if (n < step) history.go(n - step);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [step]);

  const evSevas = useMemo(() => (useEv ? (ev ? sevas.filter(s => s.group_id === ev.group_id && s.active) : []) : sevas.filter(s => s.active)), [useEv, ev, sevas]);
  const chosen = evSevas.filter(s => qty[s.id]);
  const count = chosen.reduce((a, s) => a + qty[s.id], 0);
  const priceOf = (id: number, p: number) => (p > 0 ? p : Number(prices[id]) || 0);
  const ex = Number(extra) || 0;
  const total = chosen.reduce((a, s) => a + priceOf(s.id, s.price) * qty[s.id], 0) + ex;

  function fail(m: string) { setErr(m); setShake(x => x + 1); }
  function check0() {
    if (useEv && !ev) return fail('ಉತ್ಸವ ಆಯ್ಕೆ ಮಾಡಿ'), false;
    if (!date) return fail('ಸೇವೆಯ ದಿನಾಂಕ ಆಯ್ಕೆ ಮಾಡಿ'), false;
    if (!chosen.length) return fail('ಕನಿಷ್ಠ ಒಂದು ಸೇವೆ ಆಯ್ಕೆ ಮಾಡಿ'), false;
    const noPrice = chosen.filter(s => !priceOf(s.id, s.price));
    if (noPrice.length) return fail(noPrice.map(s => s.name_kn).join(', ') + ' — ಮೊತ್ತ ಬರೆಯಿರಿ'), false;
    return true;
  }
  function check1() {
    if (!d.name.trim()) { fail('ಭಕ್ತರ ಹೆಸರು ಬರೆಯಿರಿ'); setTimeout(() => document.getElementById('dv-name')?.focus(), 50); return false; }
    if (d.phone && !/^[6-9]\d{9}$/.test(d.phone)) { fail('ಮೊಬೈಲ್ ಸಂಖ್ಯೆ 10 ಅಂಕಿ ಇರಬೇಕು (ಅಥವಾ ಖಾಲಿ ಬಿಡಿ)'); return false; }
    return true;
  }

  async function save() {
    if (!check0()) { go(0); return; }
    if (!check1()) { go(1); return; }
    if (post && !d.address.trim()) { fail('ಪ್ರಸಾದ ಅಂಚೆಗೆ ವಿಳಾಸ ಬೇಕು — "ಭಕ್ತರು" ಹಂತದಲ್ಲಿ ವಿಳಾಸ ಬರೆಯಿರಿ'); return; }
    setBusy(true); setErr('');
    const { data, error } = await sb.rpc('create_office_booking', {
      p: {
        event_id: ev ? ev.id : null, seva_date: date || null,
        items: chosen.map(s => ({ seva_id: s.id, qty: qty[s.id], price: s.price > 0 ? undefined : priceOf(s.id, 0) })),
        extra: ex, name: d.name.trim(), phone: d.phone, gotra: d.gotra.trim(), nakshatra: d.nakshatra, rashi: d.rashi,
        family: d.family.filter(m => m.name.trim()), address: d.address.trim(), pincode: d.pincode,
        pay_mode: mode, utr: mode === 'cash' ? '' : utr.trim(), no_post: !post, note: note.trim(),
      },
    });
    setBusy(false);
    if (error) fail(errMsg(error)); else nav(`/office/receipt/${data}`, { replace: true });
  }

  function next() {
    if (step === 0 && check0()) go(1);
    else if (step === 1 && check1()) go(2);
    else if (step === 2) save();
  }

  return (
    <div className="wz office-wz">
      <Stepper steps={STEPS} step={step} go={i => go(i as Step)} navRef={topRef} />
      <main className="wz-body">
        <div key={step} className="wz-pane">
          {step === 0 && (
            <>
              <div className="wz-h"><h2>ಕೌಂಟರ್ ರಸೀದಿ</h2><p>ಸೇವೆಗಳನ್ನು ಒತ್ತಿ ಆರಿಸಿ.</p></div>
              {useEv && <section className="wz-card"><h3 className="wz-t">ಉತ್ಸವ</h3><EventSelect value={evSel} onChange={setEvSel} all={false} /></section>}
              {!ev?.event_date && (
                <section className="wz-card">
                  <h3 className="wz-t">ಸೇವೆಯ ದಿನಾಂಕ</h3>
                  <DateChips value={date} onChange={setDate} allowPast special={special} />
                </section>
              )}
              <section className="wz-card wz-sevas">
                <h3 className="wz-t">ಸೇವೆಗಳು</h3>
                <GroupedSevaPicker sevas={evSevas} groups={groups} qty={qty} setQty={setQty} prices={prices} setPrices={setPrices} />
              </section>
              <section className="wz-card">
                <h3 className="wz-t">ಹೆಚ್ಚುವರಿ ಕಾಣಿಕೆ <small>ಐಚ್ಛಿಕ</small></h3>
                <div className="wz-chips">
                  {[101, 251, 501, 1001].map(k => <button key={k} type="button" className={'chip' + (ex === k ? ' on' : '')} aria-pressed={ex === k} onClick={() => setExtra(ex === k ? '' : String(k))}>{inr(k)}</button>)}
                  <label className={'chip inp' + (ex && ![101, 251, 501, 1001].includes(ex) ? ' on' : '')}>
                    <span>₹</span><input inputMode="numeric" placeholder="ಬೇರೆ ಮೊತ್ತ" aria-label="ಬೇರೆ ಮೊತ್ತ" value={ex && ![101, 251, 501, 1001].includes(ex) ? extra : ''} onChange={e => setExtra(e.target.value.replace(/\D/g, '').slice(0, 8))} />
                  </label>
                </div>
              </section>
            </>
          )}

          {step === 1 && (
            <>
              <div className="wz-h"><h2>ಭಕ್ತರ ವಿವರ</h2><p>ಹೆಸರು ಅಥವಾ ಮೊಬೈಲ್ ಟೈಪ್ ಮಾಡಿ — ಹಿಂದೆ ಬಂದವರಾದರೆ ಪಟ್ಟಿಯಿಂದ ಒತ್ತಿ, ಎಲ್ಲ ವಿವರ ತುಂಬುತ್ತದೆ.</p></div>
              <DevoteeFields d={d} set={setD} office lookup />
            </>
          )}

          {step === 2 && (
            <>
              <div className="wz-h"><h2>ಪಾವತಿ</h2><p>ಪರಿಶೀಲಿಸಿ, ಪಾವತಿ ವಿಧಾನ ಆರಿಸಿ, ರಸೀದಿ ನೀಡಿ.</p></div>
              <section className="wz-card wz-sum">
                <div className="sh"><h3 className="wz-t">ಸೇವೆಗಳು</h3><button type="button" className="lnk" onClick={() => go(0)}>ಬದಲಿಸಿ</button></div>
                <p className="when">📅 {ev ? ev.name_kn + ' · ' : ''}{fmtDate(date)}</p>
                <ul>
                  {chosen.map(s => <li key={s.id}><span>{s.name_kn}{qty[s.id] > 1 && <i> × {qty[s.id]}</i>}</span><b>{inr(priceOf(s.id, s.price) * qty[s.id])}</b></li>)}
                  {ex > 0 && <li><span>ಹೆಚ್ಚುವರಿ ಕಾಣಿಕೆ</span><b>{inr(ex)}</b></li>}
                </ul>
                <div className="tl"><span>ಒಟ್ಟು</span><b>{inr(total)}</b></div>
              </section>
              <section className="wz-card wz-sum">
                <div className="sh"><h3 className="wz-t">ಭಕ್ತರು</h3><button type="button" className="lnk" onClick={() => go(1)}>ಬದಲಿಸಿ</button></div>
                <p className="who"><b>{d.name}</b>{d.phone && ' · ' + d.phone}</p>
                {(d.nakshatra || d.rashi || d.gotra) && <p className="mut">{[nakKn(d.nakshatra), rashiKn(d.rashi), d.gotra && 'ಗೋತ್ರ: ' + d.gotra].filter(Boolean).join(' · ')}</p>}
                {d.family.some(m => m.name.trim()) && <p className="mut">ಕುಟುಂಬ: {d.family.filter(m => m.name.trim()).map(m => m.name).join(', ')}</p>}
                {d.address && <p className="mut">{d.address}{d.pincode ? ' - ' + d.pincode : ''}</p>}
              </section>
              <section className="wz-card">
                <h3 className="wz-t">ಪಾವತಿ ವಿಧಾನ</h3>
                <div className="wz-opt three" role="radiogroup" aria-label="ಪಾವತಿ ವಿಧಾನ">
                  {MODES.map(m => (
                    <button key={m.k} type="button" role="radio" aria-checked={mode === m.k} className={mode === m.k ? 'on' : ''} onClick={() => setMode(m.k)}>
                      <span className="ic">{m.ic}</span><b>{m.t}</b>
                    </button>
                  ))}
                </div>
                {mode === 'upi' && <UpiQr upi={settings.upi_id} payee={settings.upi_payee} amount={total} note={'Seva ' + d.name.slice(0, 30)} />}
                {mode !== 'cash' && <label className="f"><span>UTR / ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ <small>ಐಚ್ಛಿಕ</small></span><input value={utr} onChange={e => setUtr(e.target.value.slice(0, 40))} placeholder="ಉದಾ: 412345678901" /></label>}
              </section>
              <section className="wz-card">
                <h3 className="wz-t">ಪ್ರಸಾದ</h3>
                <div className="wz-opt" role="radiogroup" aria-label="ಪ್ರಸಾದ">
                  <button type="button" role="radio" aria-checked={!post} className={!post ? 'on' : ''} onClick={() => setPost(false)}><span className="ic">🛕</span><b>ದೇವಸ್ಥಾನದಲ್ಲಿ</b><small>ಪ್ರಸಾದ ಪಟ್ಟಿಗೆ ಸೇರುತ್ತದೆ</small></button>
                  <button type="button" role="radio" aria-checked={post} className={post ? 'on' : ''} onClick={() => setPost(true)}><span className="ic">📦</span><b>ಅಂಚೆಯಲ್ಲಿ</b><small>ವಿಳಾಸಕ್ಕೆ ಕಳುಹಿಸಿ</small></button>
                </div>
                <label className="f"><span>ಟಿಪ್ಪಣಿ <small>ಐಚ್ಛಿಕ</small></span><input value={note} onChange={e => setNote(e.target.value)} /></label>
              </section>
            </>
          )}
        </div>
      </main>

      <div className="wz-bar">
        <div className="wbi">
          {err && <p key={shake} className="wz-err" role="alert">{err}</p>}
          <div className="row2">
            {step > 0 && <button type="button" className="wz-back" onClick={() => go((step - 1) as Step)} aria-label="ಹಿಂದೆ">←</button>}
            <div className="sum"><small>{count ? `${count} ಸೇವೆ` : 'ಸೇವೆ ಆರಿಸಿಲ್ಲ'}</small><b key={total} className="bump">{inr(total)}</b></div>
            <button type="button" className={'wz-next' + (step === 2 ? ' fin' : '') + (shake ? ' sh' + (shake % 2) : '')} disabled={busy} onClick={next}>
              {step === 0 ? 'ಮುಂದೆ' : step === 1 ? 'ಪಾವತಿಗೆ' : busy ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ…' : 'ರಸೀದಿ ನೀಡಿ'}{step < 2 && <span aria-hidden="true"> →</span>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
