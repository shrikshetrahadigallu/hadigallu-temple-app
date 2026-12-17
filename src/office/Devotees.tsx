import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { sb, errMsg } from '../lib/supabase';
import { Member, nakKn, rashiKn } from '../lib/data';
import { Devotee, DevoteeFields } from '../components/Fields';
import { useOffice } from './Shell';
import { LabelCard } from '../components/LabelCard';
import { fromLines, labelsDocx, LabelTo } from '../lib/labels';
import { deliverFile, deliverPdf, nodesToPdf } from '../lib/pdf';
import '@fontsource/anek-kannada/kannada-400.css';
import '@fontsource/anek-kannada/kannada-700.css';
import '@fontsource/anek-kannada/latin-400.css';
import '@fontsource/anek-kannada/latin-700.css';

type Row = Devotee & { id: string; updated_at: string };

export default function Devotees() {
  const { can, isAdmin } = useOffice();
  const [rows, setRows] = useState<Row[]>([]);
  const [q, setQ] = useState('');
  const [show, setShow] = useState<'all' | 'noaddr' | 'nophone'>('all');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Row | null>(null);
  const [labelFor, setLabelFor] = useState<LabelTo | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await sb.from('devotees').select('*').order('name').limit(5000);
    if (error) setErr(errMsg(error)); else { setRows(data as Row[]); setErr(''); }
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const t = q.trim().toLowerCase();
  const shown = rows.filter(r =>
    (show === 'all' || (show === 'noaddr' ? !r.address.trim() : !r.phone)) &&
    (!t || [r.name, r.phone, r.address, r.pincode, r.gotra, ...(r.family || []).map((m: Member) => m.name)].join(' ').toLowerCase().includes(t)));

  function csv() {
    const qv = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const head = ['Name', 'Phone', 'Gotra', 'Nakshatra', 'Rashi', 'Family', 'Address', 'Pincode'];
    const lines = shown.map(r => [r.name, r.phone, r.gotra, nakKn(r.nakshatra), rashiKn(r.rashi),
      (r.family || []).map(m => [m.name, nakKn(m.nakshatra), rashiKn(m.rashi)].filter(Boolean).join(' ')).join('; '), r.address, r.pincode].map(qv).join(','));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + [head.map(qv).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'Bhaktara-patti.csv'; a.click();
  }

  return (
    <main className="wrap page">
      <div className="tools"><h1 style={{ marginRight: 'auto' }}>ಭಕ್ತರ ಪಟ್ಟಿ</h1><button className="btn ghost sm" onClick={csv}>⬇ Excel (CSV)</button></div>
      <div className="tools">
        <input className="in" type="search" placeholder="ಹೆಸರು / ಮೊಬೈಲ್ / ಊರು / ಪಿನ್" value={q} onChange={e => setQ(e.target.value)} aria-label="ಹುಡುಕಿ" />
        <div className="tabs">
          <button aria-pressed={show === 'all'} onClick={() => setShow('all')}>ಎಲ್ಲರೂ<i>{rows.length}</i></button>
          <button aria-pressed={show === 'noaddr'} onClick={() => setShow('noaddr')}>ವಿಳಾಸ ಇಲ್ಲ<i>{rows.filter(r => !r.address.trim()).length}</i></button>
          <button aria-pressed={show === 'nophone'} onClick={() => setShow('nophone')}>ಫೋನ್ ಇಲ್ಲ<i>{rows.filter(r => !r.phone).length}</i></button>
        </div>
      </div>
      {err && <p className="err">{err}</p>}
      {loading ? <div className="empty">ಲೋಡ್ ಆಗುತ್ತಿದೆ…</div> : !shown.length ? <div className="empty">ಯಾರೂ ಸಿಗಲಿಲ್ಲ.</div> : (
        <div className="list">
          {shown.map(r => (
            <article key={r.id} className="bk">
              <div>
                <div className="nm">{r.name}</div>
                <div className="meta">{[nakKn(r.nakshatra), rashiKn(r.rashi), r.gotra && r.gotra + ' ಗೋತ್ರ', r.phone].filter(Boolean).join(' · ') || '—'}</div>
                {r.family?.length > 0 && <div className="meta">ಕುಟುಂಬ: {r.family.map(m => m.name + (m.nakshatra ? ` (${nakKn(m.nakshatra)})` : '')).join(', ')}</div>}
                <div className="meta" style={{ whiteSpace: 'pre-line', color: 'var(--ink)' }}>{r.address || <span style={{ color: 'var(--red)' }}>ವಿಳಾಸ ಇಲ್ಲ</span>}{r.pincode ? ' - ' + r.pincode : ''}</div>
              </div>
              <div />
              <div className="acts">
                <button className="btn ghost sm" onClick={() => setEditing(r)}>ವಿವರ ತಿದ್ದಿ</button>
                {r.phone && can('counter') && <Link className="btn sm" to={`/office/new?phone=${r.phone}`}>+ ಕೌಂಟರ್ ಸೇವೆ</Link>}
                <button className="btn ghost sm" disabled={!r.address.trim()} title={r.address.trim() ? '' : 'ವಿಳಾಸ ಇಲ್ಲ'}
                  onClick={() => setLabelFor({ name: r.name, address: r.address, pincode: r.pincode, phone: r.phone || '' })}>🏷 ಲೇಬಲ್</button>
              </div>
            </article>
          ))}
        </div>
      )}
      {editing && <EditDev admin={isAdmin} r={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); load(); }}
        onLabel={d => setLabelFor(d)} />}
      {labelFor && <LabelDlg to={labelFor} onClose={() => setLabelFor(null)} />}
    </main>
  );
}

function EditDev({ r, admin, onClose, onDone, onLabel }: { r: Row; admin: boolean; onClose: () => void; onDone: () => void; onLabel: (d: LabelTo) => void }) {
  const [d, setD] = useState<Devotee>({ name: r.name, phone: r.phone || '', gotra: r.gotra, nakshatra: r.nakshatra, rashi: r.rashi, family: r.family || [], address: r.address, pincode: r.pincode });
  const [err, setErr] = useState('');
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-label="ಭಕ್ತರ ವಿವರ" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dlg" style={{ maxWidth: 680 }}>
        <h2>ಭಕ್ತರ ವಿವರ ತಿದ್ದಿ</h2>
        <DevoteeFields d={d} set={setD} office />
        {err && <p className="err">{err}</p>}
        <div className="btns">
          <button className="btn" onClick={async () => {
            if (!d.name.trim()) { setErr('ಹೆಸರು ಬೇಕು'); return; }
            if (d.phone && !/^[6-9]\d{9}$/.test(d.phone)) { setErr('ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಸರಿಯಿಲ್ಲ'); return; }
            const { error } = await sb.from('devotees').update({
              name: d.name.trim(), phone: d.phone || null, gotra: d.gotra.trim(), nakshatra: d.nakshatra, rashi: d.rashi,
              family: d.family.filter(m => m.name.trim()), address: d.address.trim(), pincode: d.pincode, updated_at: new Date().toISOString(),
            }).eq('id', r.id);
            if (error) setErr(/duplicate/.test(error.message) ? 'ಈ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಇನ್ನೊಬ್ಬ ಭಕ್ತರಿಗೆ ಈಗಾಗಲೇ ಇದೆ.' : errMsg(error)); else onDone();
          }}>ಉಳಿಸಿ</button>
          <button className="btn ghost" onClick={onClose}>ಹಿಂದೆ</button>
          <button className="btn ghost" disabled={!d.address.trim()} title={d.address.trim() ? '' : 'ವಿಳಾಸ ಇಲ್ಲ'}
            onClick={() => onLabel({ name: d.name.trim(), address: d.address, pincode: d.pincode, phone: d.phone })}>🏷 ಲೇಬಲ್</button>
          {admin && <button className="btn ghost del" style={{ marginLeft: 'auto' }} onClick={async () => {
            if (!window.confirm(`"${r.name}" ಅವರನ್ನು ಭಕ್ತರ ಪಟ್ಟಿಯಿಂದ ಅಳಿಸಬೇಕೆ?\n(ಅವರ ಹಳೆಯ ರಸೀದಿಗಳು ಹಾಗೆಯೇ ಉಳಿಯುತ್ತವೆ.)`)) return;
            const { error } = await sb.rpc('delete_devotee', { p_id: r.id });
            if (error) setErr(errMsg(error)); else onDone();
          }}>🗑 ಪಟ್ಟಿಯಿಂದ ಅಳಿಸಿ</button>}
        </div>
      </div>
    </div>
  );
}

/** One devotee's prasada label: PDF / Word / print — same design as the ಪಟ್ಟಿಗಳು → ಲೇಬಲ್ page. */
function LabelDlg({ to, onClose }: { to: LabelTo; onClose: () => void }) {
  const { settings } = useOffice();
  const ref = useRef<HTMLElement>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const from = fromLines(settings);
  const base = 'Label-' + (to.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'bhakta');
  useEffect(() => () => document.body.classList.remove('print-one'), []);
  async function act(kind: 'pdf' | 'word') {
    setBusy(kind); setErr('');
    try {
      if (kind === 'pdf') { if (ref.current) await deliverPdf(await nodesToPdf([ref.current]), base + '.pdf'); }
      else await deliverFile(await labelsDocx([to], settings), base + '.docx');
    } catch (x) { setErr((kind === 'pdf' ? 'PDF' : 'Word ಫೈಲ್') + ' ಮಾಡಲು ಆಗಲಿಲ್ಲ: ' + errMsg(x)); }
    setBusy('');
  }
  return (
    <div className="ov" role="dialog" aria-modal="true" aria-label="ಪ್ರಸಾದ ಲೇಬಲ್" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="dlg" style={{ maxWidth: 560 }}>
        <h2>ಪ್ರಸಾದ ವಿಳಾಸ ಲೇಬಲ್</h2>
        <div className="print-one-area"><LabelCard ref={ref} to={to} from={from} /></div>
        {err && <p className="err">{err}</p>}
        <div className="btns">
          <button className="btn" disabled={!!busy} onClick={() => act('pdf')}>{busy === 'pdf' ? 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : '📄 PDF'}</button>
          <button className="btn ghost" disabled={!!busy} onClick={() => act('word')}>{busy === 'word' ? 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ…' : '⬇ Word ಫೈಲ್'}</button>
          <button className="btn ghost" onClick={() => {
            document.body.classList.add('print-one');
            window.addEventListener('afterprint', () => document.body.classList.remove('print-one'), { once: true });
            window.print();
          }}>🖨 ಪ್ರಿಂಟ್</button>
          <button className="btn ghost" onClick={onClose}>ಹಿಂದೆ</button>
        </div>
      </div>
    </div>
  );
}
