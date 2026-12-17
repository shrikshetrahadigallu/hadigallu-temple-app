import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toBlob } from 'html-to-image';
import { sb, errMsg } from '../lib/supabase';
import { Booking, PAY, amountWords, fmtDate, fmtDateTime, inr, nakKn, rashiKn, rno } from '../lib/data';
import { useOffice } from './Shell';
import AnnualEnvelopes from '../components/AnnualEnvelopes';

export default function Receipt() {
  const { id } = useParams();
  const { settings, events } = useOffice();
  const [b, setB] = useState<Booking | null>(null);
  const [err, setErr] = useState('');
  const [paper, setPaper] = useState<'a5' | 'a4'>(() => (localStorage.getItem('rc_paper') as 'a5' | 'a4') || 'a5');
  const [msg, setMsg] = useState('');
  const [png, setPng] = useState<Blob | null>(null);
  const [pasteHint, setPasteHint] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sb.from('bookings').select('*').eq('id', id).single().then(({ data, error }) => (error ? setErr(errMsg(error)) : setB(data as Booking)));
  }, [id]);
  useEffect(() => { try { localStorage.setItem('rc_paper', paper); } catch { /* ignore */ } }, [paper]);
  // Make the receipt image ready in advance, so WhatsApp/share open instantly on tap
  // (phones only allow copy/share right after a tap).
  useEffect(() => {
    if (!b) return;
    let live = true;
    const t = setTimeout(async () => {
      try {
        await document.fonts?.ready;
        if (!ref.current) return;
        await Promise.all([...ref.current.querySelectorAll('img')].map(i => (i.complete ? Promise.resolve() : i.decode().catch(() => undefined))));
        const el = ref.current;
        // Copy only the receipt itself: drop the page-centring margin, otherwise the
        // picture comes out shifted right and cut off on wide screens (iPad/computer).
        const blob = await toBlob(el, {
          pixelRatio: 2, backgroundColor: '#ffffff',
          width: el.offsetWidth, height: el.offsetHeight,
          style: { margin: '0', transform: 'none', maxWidth: 'none' },
        });
        if (live && blob) setPng(blob);
      } catch { /* buttons fall back to screenshot advice */ }
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [b]);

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
      <div className="card noprint rc-act">
        <div className="rc-wa">
          <h3 className="wz-t">ಭಕ್ತರಿಗೆ WhatsApp ರಸೀದಿ</h3>
          {b.phone ? <p className="mut" style={{ margin: 0 }}>ನಿಮ್ಮ WhatsApp ನಿಂದ <b>{b.name}</b> ({b.phone}) ಅವರಿಗೆ ರಸೀದಿ ಚಿತ್ರ ಹೋಗುತ್ತದೆ.</p>
            : <p className="mut" style={{ margin: 0 }}>ಈ ಬುಕಿಂಗ್‌ನಲ್ಲಿ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಇಲ್ಲ — "ಚಿತ್ರ ಹಂಚಿ" ಒತ್ತಿ WhatsApp ನಲ್ಲಿ ಭಕ್ತರನ್ನು ಆರಿಸಿ.</p>}
          {b.phone && (
            <button type="button" className="btn wa full big" disabled={!png} onClick={() => {
              const url = `https://wa.me/91${b.phone}?text=${encodeURIComponent(waText)}`;
              let copied: Promise<void> | null = null;
              try {
                if (png && navigator.clipboard && 'ClipboardItem' in window) copied = navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
              } catch { copied = null; }
              window.open(url, '_blank', 'noopener');
              if (copied) {
                copied.then(() => { setPasteHint(true); setMsg(''); })
                  .catch(() => { setPasteHint(false); setMsg('ಚಿತ್ರ copy ಆಗಲಿಲ್ಲ — WhatsApp ಚಾಟ್ ತೆರೆದಿದೆ; ಕೆಳಗಿನ "ಚಿತ್ರ ಹಂಚಿ" ಬಳಸಿ ಚಿತ್ರ ಕಳುಹಿಸಿ.'); });
              } else setMsg('WhatsApp ಚಾಟ್ ತೆರೆದಿದೆ. ಚಿತ್ರಕ್ಕಾಗಿ ಕೆಳಗಿನ "ಚಿತ್ರ ಹಂಚಿ" ಒತ್ತಿ.');
            }}>
              <svg viewBox="0 0 24 24" aria-hidden="true" width="22" height="22" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.5-.3Z" /></svg>
              {png ? 'WhatsApp ನಲ್ಲಿ ರಸೀದಿ ಕಳುಹಿಸಿ' : 'ರಸೀದಿ ಚಿತ್ರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…'}
            </button>
          )}
          {pasteHint && (
            <ol className="rc-steps" role="status">
              <li>WhatsApp ನಲ್ಲಿ ಭಕ್ತರ ಚಾಟ್ ತೆರೆದಿದೆ — ಮೆಸೇಜ್ ಕಳುಹಿಸಿ.</li>
              <li>ಮೆಸೇಜ್ ಬಾಕ್ಸ್ ಅನ್ನು <b>ಒತ್ತಿ ಹಿಡಿದು Paste</b> ಮಾಡಿ — ರಸೀದಿ ಚಿತ್ರ ಬರುತ್ತದೆ.</li>
              <li><b>Send</b> ಒತ್ತಿ. ✓</li>
            </ol>
          )}
          <button type="button" className="btn ghost full" disabled={!png} onClick={async () => {
            if (!png) return;
            const file = new File([png], fileName, { type: 'image/png' });
            try {
              if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); setMsg(''); return; }
            } catch (e) { if ((e as Error).name === 'AbortError') return; }
            const a = document.createElement('a'); a.href = URL.createObjectURL(png); a.download = fileName; a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 4000);
            setMsg('ಚಿತ್ರ download ಆಯಿತು — WhatsApp ನಲ್ಲಿ 📎 ಒತ್ತಿ ಲಗತ್ತಿಸಿ.');
          }}>📤 ಚಿತ್ರ ಹಂಚಿ <small className="mut">(WhatsApp ಆರಿಸಿ)</small></button>
          {msg && <p className="note" role="status">{msg}</p>}
        </div>
        <div className="rc-print">
          <div className="seg">{(['a5', 'a4'] as const).map(p => <label key={p}><input type="radio" name="paper" checked={paper === p} onChange={() => setPaper(p)} />{p.toUpperCase()} ಪೇಪರ್</label>)}</div>
          <button className="btn" onClick={() => window.print()}>🖨 ಪ್ರಿಂಟ್</button>
        </div>
      </div>
      {b.status !== 'cancelled' && <AnnualEnvelopes b={b} />}
      <div className="rc" ref={ref}>
        {b.status === 'cancelled' && <div className="wm">ರದ್ದು</div>}
        <div className="rh"><div className="om lg-badge"><img src="/logo-256.png" alt="" width="256" height="256" decoding="sync" /></div><h2>{settings.temple_name}</h2><p>{settings.address}</p></div>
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

    </main>
  );
}
