import { useCallback, useEffect, useState } from 'react';
import { rno, type Booking } from '../lib/data';
import { sb, errMsg } from '../lib/supabase';
import { envelopesPdf } from '../lib/envelope';
import { deliverPdf } from '../lib/pdf';
import AnnualEnvelopes, { envPlans, isPrinted, markEnvPrinted } from './AnnualEnvelopes';

/** All confirmed annual-pooja bookings, whatever their date: what still needs envelopes printed. */
export async function fetchAnnual(): Promise<Booking[]> {
  const { data, error } = await sb.from('bookings').select('*').eq('status', 'confirmed').order('created_at', { ascending: false }).limit(3000);
  if (error) throw error;
  return (data as Booking[]).filter(b => envPlans(b).length);
}
export const pendingPoojas = (list: Booking[]) => list.reduce((n, b) => n + envPlans(b).filter(x => !isPrinted(b, x.p)).length, 0);

export default function AnnualQueue() {
  const [list, setList] = useState<Booking[]>([]);
  const [show, setShow] = useState<'due' | 'all'>('due');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const load = useCallback(() => fetchAnnual().then(setList).catch(x => setErr(errMsg(x))), []);
  useEffect(() => { load(); }, [load]);

  const due = list.filter(b => envPlans(b).some(x => !isPrinted(b, x.p)));
  const shown = show === 'due' ? due : list;
  const dueWithAddr = due.filter(b => b.address.trim());
  const nDue = pendingPoojas(dueWithAddr);

  async function printAll() {
    setBusy(true); setErr(''); setMsg('');
    try {
      const pages = dueWithAddr.flatMap(b => envPlans(b).filter(x => !isPrinted(b, x.p)).map(x => ({ to: b, side: x.p.side, endText: x.end, copies: 12 })));
      const r = await deliverPdf(await envelopesPdf(pages), `Lakote-baaki-${new Date().toISOString().slice(0, 10)}.pdf`);
      if (r !== 'cancelled') {
        for (const b of dueWithAddr) await markEnvPrinted(b.id, envPlans(b).filter(x => !isPrinted(b, x.p)).map(x => x.p.item.seva_id), true, b.env_printed || {});
        setMsg(`✓ ${nDue * 12} ಲಕೋಟೆ ಪ್ರಿಂಟ್ ಆಗಿದೆ ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ.`); await load();
      }
    } catch (x) { setErr('PDF ಮಾಡಲು ಆಗಲಿಲ್ಲ: ' + errMsg(x)); }
    setBusy(false);
  }

  return (
    <div className="noprint env-list">
      <div className="tools">
        <h3 className="add-h" style={{ margin: 0, marginRight: 'auto' }}>📮 ವಾರ್ಷಿಕ ಪೂಜೆ ಲಕೋಟೆ</h3>
        <div className="tabs" role="group" aria-label="ತೋರಿಸು">
          <button aria-pressed={show === 'due'} onClick={() => setShow('due')}>ಪ್ರಿಂಟ್ ಬಾಕಿ<i>{due.length}</i></button>
          <button aria-pressed={show === 'all'} onClick={() => setShow('all')}>ಎಲ್ಲ<i>{list.length}</i></button>
        </div>
      </div>
      {nDue > 1 && <button className="btn" disabled={busy} onClick={printAll}>{busy ? 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : `📮 ಬಾಕಿ ಇರುವ ಎಲ್ಲ ${nDue * 12} ಲಕೋಟೆ ಒಂದೇ PDF`}</button>}
      {err && <p className="err">{err}</p>}
      {msg && <p className="ok">{msg}</p>}
      {!shown.length ? <p className="mut">{show === 'due' ? 'ಎಲ್ಲ ಲಕೋಟೆಗಳು ಪ್ರಿಂಟ್ ಆಗಿವೆ. ✓' : 'ವಾರ್ಷಿಕ ಪೂಜೆ ಬುಕಿಂಗ್ ಇಲ್ಲ.'}</p> : shown.map(b => (
        <div key={b.id} className="env-item">
          <div className="env-who"><b>{b.name}</b> <small className="mut">{b.receipt_no ? 'ರಸೀದಿ ' + rno(b.receipt_no) : b.booking_no}</small></div>
          <AnnualEnvelopes b={b} compact onChanged={p => setList(l => l.map(x => (x.id === b.id ? { ...x, env_printed: p } : x)))} />
        </div>
      ))}
    </div>
  );
}
