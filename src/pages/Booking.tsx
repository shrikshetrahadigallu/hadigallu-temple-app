import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { sb, errMsg } from '../lib/supabase';
import { Group, Seva, Settings, TEvent, fmtDate, inr, ls, nakKn, rashiKn, todayIso } from '../lib/data';
import { Devotee, DevoteeFields, GroupedSevaPicker, Qty, UpiQr, emptyDevotee } from '../components/Fields';

type Done = { booking_no: string; total: number; ev: TEvent | null; date: string | null; d: Devotee; items: { name: string; price: number; qty: number }[]; utr: string; extra: number };

export default function Booking() {
  const [st, setSt] = useState<Settings | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [sevas, setSevas] = useState<Seva[]>([]);
  const [events, setEvents] = useState<TEvent[]>([]);
  const [loadErr, setLoadErr] = useState('');
  const [loading, setLoading] = useState(true);

  const [evId, setEvId] = useState<number | null>(null);
  const [date, setDate] = useState('');
  const [qty, setQty] = useState<Qty>({});
  const [extra, setExtra] = useState('');
  const [d, setD] = useState<Devotee>(() => ls.get('bk_devotee', emptyDevotee()));
  const [noPost, setNoPost] = useState(false);
  const [utr, setUtr] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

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

  const useEv = !!st?.use_events;
  const ev = useEv ? events.find(x => x.id === evId) || null : null;
  const evSevas = useMemo(() => (useEv ? (ev ? sevas.filter(s => s.group_id === ev.group_id) : []) : sevas), [useEv, ev, sevas]);
  const needDate = !useEv || (!!ev && !ev.event_date);
  const chosen = evSevas.filter(s => qty[s.id]);
  const sevaTotal = chosen.reduce((a, s) => a + s.price * qty[s.id], 0);
  const ex = Number(extra) || 0;
  const total = sevaTotal + ex;
  const groupName = (id: number) => groups.find(g => g.id === id)?.name_kn || '';

  async function submit() {
    setErr('');
    const miss: string[] = [];
    if (useEv && !ev) miss.push('ಉತ್ಸವ');
    if (needDate && !date) miss.push('ಸೇವೆಯ ದಿನಾಂಕ');
    if (!chosen.length) miss.push('ಸೇವೆ');
    if (!d.name.trim()) miss.push('ಹೆಸರು');
    if (!/^[6-9]\d{9}$/.test(d.phone)) miss.push('ಸರಿಯಾದ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ');
    if (!d.address.trim()) miss.push('ವಿಳಾಸ');
    if (d.pincode && !/^\d{6}$/.test(d.pincode)) miss.push('ಸರಿಯಾದ ಪಿನ್ ಕೋಡ್');
    if (miss.length) { setErr('ದಯವಿಟ್ಟು ತುಂಬಿಸಿ: ' + miss.join(', ')); return; }
    setBusy(true);
    try {
      const payload = {
        event_id: ev ? ev.id : null, seva_date: needDate ? date : null,
        items: chosen.map(s => ({ seva_id: s.id, qty: qty[s.id] })), extra: ex,
        name: d.name.trim(), phone: d.phone, gotra: d.gotra.trim(), nakshatra: d.nakshatra, rashi: d.rashi,
        family: d.family.filter(m => m.name.trim()), address: d.address.trim(), pincode: d.pincode, utr: utr.trim(), no_post: noPost,
      };
      const { data, error } = await sb.rpc('create_public_booking', { p: payload });
      if (error) throw error;
      const row = (data as { booking_no: string; total: number }[])[0];
      setDone({ booking_no: row.booking_no, total: row.total, ev, date: ev?.event_date || date, d: { ...d, family: payload.family }, items: chosen.map(s => ({ name: s.name_kn, price: s.price, qty: qty[s.id] })), utr: utr.trim(), extra: ex });
      setQty({}); setExtra(''); setUtr('');
      window.scrollTo({ top: 0 });
    } catch (x) { setErr(errMsg(x)); }
    setBusy(false);
  }

  const head = (
    <header className="band">
      <div className="om" aria-hidden="true">ॐ</div>
      <h1>{st?.temple_name || 'ಶ್ರೀ ಅಭಯಲಕ್ಷ್ಮೀನೃಸಿಂಹ ದೇವಸ್ಥಾನ, ಹಾದಿಗಲ್ಲು'}</h1>
      <p>ಆನ್‌ಲೈನ್ ಸೇವಾ ಬುಕಿಂಗ್</p>
    </header>
  );

  if (loading) return <>{head}<div className="wrap narrow sec"><div className="empty">ಲೋಡ್ ಆಗುತ್ತಿದೆ…</div></div></>;
  if (loadErr) return <>{head}<div className="wrap narrow sec"><p className="err">{loadErr}</p></div></>;

  if (done) {
    const wa = st?.whatsapp ? `https://wa.me/${st.whatsapp}?text=${encodeURIComponent(`🙏 ಸೇವಾ ಬುಕಿಂಗ್ ${done.booking_no}\n${done.ev ? done.ev.name_kn + ' · ' : ''}${fmtDate(done.date)}\nಹೆಸರು: ${done.d.name}\nಒಟ್ಟು: ${inr(done.total)}\nUTR: ${done.utr || '—'}\n(ಪಾವತಿಯ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಲಗತ್ತಿಸಿದ್ದೇನೆ)`)}` : '';
    return (
      <>{head}
        <div className="wrap narrow sec" style={{ display: 'grid', gap: 14 }}>
          <p className="ok">ನಿಮ್ಮ ಬುಕಿಂಗ್ ದಾಖಲಾಗಿದೆ. ಪಾವತಿ ಪರಿಶೀಲಿಸಿದ ಮೇಲೆ ದೇವಸ್ಥಾನದಿಂದ ಅಧಿಕೃತ ರಸೀದಿ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.</p>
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
          <button className="btn ghost full" onClick={() => setDone(null)}>ಇನ್ನೊಂದು ಬುಕಿಂಗ್ ಮಾಡಿ</button>
        </div>
      </>
    );
  }

  return (
    <>
      {head}
      <main className="wrap narrow">
        {useEv && !events.length ? (
          <div className="sec empty">ಈಗ ಆನ್‌ಲೈನ್ ಬುಕಿಂಗ್ ತೆರೆದಿಲ್ಲ. ದಯವಿಟ್ಟು ದೇವಸ್ಥಾನವನ್ನು ಸಂಪರ್ಕಿಸಿ{st?.whatsapp ? ` (WhatsApp +${st.whatsapp})` : ''}.</div>
        ) : (
          <>
            <section className="sec">
              <div className="st"><span className="n">1</span><h2>{useEv ? 'ಉತ್ಸವ ಮತ್ತು ಸೇವೆ' : 'ಸೇವೆ ಮತ್ತು ದಿನಾಂಕ'}</h2></div>
              <div className="card">
                {useEv && events.length > 1 && (
                  <div className="evs" role="radiogroup" aria-label="ಉತ್ಸವ">
                    {events.map(x => (
                      <label key={x.id}>
                        <input type="radio" name="ev" checked={evId === x.id} onChange={() => { setEvId(x.id); setQty({}); }} />
                        <span><b>{x.name_kn}</b><br /><small className="mut">{x.event_date ? fmtDate(x.event_date) : groupName(x.group_id)}</small></span>
                      </label>
                    ))}
                  </div>
                )}
                {useEv && events.length === 1 && ev && <p style={{ margin: 0 }}><b style={{ fontSize: 19 }}>{ev.name_kn}</b><br /><span className="mut">{fmtDate(ev.event_date)}</span></p>}
                {needDate && (
                  <label className="f"><span>ಸೇವೆಯ ದಿನಾಂಕ *</span><input type="date" min={todayIso()} value={date} onChange={e => setDate(e.target.value)} style={{ maxWidth: 220 }} /></label>
                )}
                {ev?.note && <p className="note">{ev.note}</p>}
                <GroupedSevaPicker sevas={evSevas} groups={groups} qty={qty} setQty={setQty} />
                <label className="f"><span>ಹೆಚ್ಚುವರಿ ಕಾಣಿಕೆ ₹ <small>(ಐಚ್ಛಿಕ)</small></span><input inputMode="numeric" value={extra} onChange={e => setExtra(e.target.value.replace(/\D/g, '').slice(0, 7))} style={{ maxWidth: 200 }} /></label>
              </div>
            </section>

            <section className="sec">
              <div className="st"><span className="n">2</span><h2>ಸೇವಾರ್ಥಿಗಳ ವಿವರ</h2></div>
              <DevoteeFields d={d} set={setD} />
              <label className="chk" style={{ marginTop: 8 }}><input type="checkbox" checked={noPost} onChange={e => setNoPost(e.target.checked)} />ಪ್ರಸಾದ ಅಂಚೆಯಲ್ಲಿ ಬೇಡ (ದೇವಸ್ಥಾನದಲ್ಲೇ ಪಡೆಯುತ್ತೇನೆ)</label>
            </section>

            <section className="sec">
              <div className="st"><span className="n">3</span><h2>ಕಾಣಿಕೆ ಪಾವತಿ (UPI)</h2></div>
              <div className="card">
                {st && <UpiQr upi={st.upi_id} payee={st.upi_payee} amount={total} note={'Seva ' + (d.name || '').slice(0, 30)} />}
                <label className="f"><span>UPI ವಹಿವಾಟು ಸಂಖ್ಯೆ (UTR) <small>— ಪಾವತಿಯ ನಂತರ</small></span><input inputMode="numeric" value={utr} onChange={e => setUtr(e.target.value.slice(0, 40))} placeholder="12 ಅಂಕಿ" /></label>
              </div>
            </section>

            <section className="sec">
              <div className="st"><span className="n">4</span><h2>ಬುಕಿಂಗ್ ಕಳುಹಿಸಿ</h2></div>
              <div className="card">
                {err && <p className="err" role="alert">{err}</p>}
                <button className="btn gold full" style={{ fontSize: 18 }} disabled={busy} onClick={submit}>{busy ? 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…' : `ಬುಕಿಂಗ್ ದೃಢಪಡಿಸಿ · ${inr(total)}`}</button>
                <p className="note">ಬುಕಿಂಗ್ ಸಂಖ್ಯೆ ಇರುವ ತಾತ್ಕಾಲಿಕ ರಸೀದಿ ತಕ್ಷಣ ಸಿಗುತ್ತದೆ. ಪಾವತಿ ಪರಿಶೀಲಿಸಿದ ಮೇಲೆ ಅಧಿಕೃತ ರಸೀದಿ.</p>
              </div>
            </section>
          </>
        )}
        <p className="note" style={{ textAlign: 'center', margin: '28px 0 8px' }}>
          {st?.whatsapp && <>ಸಂಪರ್ಕ: WhatsApp +{st.whatsapp} · </>}{st?.email} · <Link to="/office">ಕಚೇರಿ</Link>
        </p>
      </main>
      {(!useEv || events.length > 0) && (
        <div className="bar"><div className="wrap narrow"><div><small>{chosen.length} ಸೇವೆ</small><br /><b>{inr(total)}</b></div><button className="btn gold" onClick={submit} disabled={busy}>ಬುಕಿಂಗ್ ದೃಢಪಡಿಸಿ</button></div></div>
      )}
    </>
  );
}
