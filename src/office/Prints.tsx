import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sb, errMsg } from '../lib/supabase';
import { Booking, PAY, STATUS, fmtDate, fmtDateTime, nakKn, rashiKn, rno } from '../lib/data';
import { useOffice } from './Shell';
import { Filter, fetchBookings, useDayChoice, useEventChoice } from './Register';
import { deliverPdf, sheetToPdf } from '../lib/pdf';

type View = 'sankalpa' | 'labels';

export default function Prints() {
  const { settings, events } = useOffice();
  const [ev, setEv] = useEventChoice();
  const [day, setDay] = useDayChoice();
  const useEv = settings.use_events;
  const [rows, setRows] = useState<Booking[]>([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [view, setView] = useState<View>('sankalpa');
  const [withPending, setWithPending] = useState(false);
  const [size, setSize] = useState(15);
  const [onlyUnsent, setOnlyUnsent] = useState(true);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<{ blob: Blob; name: string } | null>(null);
  const [making, setMaking] = useState(false);

  const load = useCallback(async () => {
    try { setRows(await fetchBookings(useEv ? ev : 'all', useEv ? '' : day)); setErr(''); } catch (x) { setErr(errMsg(x)); }
  }, [ev, day, useEv]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPdf(null); }, [view, ev, day, withPending, size, onlyUnsent, rows]);

  const event = useEv ? events.find(e => String(e.id) === ev) : undefined;
  const title = useEv ? (event ? `${event.name_kn}${event.event_date ? ' · ' + fmtDate(event.event_date) : ''}` : 'ಎಲ್ಲ ಉತ್ಸವಗಳು') : (day ? fmtDate(day) : 'ಎಲ್ಲ ದಿನಗಳು');
  const live = rows.filter(r => r.status === 'confirmed' || (withPending && r.status === 'pending'));

  // Sankalpa: group by seva, each family once per seva.
  const groups = useMemo(() => {
    const m = new Map<string, Booking[]>();
    live.forEach(b => b.items.forEach(i => { const k = i.name_kn; m.set(k, [...(m.get(k) || []), b]); }));
    return [...m.entries()].map(([k, list]) => [k, [...new Set(list)].sort((a, b) => a.name.localeCompare(b.name, 'kn'))] as const);
  }, [live]);
  const people = live.reduce((a, b) => a + 1 + b.family.length, 0);

  const labels = live.filter(b => b.prasada !== 'none' && b.address.trim() && (!onlyUnsent || b.prasada === 'post')).sort((a, b) => a.pincode.localeCompare(b.pincode));

  async function markSent() {
    const ids = labels.filter(b => b.prasada === 'post').map(b => b.id);
    if (!ids.length) return;
    const { error } = await sb.from('bookings').update({ prasada: 'sent' }).in('id', ids);
    if (error) setErr(errMsg(error)); else { setMsg(`${ids.length} ವಿಳಾಸಗಳನ್ನು "ಕಳುಹಿಸಲಾಗಿದೆ" ಎಂದು ಗುರುತಿಸಲಾಗಿದೆ.`); load(); }
  }

  function csv() {
    const q = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const head = ['Receipt No', 'Booking No', 'Status', 'Event', 'Seva date', 'Name', 'Gotra', 'Nakshatra', 'Rashi', 'Family', 'Sevas', 'Seva amount', 'Extra kanike', 'Total', 'Payment', 'UTR', 'Source', 'Phone', 'Address', 'Pincode', 'Prasada', 'Note', 'Booked on', 'Receipt on'];
    const evName = (id: number | null) => events.find(e => e.id === id)?.name_kn || '';
    const lines = [...rows].sort((a, b) => (a.receipt_no || 1e9) - (b.receipt_no || 1e9)).map(b => [
      rno(b.receipt_no), b.booking_no, STATUS[b.status], evName(b.event_id), b.seva_date || '', b.name, b.gotra, nakKn(b.nakshatra), rashiKn(b.rashi),
      b.family.map(m => [m.name, nakKn(m.nakshatra), rashiKn(m.rashi)].filter(Boolean).join(' ')).join('; '),
      b.items.map(i => `${i.name_kn} x${i.qty} = ${i.price * i.qty}`).join('; '), b.seva_total, b.extra, b.total, PAY[b.pay_mode], b.utr,
      b.source === 'online' ? 'Online' : 'Counter', b.phone, b.address, b.pincode, b.prasada, b.note, fmtDateTime(b.created_at), fmtDateTime(b.receipt_at),
    ].map(q).join(','));
    const blob = new Blob(['﻿' + [head.map(q).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `Seva-register-${event ? event.name_kn.replace(/\s+/g, '-') : day || 'all'}.csv`; a.click();
  }

  return (
    <main className="wrap page">
      <div className="noprint" style={{ display: 'grid', gap: 12 }}>
        <h1>ಸಂಕಲ್ಪ ಪಟ್ಟಿ · ಲೇಬಲ್ · Excel</h1>
        <div className="tools">
          <Filter ev={ev} setEv={setEv} day={day} setDay={setDay} />
          <div className="tabs" role="group" aria-label="ಯಾವುದು">
            <button aria-pressed={view === 'sankalpa'} onClick={() => setView('sankalpa')}>ಸಂಕಲ್ಪ ಪಟ್ಟಿ</button>
            <button aria-pressed={view === 'labels'} onClick={() => setView('labels')}>ಪ್ರಸಾದ ವಿಳಾಸ ಲೇಬಲ್</button>
          </div>
        </div>
        <div className="tools">
          <label className="chk"><input type="checkbox" checked={withPending} onChange={e => setWithPending(e.target.checked)} />ಪರಿಶೀಲನೆ ಬಾಕಿ ಇರುವವರನ್ನೂ ಸೇರಿಸಿ</label>
          {view === 'sankalpa' && <label className="chk">ಅಕ್ಷರ ಗಾತ್ರ <select className="in" style={{ width: 'auto' }} value={size} onChange={e => setSize(Number(e.target.value))}><option value={12}>ಸಣ್ಣ</option><option value={15}>ಮಧ್ಯಮ</option><option value={18}>ದೊಡ್ಡ</option><option value={22}>ತುಂಬಾ ದೊಡ್ಡ</option></select></label>}
          {view === 'labels' && <label className="chk"><input type="checkbox" checked={onlyUnsent} onChange={e => setOnlyUnsent(e.target.checked)} />ಇನ್ನೂ ಕಳುಹಿಸದವರು ಮಾತ್ರ</label>}
        </div>
        <div className="btns">
          <button className="btn" disabled={making} onClick={async () => {
            if (!sheetRef.current) return;
            setMaking(true); setErr(''); setMsg(''); setPdf(null);
            try {
              const blob = await sheetToPdf(sheetRef.current);
              const base = view === 'sankalpa' ? 'Sankalpa-patti' : 'Prasada-labels';
              const tag = (event ? event.name_kn : day || 'all').replace(/[^\p{L}\p{N}]+/gu, '-');
              const name = `${base}-${tag}.pdf`;
              setPdf({ blob, name });
              const r = await deliverPdf(blob, name);
              if (r === 'downloaded') setMsg('PDF ಸಿದ್ಧ. ತೆರೆಯದಿದ್ದರೆ ಕೆಳಗಿನ "📄 PDF ತೆರೆಯಿರಿ" ಒತ್ತಿ.');
            } catch (x) { setErr('PDF ಮಾಡಲು ಆಗಲಿಲ್ಲ: ' + errMsg(x)); }
            setMaking(false);
          }}>{making ? 'PDF ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : '📄 PDF'}</button>
          {pdf && <button className="btn ghost" onClick={() => deliverPdf(pdf.blob, pdf.name)}>📄 PDF ತೆರೆಯಿರಿ / ಹಂಚಿ</button>}
          <button className="btn ghost" onClick={() => window.print()}>🖨 ಪ್ರಿಂಟ್</button>
          {view === 'labels' && labels.some(b => b.prasada === 'post') && <button className="btn ghost" onClick={markSent}>✓ ಇವೆಲ್ಲ ಕಳುಹಿಸಲಾಗಿದೆ ಎಂದು ಗುರುತಿಸಿ</button>}
          <button className="btn ghost" onClick={csv}>⬇ Excel (CSV)</button>
        </div>
        <p className="note">"📄 PDF" ಒತ್ತಿದರೆ A4 PDF ಫೈಲ್ ಸಿದ್ಧವಾಗುತ್ತದೆ — iPad/phone ನಲ್ಲಿ "Save to Files", WhatsApp ಅಥವಾ Print ಆರಿಸಬಹುದು. ಲೇಬಲ್‌ಗಳು A4 ನಲ್ಲಿ ಎರಡು ಸಾಲಿನಲ್ಲಿ ಬರುತ್ತವೆ.</p>
        {err && <p className="err">{err}</p>}
        {msg && <p className="ok">{msg}</p>}
      </div>

      {view === 'sankalpa' ? (
        <div className="sheet" ref={sheetRef} style={{ fontSize: size }}>
          <div className="sh"><h2>{settings.temple_name}</h2><div>{title} — ಸಂಕಲ್ಪ ಪಟ್ಟಿ</div><small className="mut">{live.length} ಕುಟುಂಬ · {people} ಹೆಸರು</small></div>
          {!groups.length && <p className="mut">ಇನ್ನೂ ದೃಢಪಡಿಸಿದ ಸೇವೆಗಳಿಲ್ಲ.</p>}
          {groups.map(([seva, list]) => {
            let n = 0;
            return (
              <section key={seva}>
                <h3>{seva} <small className="mut">({list.length})</small></h3>
                <table><thead><tr><th>#</th><th>ಹೆಸರು</th><th>ಗೋತ್ರ</th><th>ನಕ್ಷತ್ರ</th><th>ರಾಶಿ</th></tr></thead>
                  <tbody>{list.flatMap(b => [
                    <tr key={b.id}><td className="no">{++n}</td><td><b>{b.name}</b>{b.receipt_no ? <small className="mut"> · {rno(b.receipt_no)}</small> : ''}</td><td>{b.gotra}</td><td>{nakKn(b.nakshatra)}</td><td>{rashiKn(b.rashi)}</td></tr>,
                    ...b.family.map((m, i) => <tr key={b.id + i} className="fm"><td className="no"></td><td>{m.name}</td><td>{b.gotra}</td><td>{nakKn(m.nakshatra)}</td><td>{rashiKn(m.rashi)}</td></tr>),
                  ])}</tbody></table>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="sheet" ref={sheetRef}>
          {!labels.length ? <p className="mut">ಕಳುಹಿಸಬೇಕಾದ ವಿಳಾಸಗಳಿಲ್ಲ.</p> : (
            <div className="labels">
              {labels.map(b => (
                <div className="lab" key={b.id}>
                  <div className="t">To:</div>
                  <b>{b.name}</b><br />
                  <span style={{ whiteSpace: 'pre-line' }}>{b.address}</span>{b.pincode ? ` - ${b.pincode}` : ''}<br />
                  {b.phone && <>M: {b.phone}</>}
                  <div className="fr">From: {settings.temple_name}, {settings.address}{settings.whatsapp ? ` · Ph: +${settings.whatsapp}` : ''}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
