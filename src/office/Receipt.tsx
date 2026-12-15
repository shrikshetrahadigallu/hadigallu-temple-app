import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toPng } from 'html-to-image';
import { sb, errMsg } from '../lib/supabase';
import { Booking, PAY, amountWords, fmtDate, fmtDateTime, inr, nakKn, rashiKn, rno } from '../lib/data';
import { useOffice } from './Shell';

export default function Receipt() {
  const { id } = useParams();
  const { settings, events } = useOffice();
  const [b, setB] = useState<Booking | null>(null);
  const [err, setErr] = useState('');
  const [paper, setPaper] = useState<'a5' | 'a4'>(() => (localStorage.getItem('rc_paper') as 'a5' | 'a4') || 'a5');
  const [msg, setMsg] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sb.from('bookings').select('*').eq('id', id).single().then(({ data, error }) => (error ? setErr(errMsg(error)) : setB(data as Booking)));
  }, [id]);
  useEffect(() => { try { localStorage.setItem('rc_paper', paper); } catch { /* ignore */ } }, [paper]);

  if (err) return <main className="wrap narrow page"><p className="err">{err}</p></main>;
  if (!b) return <main className="wrap narrow page"><div className="empty">ಲೋಡ್ ಆಗುತ್ತಿದೆ…</div></main>;

  const ev = events.find(e => e.id === b.event_id);
  const official = b.status !== 'pending' && b.receipt_no != null;
  const title = official ? 'ಸೇವಾ ರಸೀದಿ' : 'ಸೇವಾ ಬುಕಿಂಗ್ (ತಾತ್ಕಾಲಿಕ — ಪಾವತಿ ಪರಿಶೀಲನೆ ಬಾಕಿ)';
  const fileName = `Raseedi-${official ? rno(b.receipt_no) : b.booking_no}.png`;
  const waText = [
    '🙏 ' + settings.temple_name,
    official ? `ಸೇವಾ ರಸೀದಿ ಸಂ. ${rno(b.receipt_no)}` : `ಬುಕಿಂಗ್ ${b.booking_no}`,
    [ev?.name_kn, b.seva_date && fmtDate(b.seva_date, false)].filter(Boolean).join(' · '),
    `ಸೇವಾರ್ಥಿ: ${b.name}`,
    ...b.items.map(i => `• ${i.name_kn}${i.qty > 1 ? ' × ' + i.qty : ''} – ${inr(i.price * i.qty)}`),
    ...(b.extra ? [`• ಹೆಚ್ಚುವರಿ ಕಾಣಿಕೆ – ${inr(b.extra)}`] : []),
    `ಒಟ್ಟು: ${inr(b.total)} (${PAY[b.pay_mode]})`,
    '', official ? 'ನಿಮ್ಮ ಸೇವೆ ದಾಖಲಾಗಿದೆ. ಧನ್ಯವಾದಗಳು.' : 'ಪಾವತಿ ಪರಿಶೀಲನೆಯ ನಂತರ ಅಧಿಕೃತ ರಸೀದಿ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.',
  ].join('\n');

  return (
    <main className="wrap page rcwrap">
      <style>{`@media print{@page{size:${paper === 'a5' ? 'A5' : 'A4'};margin:8mm}}`}</style>
      <div className="tools noprint">
        <Link className="btn ghost sm" to="/office">← ರಿಜಿಸ್ಟರ್</Link>
        <Link className="btn ghost sm" to="/office/new">+ ಇನ್ನೊಂದು ಕೌಂಟರ್ ಸೇವೆ</Link>
      </div>
      <div className="rc" ref={ref}>
        {b.status === 'cancelled' && <div className="wm">ರದ್ದು</div>}
        <div className="rh"><div className="om">ॐ</div><h2>{settings.temple_name}</h2><p>{settings.address}</p></div>
        <div className="rt">{title}</div>
        <div className="rb">
          <div className="rn"><span>{official ? `ರಸೀದಿ ಸಂ. ${rno(b.receipt_no)}` : `ಬುಕಿಂಗ್ ${b.booking_no}`}</span><span style={{ fontWeight: 400, fontSize: 14 }}>{fmtDateTime(official ? b.receipt_at : b.created_at)}</span></div>
          <dl>
            {ev && <><dt>ಉತ್ಸವ</dt><dd>{ev.name_kn}</dd></>}
            {b.seva_date && <><dt>ಸೇವೆಯ ದಿನ</dt><dd>{fmtDate(b.seva_date)}</dd></>}
            <dt>ಸೇವಾರ್ಥಿ</dt><dd>{b.name}</dd>
            {(b.nakshatra || b.rashi) && <><dt>ನಕ್ಷತ್ರ / ರಾಶಿ</dt><dd>{[nakKn(b.nakshatra), rashiKn(b.rashi)].filter(Boolean).join(' / ')}</dd></>}
            {b.gotra && <><dt>ಗೋತ್ರ</dt><dd>{b.gotra}</dd></>}
            {b.family.length > 0 && <><dt>ಕುಟುಂಬ</dt><dd>{b.family.map(m => m.name + (m.nakshatra ? ` (${nakKn(m.nakshatra)})` : '')).join(', ')}</dd></>}
            {b.phone && <><dt>ಮೊಬೈಲ್</dt><dd>{b.phone}</dd></>}
            {b.address && <><dt>ವಿಳಾಸ</dt><dd>{b.address}{b.pincode ? ' - ' + b.pincode : ''}</dd></>}
          </dl>
          <table>
            <thead><tr><th>ಸೇವೆ</th><th className="r">ಮೊತ್ತ</th></tr></thead>
            <tbody>
              {b.items.map((i, k) => <tr key={k}><td>{i.name_kn}{i.qty > 1 ? ` × ${i.qty} (${inr(i.price)})` : ''}</td><td className="r">{inr(i.price * i.qty)}</td></tr>)}
              {b.extra > 0 && <tr><td>ಹೆಚ್ಚುವರಿ ಕಾಣಿಕೆ</td><td className="r">{inr(b.extra)}</td></tr>}
            </tbody>
            <tfoot><tr><td>ಒಟ್ಟು</td><td className="r">{inr(b.total)}</td></tr></tfoot>
          </table>
          <div className="words">{amountWords(b.total)}</div>
          <div>ಪಾವತಿ: <b>{PAY[b.pay_mode]}</b>{b.utr ? ` · UTR ${b.utr}` : ''}{official && b.source === 'online' ? ` · ಬುಕಿಂಗ್ ${b.booking_no}` : ''}</div>
          {official && <div className="sign"><small>{b.source === 'online' ? 'ಆನ್‌ಲೈನ್ ಬುಕಿಂಗ್' : 'ಕೌಂಟರ್'}</small><span>ಸ್ವೀಕರಿಸಿದವರು</span></div>}
        </div>
        <div className="foot">ಶ್ರೀ ಅಭಯಲಕ್ಷ್ಮೀನೃಸಿಂಹ ದೇವರ ಕೃಪೆ ಸದಾ ಇರಲಿ</div>
      </div>

      <div className="card noprint" style={{ maxWidth: 560, margin: '0 auto', width: '100%' }}>
        <div className="seg">{(['a5', 'a4'] as const).map(p => <label key={p}><input type="radio" name="paper" checked={paper === p} onChange={() => setPaper(p)} />{p.toUpperCase()} ಪೇಪರ್</label>)}</div>
        <div className="btns">
          <button className="btn" onClick={() => window.print()}>🖨 ಪ್ರಿಂಟ್</button>
          <button className="btn ghost" onClick={async () => {
            if (!ref.current) return;
            try {
              const url = await toPng(ref.current, { pixelRatio: 2, backgroundColor: '#ffffff' });
              const a = document.createElement('a'); a.href = url; a.download = fileName; a.click();
              setMsg('ಚಿತ್ರ download ಆಯಿತು — WhatsApp ನಲ್ಲಿ ಲಗತ್ತಿಸಿ ಕಳುಹಿಸಬಹುದು.');
            } catch { setMsg('ಚಿತ್ರ ಮಾಡಲು ಆಗಲಿಲ್ಲ — ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ತೆಗೆಯಿರಿ.'); }
          }}>⬇ ಚಿತ್ರ (PNG)</button>
          {b.phone && <a className="btn wa" target="_blank" rel="noopener" href={`https://wa.me/91${b.phone}?text=${encodeURIComponent(waText)}`}>ಭಕ್ತರಿಗೆ WhatsApp</a>}
        </div>
        {msg && <p className="note">{msg}</p>}
      </div>
    </main>
  );
}
