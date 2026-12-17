import { useEffect, useMemo, useState } from 'react';
import type { Booking } from '../lib/data';
import { errMsg } from '../lib/supabase';
import { annualPoojas, dmy, drawEnvelope, envelopesPdf, monYear, nextMoons } from '../lib/envelope';
import { deliverPdf } from '../lib/pdf';

/**
 * ವಾರ್ಷಿಕ ಪೂಜೆ — 12 envelopes per pooja, ready as soon as the seva is booked.
 * Start = first ಹುಣ್ಣಿಮೆ / ಅಮಾವಾಸ್ಯೆ after the booking; the side tint shows the month of the 12th pooja.
 */
export default function AnnualEnvelopes({ b, compact = false }: { b: Booking; compact?: boolean }) {
  const poojas = useMemo(() => annualPoojas(b), [b]);
  const from = new Date(b.receipt_at || b.created_at);
  const plans = useMemo(() => poojas.map(p => ({ p, dates: nextMoons(p.kind, from, 12) })), [poojas, b.receipt_at, b.created_at]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ends, setEnds] = useState<string[]>(() => plans.map(x => monYear(x.dates[11])));
  const [preview, setPreview] = useState<string[]>([]);
  const [busy, setBusy] = useState(-1);
  const [err, setErr] = useState('');
  const noAddr = !b.address.trim();

  useEffect(() => {
    if (compact) return;
    let live = true;
    const t = setTimeout(() => {
      Promise.all(plans.map((x, i) => drawEnvelope(b, x.p.side, ends[i] || '').then(c => c.toDataURL('image/png'))))
        .then(u => { if (live) setPreview(u); }).catch(() => undefined);
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [b, plans, ends, compact]);

  if (!poojas.length) return null;

  async function make(i: number | 'all') {
    setBusy(i === 'all' ? 99 : i); setErr('');
    try {
      const pick = i === 'all' ? plans.map((_, k) => k) : [i];
      const blob = await envelopesPdf(pick.map(k => ({ to: b, side: plans[k].p.side, endText: ends[k] || '', copies: 12 })));
      const who = b.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
      await deliverPdf(blob, `Lakote-${who || b.booking_no}.pdf`);
    } catch (x) { setErr('PDF ಮಾಡಲು ಆಗಲಿಲ್ಲ: ' + errMsg(x)); }
    setBusy(-1);
  }

  return (
    <section className={'card noprint env-card' + (compact ? ' compact' : '')}>
      {!compact && <h3 className="wz-t">📮 ವಾರ್ಷಿಕ ಪೂಜೆ — 12 ಲಕೋಟೆ</h3>}
      {noAddr && <p className="err">ಈ ಬುಕಿಂಗ್‌ನಲ್ಲಿ ವಿಳಾಸ ಇಲ್ಲ — ರಿಜಿಸ್ಟರ್‌ನಲ್ಲಿ "ತಿದ್ದಿ" ಒತ್ತಿ ವಿಳಾಸ ಸೇರಿಸಿ.</p>}
      {plans.map((x, i) => (
        <div className="env-row" key={i}>
          <div className="env-info">
            <b>{x.p.item.name_kn}</b>
            <div className="mut">ಮೊದಲ ಪೂಜೆ {dmy(x.dates[0])} · 12ನೇ ಪೂಜೆ {dmy(x.dates[11])} ({x.p.kind === 'full' ? 'ಹುಣ್ಣಿಮೆ' : 'ಅಮಾವಾಸ್ಯೆ'})</div>
            <label className="env-end">ಬದಿಯಲ್ಲಿ ಮುಕ್ತಾಯ: <input className="in" value={ends[i] || ''} onChange={e => setEnds(v => v.map((y, k) => (k === i ? e.target.value : y)))} aria-label="ಮುಕ್ತಾಯ ತಿಂಗಳು" /></label>
            {!compact && preview[i] && <img className="env-prev" src={preview[i]} alt="ಲಕೋಟೆ ಮಾದರಿ" />}
          </div>
          <button className="btn" disabled={busy >= 0 || noAddr} onClick={() => make(i)}>{busy === i ? 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : '📮 12 ಲಕೋಟೆ PDF'}</button>
        </div>
      ))}
      {plans.length > 1 && <button className="btn ghost" disabled={busy >= 0 || noAddr} onClick={() => make('all')}>{busy === 99 ? 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : `📮 ಎಲ್ಲ ${plans.length * 12} ಲಕೋಟೆ ಒಂದೇ PDF`}</button>}
      {err && <p className="err">{err}</p>}
      {!compact && <p className="note">7×4 ಇಂಚು ಲಕೋಟೆಯನ್ನು A4 ಟ್ರೇಯಲ್ಲಿ ಇಟ್ಟು ಪ್ರಿಂಟ್ ಮಾಡಿ. ಪ್ರಿಂಟ್ ಮಾಡುವಾಗ <b>Actual size / 100%</b> ಆರಿಸಿ ("Fit to page" ಬೇಡ) — ಆಗ Photoshop ಫೈಲ್‌ನ ಅದೇ ಜಾಗದಲ್ಲಿ ಬರುತ್ತದೆ.</p>}
    </section>
  );
}
