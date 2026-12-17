import { useEffect, useMemo, useState } from 'react';
import { fmtDateTime, type Booking } from '../lib/data';
import { sb, errMsg } from '../lib/supabase';
import { annualPoojas, dmy, drawEnvelope, envelopesPdf, monYear, nextMoons, type Annual } from '../lib/envelope';
import { deliverPdf } from '../lib/pdf';

type Printed = Record<string, { at: string; by?: string }>;

/** Start dates and side text for each annual pooja of a booking. */
export function envPlans(b: Booking) {
  const from = new Date(b.receipt_at || b.created_at);
  return annualPoojas(b).map(p => { const dates = nextMoons(p.kind, from, 12); return { p, dates, end: monYear(dates[11]) }; });
}
export const isPrinted = (b: Booking, p: Annual) => !!(b.env_printed || {})[String(p.item.seva_id)];

/** Mark envelopes as printed (or not) in the database; returns the new map. */
export async function markEnvPrinted(id: string, sevaIds: number[], printed: boolean, before: Printed): Promise<Printed> {
  const { data, error } = await sb.rpc('set_env_printed', { p_id: id, p_seva_ids: sevaIds, p_printed: printed });
  if (error) throw error;
  if (data && typeof data === 'object' && Object.keys(data).length) return data as Printed;
  const next = { ...before };
  sevaIds.forEach(s => { if (printed) next[String(s)] = next[String(s)] || { at: new Date().toISOString() }; else delete next[String(s)]; });
  return next;
}

/**
 * ವಾರ್ಷಿಕ ಪೂಜೆ — 12 envelopes per pooja, ready as soon as the seva is booked.
 * Once a PDF is made the pooja is ticked "ಪ್ರಿಂಟ್ ಆಗಿದೆ", so nobody prints it twice by mistake.
 */
export default function AnnualEnvelopes({ b, compact = false, onChanged }: { b: Booking; compact?: boolean; onChanged?: (p: Printed) => void }) {
  const plans = useMemo(() => envPlans(b), [b]);
  const [ends, setEnds] = useState<string[]>(() => plans.map(x => x.end));
  const [printed, setPrinted] = useState<Printed>(b.env_printed || {});
  const [preview, setPreview] = useState<string[]>([]);
  const [busy, setBusy] = useState(-1);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const noAddr = !b.address.trim();
  useEffect(() => { setPrinted(b.env_printed || {}); }, [b.env_printed]);

  useEffect(() => {
    if (compact) return;
    let live = true;
    const t = setTimeout(() => {
      Promise.all(plans.map((x, i) => drawEnvelope(b, x.p.side, ends[i] || '').then(c => c.toDataURL('image/png'))))
        .then(u => { if (live) setPreview(u); }).catch(() => undefined);
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [b, plans, ends, compact]);

  if (!plans.length) return null;
  const done = (i: number) => printed[String(plans[i].p.item.seva_id)];

  async function setMark(idx: number[], on: boolean) {
    const next = await markEnvPrinted(b.id, idx.map(k => plans[k].p.item.seva_id), on, printed);
    setPrinted(next); onChanged?.(next);
  }

  async function make(i: number | 'all') {
    const pick = i === 'all' ? plans.map((_, k) => k) : [i];
    const again = pick.filter(done);
    if (again.length && !window.confirm(`${again.map(k => plans[k].p.item.name_kn).join(', ')} — ಈ ಲಕೋಟೆಗಳು ಈಗಾಗಲೇ ಪ್ರಿಂಟ್ ಆಗಿವೆ.\nಮತ್ತೆ ಪ್ರಿಂಟ್ ಮಾಡಬೇಕೆ?`)) return;
    setBusy(i === 'all' ? 99 : i); setErr(''); setMsg('');
    try {
      const blob = await envelopesPdf(pick.map(k => ({ to: b, side: plans[k].p.side, endText: ends[k] || '', copies: 12 })));
      const who = b.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
      const r = await deliverPdf(blob, `Lakote-${who || b.booking_no}.pdf`);
      if (r !== 'cancelled') { await setMark(pick, true); setMsg('✓ ಪ್ರಿಂಟ್ ಆಗಿದೆ ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ.'); }
    } catch (x) { setErr('PDF ಮಾಡಲು ಆಗಲಿಲ್ಲ: ' + errMsg(x)); }
    setBusy(-1);
  }

  return (
    <section className={'card noprint env-card' + (compact ? ' compact' : '')}>
      {!compact && <h3 className="wz-t">📮 ವಾರ್ಷಿಕ ಪೂಜೆ — 12 ಲಕೋಟೆ</h3>}
      {noAddr && <p className="err">ಈ ಬುಕಿಂಗ್‌ನಲ್ಲಿ ವಿಳಾಸ ಇಲ್ಲ — ರಿಜಿಸ್ಟರ್‌ನಲ್ಲಿ "ತಿದ್ದಿ" ಒತ್ತಿ ವಿಳಾಸ ಸೇರಿಸಿ.</p>}
      {plans.map((x, i) => {
        const d = done(i);
        return (
          <div className={'env-row' + (d ? ' done' : '')} key={i}>
            <div className="env-info">
              <b>{x.p.item.name_kn}</b>
              <div className="mut">ಮೊದಲ ಪೂಜೆ {dmy(x.dates[0])} · 12ನೇ ಪೂಜೆ {dmy(x.dates[11])} ({x.p.kind === 'full' ? 'ಹುಣ್ಣಿಮೆ' : 'ಅಮಾವಾಸ್ಯೆ'})</div>
              {d
                ? <div className="env-st on">✓ ಪ್ರಿಂಟ್ ಆಗಿದೆ · {fmtDateTime(d.at)} <button className="linkbtn" disabled={busy >= 0} onClick={async () => {
                    if (!window.confirm('"ಪ್ರಿಂಟ್ ಆಗಿದೆ" ಗುರುತು ತೆಗೆಯಬೇಕೆ?')) return;
                    try { await setMark([i], false); setMsg(''); } catch (e) { setErr(errMsg(e)); }
                  }}>ಗುರುತು ತೆಗೆ</button></div>
                : <div className="env-st">● ಇನ್ನೂ ಪ್ರಿಂಟ್ ಆಗಿಲ್ಲ</div>}
              {!d && <label className="env-end">ಬದಿಯಲ್ಲಿ ಮುಕ್ತಾಯ: <input className="in" value={ends[i] || ''} onChange={e => setEnds(v => v.map((y, k) => (k === i ? e.target.value : y)))} aria-label="ಮುಕ್ತಾಯ ತಿಂಗಳು" /></label>}
              {!compact && !d && preview[i] && <img className="env-prev" src={preview[i]} alt="ಲಕೋಟೆ ಮಾದರಿ" />}
            </div>
            <button className={'btn' + (d ? ' ghost' : '')} disabled={busy >= 0 || noAddr} onClick={() => make(i)}>
              {busy === i ? 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : d ? '↻ ಮತ್ತೆ ಪ್ರಿಂಟ್' : '📮 12 ಲಕೋಟೆ PDF'}</button>
          </div>
        );
      })}
      {plans.length > 1 && plans.some((_, i) => !done(i)) && <button className="btn ghost" disabled={busy >= 0 || noAddr} onClick={() => make('all')}>{busy === 99 ? 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : `📮 ಎಲ್ಲ ${plans.length * 12} ಲಕೋಟೆ ಒಂದೇ PDF`}</button>}
      {err && <p className="err">{err}</p>}
      {msg && <p className="ok">{msg}</p>}
      {!compact && <p className="note">7×4 ಇಂಚು ಲಕೋಟೆಯನ್ನು A4 ಟ್ರೇಯಲ್ಲಿ ಇಟ್ಟು ಪ್ರಿಂಟ್ ಮಾಡಿ. ಪ್ರಿಂಟ್ ಮಾಡುವಾಗ <b>Actual size / 100%</b> ಆರಿಸಿ ("Fit to page" ಬೇಡ). PDF ಮಾಡಿದ ತಕ್ಷಣ "✓ ಪ್ರಿಂಟ್ ಆಗಿದೆ" ಎಂದು ಗುರುತಾಗುತ್ತದೆ.</p>}
    </section>
  );
}
