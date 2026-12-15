import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { sb, errMsg } from '../lib/supabase';
import { PAY, inr, nakKn, todayIso } from '../lib/data';
import { useOffice } from './Shell';
import { EventSelect, useEventChoice } from './Register';
import { Devotee, DevoteeFields, GroupedSevaPicker, Qty, emptyDevotee } from '../components/Fields';

export default function Counter() {
  const { events, sevas, groups, settings } = useOffice();
  const useEv = settings.use_events;
  const nav = useNavigate();
  const [evSel, setEvSel] = useEventChoice();
  const ev = useEv ? events.find(e => String(e.id) === evSel) || null : null;
  const [date, setDate] = useState('');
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
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<Devotee | null>(null);

  useEffect(() => {
    if (useEv && !ev && events.length) {
      const t = todayIso();
      setEvSel(String((events.find(e => e.event_date && e.event_date >= t) || events[events.length - 1]).id));
    }
  }, [useEv, ev, events, setEvSel]);
  useEffect(() => { setDate(ev?.event_date || todayIso()); setQty({}); setPrices({}); }, [ev?.id]);

  // Returning devotee: look up by phone.
  useEffect(() => {
    setFound(null);
    if (!/^[6-9]\d{9}$/.test(d.phone)) return;
    let live = true;
    sb.from('devotees').select('name,phone,gotra,nakshatra,rashi,family,address,pincode').eq('phone', d.phone).maybeSingle()
      .then(({ data }) => { if (live && data) setFound(data as Devotee); });
    return () => { live = false; };
  }, [d.phone]);

  // Came from the devotees page (or typed a known phone) with no name yet: fill the saved details.
  useEffect(() => { if (found && !d.name.trim()) setD({ ...found, phone: d.phone, family: found.family || [] }); }, [found]); // eslint-disable-line react-hooks/exhaustive-deps

  const evSevas = useMemo(() => (useEv ? (ev ? sevas.filter(s => s.group_id === ev.group_id && s.active) : []) : sevas.filter(s => s.active)), [useEv, ev, sevas]);
  const chosen = evSevas.filter(s => qty[s.id]);
  const priceOf = (id: number, p: number) => (p > 0 ? p : Number(prices[id]) || 0);
  const total = chosen.reduce((a, s) => a + priceOf(s.id, s.price) * qty[s.id], 0) + (Number(extra) || 0);

  async function save() {
    setErr('');
    const miss: string[] = [];
    if (useEv && !ev) miss.push('ಉತ್ಸವ');
    if (!chosen.length && !Number(extra)) miss.push('ಸೇವೆ');
    if (chosen.some(s => !priceOf(s.id, s.price))) miss.push('ಸೇವೆಯ ಮೊತ್ತ');
    if (!d.name.trim()) miss.push('ಹೆಸರು');
    if (d.phone && !/^[6-9]\d{9}$/.test(d.phone)) miss.push('ಸರಿಯಾದ ಮೊಬೈಲ್');
    if (post && !d.address.trim()) miss.push('ಪ್ರಸಾದಕ್ಕೆ ವಿಳಾಸ');
    if (miss.length) { setErr('ದಯವಿಟ್ಟು ತುಂಬಿಸಿ: ' + miss.join(', ')); return; }
    if (!chosen.length) { setErr('ಕನಿಷ್ಠ ಒಂದು ಸೇವೆ ಆಯ್ಕೆ ಮಾಡಿ (ಕಾಣಿಕೆ ಮಾತ್ರ ಆದರೆ "ಇತರ ಕಾಣಿಕೆ" ಸೇವೆಯನ್ನು ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಸೇರಿಸಿ).'); return; }
    setBusy(true);
    const { data, error } = await sb.rpc('create_office_booking', {
      p: {
        event_id: ev ? ev.id : null, seva_date: date || null,
        items: chosen.map(s => ({ seva_id: s.id, qty: qty[s.id], price: s.price > 0 ? undefined : priceOf(s.id, 0) })),
        extra: Number(extra) || 0, name: d.name.trim(), phone: d.phone, gotra: d.gotra.trim(), nakshatra: d.nakshatra, rashi: d.rashi,
        family: d.family.filter(m => m.name.trim()), address: d.address.trim(), pincode: d.pincode,
        pay_mode: mode, utr: mode === 'cash' ? '' : utr.trim(), no_post: !post, note: note.trim(),
      },
    });
    setBusy(false);
    if (error) setErr(errMsg(error)); else nav(`/office/receipt/${data}`);
  }

  return (
    <main className="wrap narrow page">
      <h1>ಕೌಂಟರ್ ಸೇವೆ — ಹೊಸ ರಸೀದಿ</h1>
      <div className="card">
        {useEv && <label className="f"><span>ಉತ್ಸವ</span><EventSelect value={evSel} onChange={setEvSel} all={false} /></label>}
        <label className="f"><span>ಸೇವೆಯ ದಿನಾಂಕ</span><input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ maxWidth: 220 }} /></label>
        <GroupedSevaPicker sevas={evSevas} groups={groups} qty={qty} setQty={setQty} prices={prices} setPrices={setPrices} />
        <label className="f"><span>ಹೆಚ್ಚುವರಿ ಕಾಣಿಕೆ ₹</span><input inputMode="numeric" value={extra} onChange={e => setExtra(e.target.value.replace(/\D/g, '').slice(0, 8))} style={{ maxWidth: 200 }} /></label>
      </div>

      {found && (found.name !== d.name || found.address !== d.address) && (
        <p className="ok" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          ಹಿಂದೆ ಬಂದವರು: <b>{found.name}</b> {nakKn(found.nakshatra)}
          <button className="btn sm" onClick={() => setD({ ...found, phone: d.phone, family: found.family || [] })}>ವಿವರ ತುಂಬಿಸಿ</button>
        </p>
      )}
      <DevoteeFields d={d} set={setD} office />

      <div className="card">
        <div className="f"><span>ಪಾವತಿ ವಿಧಾನ</span>
          <div className="seg">{(['cash', 'upi', 'bank'] as const).map(m => <label key={m}><input type="radio" name="pm" checked={mode === m} onChange={() => setMode(m)} />{PAY[m]}</label>)}</div>
        </div>
        {mode !== 'cash' && <label className="f"><span>UTR / ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ</span><input value={utr} onChange={e => setUtr(e.target.value)} /></label>}
        <label className="chk"><input type="checkbox" checked={post} onChange={e => setPost(e.target.checked)} />ಪ್ರಸಾದ ಅಂಚೆಯಲ್ಲಿ ಕಳುಹಿಸಬೇಕು</label>
        <label className="f"><span>ಟಿಪ್ಪಣಿ</span><input value={note} onChange={e => setNote(e.target.value)} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn gold full" style={{ fontSize: 18 }} disabled={busy} onClick={save}>{busy ? 'ಉಳಿಸಲಾಗುತ್ತಿದೆ…' : `ರಸೀದಿ ನೀಡಿ · ${inr(total)}`}</button>
      </div>
    </main>
  );
}
