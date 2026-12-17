import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sb, errMsg } from '../lib/supabase';
import { Booking, PAY, STATUS, fmtDate, fmtDateTime, nakKn, rashiKn, rno } from '../lib/data';
import { useOffice } from './Shell';
import { Filter, fetchBookings, useDayChoice, useEventChoice } from './Register';
import { deliverFile, deliverPdf, nodesToPdf, sheetToPdf } from '../lib/pdf';
import { addrLines, fromLines, isAnnualOnly, labelsDocx } from '../lib/labels';
import AnnualQueue from '../components/AnnualQueue';
import SevaSummary, { sevaCsv, sevaTotals } from '../components/SevaSummary';
import '@fontsource/anek-kannada/kannada-400.css';
import '@fontsource/anek-kannada/kannada-600.css';
import '@fontsource/anek-kannada/kannada-700.css';
import '@fontsource/anek-kannada/latin-400.css';
import '@fontsource/anek-kannada/latin-700.css';

type View = 'sankalpa' | 'labels' | 'prasada' | 'seva';

export default function Prints() {
  const { settings, events, can, sevas, groups: sgroups } = useOffice();
  const [ev, setEv] = useEventChoice();
  const [day, setDay] = useDayChoice();
  const useEv = settings.use_events;
  const [rows, setRows] = useState<Booking[]>([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [view, setViewRaw] = useState<View>(() => {
    const v = sessionStorage.getItem('print_view') as View | null;
    if (v === 'prasada' || !can('prints')) return can('prasada') ? 'prasada' : 'sankalpa';
    return v || 'sankalpa';
  });
  const setView = (v: View) => { setViewRaw(v); try { sessionStorage.setItem('print_view', v); } catch { /* ignore */ } };
  const [pq, setPq] = useState('');
  const [pshow, setPshow] = useState<'due' | 'given' | 'all'>('due');
  const [busyId, setBusyId] = useState<string | null>(null);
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
  // Keep the prasada list in step when several people tick at the same time.
  useEffect(() => {
    if (view !== 'prasada') return;
    const t = setInterval(() => { if (!document.hidden) load(); }, 20000);
    return () => clearInterval(t);
  }, [view, load]);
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

  const labelsAll = live.filter(b => b.prasada !== 'none' && b.address.trim() && (!onlyUnsent || b.prasada === 'post')).sort((a, b) => a.pincode.localeCompare(b.pincode));
  // Annual (ವಾರ್ಷಿಕ) sevas get their own label design later — keep them out of these labels for now.
  const annualOut = labelsAll.filter(isAnnualOnly).length;
  const labels = labelsAll.filter(b => !isAnnualOnly(b));
  const from = fromLines(settings);
  const [wordBusy, setWordBusy] = useState(false);

  // Prasada collected at the temple (not by post)
  const prasadaAll = live.filter(b => b.prasada === 'none').sort((a, b) => a.name.localeCompare(b.name, 'kn'));
  const pGiven = prasadaAll.filter(b => b.prasada_given_at).length;
  const pt = pq.trim().toLowerCase();
  const prasadaList = prasadaAll.filter(b =>
    (pshow === 'all' || (pshow === 'given' ? !!b.prasada_given_at : !b.prasada_given_at)) &&
    (!pt || [b.name, b.phone, rno(b.receipt_no), b.booking_no, ...b.family.map(m => m.name)].join(' ').toLowerCase().includes(pt)));

  async function setGiven(b: Booking, given: boolean) {
    if (!given && !window.confirm(`${b.name} — "ಕೊಟ್ಟಿದೆ" ಗುರುತು ತೆಗೆಯಬೇಕೆ?`)) return;
    setBusyId(b.id);
    const prev = b.prasada_given_at;
    setRows(rs => rs.map(r => (r.id === b.id ? { ...r, prasada_given_at: given ? new Date().toISOString() : null } : r)));
    const { data, error } = await sb.rpc('set_prasada_given', { p_id: b.id, p_given: given });
    if (error) { setErr(errMsg(error)); setRows(rs => rs.map(r => (r.id === b.id ? { ...r, prasada_given_at: prev } : r))); }
    else setRows(rs => rs.map(r => (r.id === b.id ? { ...r, prasada_given_at: (data as string | null) } : r)));
    setBusyId(null);
  }
  const hhmm = (t: string) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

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
        <h1>ಪಟ್ಟಿಗಳು</h1>
        <div className="tools">
          <Filter ev={ev} setEv={setEv} day={day} setDay={setDay} />
          <div className="tabs" role="group" aria-label="ಯಾವುದು">
            {can('prints') && <button aria-pressed={view === 'sankalpa'} onClick={() => setView('sankalpa')}>ಸಂಕಲ್ಪ ಪಟ್ಟಿ</button>}
            {can('prasada') && <button aria-pressed={view === 'prasada'} onClick={() => setView('prasada')}>ಪ್ರಸಾದ ಪಟ್ಟಿ</button>}
            {can('prints') && <button aria-pressed={view === 'labels'} onClick={() => setView('labels')}>ಪ್ರಸಾದ ವಿಳಾಸ ಲೇಬಲ್</button>}
            {can('prints') && <button aria-pressed={view === 'seva'} onClick={() => setView('seva')}>ಸೇವಾವಾರು ಪಟ್ಟಿ</button>}
          </div>
        </div>
        <div className="tools">
          <label className="chk"><input type="checkbox" checked={withPending} onChange={e => setWithPending(e.target.checked)} />ಪರಿಶೀಲನೆ ಬಾಕಿ ಇರುವವರನ್ನೂ ಸೇರಿಸಿ</label>
          {view === 'sankalpa' && <label className="chk">ಅಕ್ಷರ ಗಾತ್ರ <select className="in" style={{ width: 'auto' }} value={size} onChange={e => setSize(Number(e.target.value))}><option value={12}>ಸಣ್ಣ</option><option value={15}>ಮಧ್ಯಮ</option><option value={18}>ದೊಡ್ಡ</option><option value={22}>ತುಂಬಾ ದೊಡ್ಡ</option></select></label>}
          {view === 'prasada' && <input className="in" type="search" style={{ maxWidth: 320 }} placeholder="ಹೆಸರು / ಮೊಬೈಲ್ / ರಸೀದಿ ಸಂ." value={pq} onChange={e => setPq(e.target.value)} aria-label="ಹುಡುಕಿ" />}
          {view === 'labels' && <label className="chk"><input type="checkbox" checked={onlyUnsent} onChange={e => setOnlyUnsent(e.target.checked)} />ಇನ್ನೂ ಕಳುಹಿಸದವರು ಮಾತ್ರ</label>}
        </div>
        <div className="btns">
          <button className="btn" disabled={making} onClick={async () => {
            if (!sheetRef.current) return;
            setMaking(true); setErr(''); setMsg(''); setPdf(null);
            try {
              const blob = view === 'labels'
                ? await nodesToPdf([...sheetRef.current.querySelectorAll<HTMLElement>('.lab2')])
                : await sheetToPdf(sheetRef.current);
              const base = view === 'sankalpa' ? 'Sankalpa-patti' : view === 'seva' ? 'Sevavaru-patti' : 'Prasada-labels';
              const tag = (event ? event.name_kn : day || 'all').replace(/[^\p{L}\p{N}]+/gu, '-');
              const name = `${base}-${tag}.pdf`;
              setPdf({ blob, name });
              const r = await deliverPdf(blob, name);
              if (r === 'downloaded') setMsg('PDF ಸಿದ್ಧ. ತೆರೆಯದಿದ್ದರೆ ಕೆಳಗಿನ "📄 PDF ತೆರೆಯಿರಿ" ಒತ್ತಿ.');
            } catch (x) { setErr('PDF ಮಾಡಲು ಆಗಲಿಲ್ಲ: ' + errMsg(x)); }
            setMaking(false);
          }}>{making ? 'PDF ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : '📄 PDF'}</button>
          {pdf && <button className="btn ghost" onClick={() => deliverPdf(pdf.blob, pdf.name)}>📄 PDF ತೆರೆಯಿರಿ / ಹಂಚಿ</button>}
          {view === 'labels' && labels.length > 0 && <button className="btn ghost" disabled={wordBusy} onClick={async () => {
            setWordBusy(true); setErr('');
            try {
              const tag = (event ? event.name_kn : day || 'all').replace(/[^\p{L}\p{N}]+/gu, '-');
              await deliverFile(await labelsDocx(labels, settings), `Prasada-labels-${tag}.docx`);
            } catch (x) { setErr('Word ಫೈಲ್ ಮಾಡಲು ಆಗಲಿಲ್ಲ: ' + errMsg(x)); }
            setWordBusy(false);
          }}>{wordBusy ? 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : '⬇ Word ಫೈಲ್'}</button>}
          <button className="btn ghost" onClick={() => window.print()}>🖨 ಪ್ರಿಂಟ್</button>
          {view === 'labels' && labels.some(b => b.prasada === 'post') && <button className="btn ghost" onClick={markSent}>✓ ಇವೆಲ್ಲ ಕಳುಹಿಸಲಾಗಿದೆ ಎಂದು ಗುರುತಿಸಿ</button>}
          {can('prints') && <button className="btn ghost" onClick={() => (view === 'seva' ? sevaCsv(sevaTotals(live, sevas, sgroups), `Sevavaru-${(event ? event.name_kn : day || 'all').replace(/[^\p{L}\p{N}]+/gu, '-')}.csv`) : csv())}>⬇ Excel (CSV)</button>}
        </div>
        <p className="note">{view === 'labels'
          ? <>ಲೇಬಲ್: ಒಂದು ಪುಟಕ್ಕೆ ಒಂದು ವಿಳಾಸ (ನವರಾತ್ರಿ ರಿಜಿಸ್ಟರ್‌ನ ಮಾದರಿ). "⬇ Word ಫೈಲ್" — Word ನಲ್ಲಿ ತೆರೆದು ಪ್ರಿಂಟ್; "📄 PDF" — iPad/phone ನಲ್ಲಿ. {annualOut > 0 && <b>ವಾರ್ಷಿಕ ಪೂಜೆಯ {annualOut} ವಿಳಾಸ ಇಲ್ಲಿ ಸೇರಿಲ್ಲ — ಅವುಗಳ 12 ಲಕೋಟೆ ಕೆಳಗೆ ಇವೆ.</b>}</>
          : <>"📄 PDF" ಒತ್ತಿದರೆ A4 PDF ಫೈಲ್ ಸಿದ್ಧವಾಗುತ್ತದೆ — iPad/phone ನಲ್ಲಿ "Save to Files", WhatsApp ಅಥವಾ Print ಆರಿಸಬಹುದು.</>}</p>
        {err && <p className="err">{err}</p>}
        {msg && <p className="ok">{msg}</p>}
      </div>

      {view === 'labels' && <AnnualQueue />}
      {view === 'prasada' ? (
        <>
          <div className="noprint pr-top">
            <div className="pr-prog" aria-label="ಪ್ರಸಾದ ಪ್ರಗತಿ">
              <div><b>{pGiven}</b> / {prasadaAll.length} ಕೊಟ್ಟಿದೆ</div>
              <div className="bar"><i style={{ width: prasadaAll.length ? `${(pGiven / prasadaAll.length) * 100}%` : '0' }} /></div>
            </div>
            <div className="tabs" role="group" aria-label="ತೋರಿಸು">
              <button aria-pressed={pshow === 'due'} onClick={() => setPshow('due')}>ಬಾಕಿ<i>{prasadaAll.length - pGiven}</i></button>
              <button aria-pressed={pshow === 'given'} onClick={() => setPshow('given')}>ಕೊಟ್ಟಿದೆ<i>{pGiven}</i></button>
              <button aria-pressed={pshow === 'all'} onClick={() => setPshow('all')}>ಎಲ್ಲ<i>{prasadaAll.length}</i></button>
            </div>
          </div>
          <div className="sheet pr-sheet" ref={sheetRef}>
            <div className="sh"><h2>{settings.temple_name}</h2><div>{title} — ಪ್ರಸಾದ ಪಟ್ಟಿ</div><small className="mut">{prasadaAll.length} ಕುಟುಂಬ · {pGiven} ಕೊಟ್ಟಿದೆ</small></div>
            {!prasadaList.length ? <p className="mut">{prasadaAll.length ? (pshow === 'due' ? 'ಎಲ್ಲರಿಗೂ ಪ್ರಸಾದ ಕೊಟ್ಟಾಗಿದೆ 🙏' : 'ಇಲ್ಲಿ ಯಾರೂ ಇಲ್ಲ.') : 'ದೇವಸ್ಥಾನದಲ್ಲಿ ಪ್ರಸಾದ ಪಡೆಯುವವರು ಇಲ್ಲ.'}</p> : (
              <table className="pr-tab">
                <thead><tr><th>#</th><th>ಹೆಸರು</th><th>ಸೇವೆ</th><th className="ph">ಮೊಬೈಲ್</th><th>ಪ್ರಸಾದ</th></tr></thead>
                <tbody>{prasadaList.map((b, i) => (
                  <tr key={b.id} className={b.prasada_given_at ? 'given' : ''}>
                    <td className="no">{i + 1}</td>
                    <td><b>{b.name}</b>{b.receipt_no ? <small className="mut"> · {rno(b.receipt_no)}</small> : ''}{b.family.length > 0 && <div className="mut fam-n">+ {b.family.map(m => m.name).join(', ')}</div>}</td>
                    <td>{b.items.map(it => it.name_kn + (it.qty > 1 ? ' × ' + it.qty : '')).join(', ')}</td>
                    <td className="ph">{b.phone}</td>
                    <td className="pr-cell">
                      <button type="button" className={'pr-btn' + (b.prasada_given_at ? ' on' : '')} disabled={busyId === b.id || !can('prasada')}
                        aria-pressed={!!b.prasada_given_at} onClick={() => setGiven(b, !b.prasada_given_at)}>
                        <span className="bx" aria-hidden="true">{b.prasada_given_at ? '✓' : ''}</span>
                        <span>{b.prasada_given_at ? <>ಕೊಟ್ಟಿದೆ<small>{hhmm(b.prasada_given_at)}</small></> : 'ಕೊಡಿ'}</span>
                      </button>
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </div>
        </>
      ) : view === 'seva' ? (
        <div className="sheet" ref={sheetRef}>
          <div className="sh"><h2>{settings.temple_name}</h2><div>{title} — ಸೇವಾವಾರು ಪಟ್ಟಿ</div></div>
          <SevaSummary rows={live} sevas={sevas} groups={sgroups} />
        </div>
      ) : view === 'sankalpa' ? (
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
            <div className="labels2">
              {labels.map(b => (
                <article className="lab2" key={b.id}>
                  <div className="lt">To :</div>
                  <div className="lc to">
                    <b>{b.name}</b>
                    {addrLines(b).map((l, i) => <div key={i}>{l}</div>)}
                    {b.phone && <div>M : {b.phone}</div>}
                  </div>
                  <div className="lt">From :</div>
                  <div className="lc fr">
                    <b>{from[0]}</b>
                    {from.slice(1).map((l, i) => <div key={i}>{l}</div>)}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
