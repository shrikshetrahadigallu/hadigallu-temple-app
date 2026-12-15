import { useEffect, useRef, useState } from 'react';
import { sb } from '../lib/supabase';
import QRCode from 'qrcode';
import { Group, Member, NAK, RASHI, Seva, inr, nakKn } from '../lib/data';

export type Devotee = {
  name: string; phone: string; gotra: string; nakshatra: string; rashi: string;
  family: Member[]; address: string; pincode: string;
};
export const emptyDevotee = (): Devotee => ({ name: '', phone: '', gotra: '', nakshatra: '', rashi: '', family: [], address: '', pincode: '' });

export function Pick({ list, value, onChange, id, label }: { list: [string, string][]; value: string; onChange: (v: string) => void; id?: string; label?: string }) {
  return (
    <select id={id} aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      <option value="">— ಆಯ್ಕೆ —</option>
      {list.map(([en, kn]) => <option key={en} value={en}>{kn}</option>)}
    </select>
  );
}

export function DevoteeFields({ d, set, office, lookup }: { d: Devotee; set: (d: Devotee) => void; office?: boolean; lookup?: boolean }) {
  const up = (k: keyof Devotee, v: unknown) => set({ ...d, [k]: v });
  const upM = (i: number, k: keyof Member, v: string) => set({ ...d, family: d.family.map((m, j) => (j === i ? { ...m, [k]: v } : m)) });
  const sug = useSuggest(lookup ? d : null);
  const pick = (x: Devotee) => { set({ ...x, phone: x.phone || d.phone, family: x.family || [] }); sug.close(); };
  const suggestProps = (field: 'name' | 'phone') => ({
    onFocus: () => sug.open(field),
    onBlur: () => setTimeout(() => sug.closeIf(field), 150),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (sug.field !== field || !sug.list.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); sug.move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sug.move(-1); }
      else if (e.key === 'Enter' && sug.hi >= 0) { e.preventDefault(); pick(sug.list[sug.hi]); }
      else if (e.key === 'Escape') sug.close();
    },
    'aria-autocomplete': 'list' as const,
  });
  return (
    <div className="card">
      <div className="f sug"><label htmlFor="dv-name">ಹೆಸರು *{lookup && <small> — ಹೆಸರು ಅಥವಾ ಮೊಬೈಲ್ ಟೈಪ್ ಮಾಡಿದರೆ ಹಿಂದೆ ಬಂದವರ ವಿವರ ಕಾಣುತ್ತದೆ</small>}</label>
        <input id="dv-name" value={d.name} onChange={e => up('name', e.target.value)} autoComplete={lookup ? 'off' : 'name'} maxLength={100} placeholder="ಉದಾ: ರಾಮಚಂದ್ರ ಭಟ್"
          {...(lookup ? suggestProps('name') : {})} />
        {lookup && sug.field === 'name' && <SugList s={sug} pick={pick} />}
      </div>
      <div className="row">
        <label className="f"><span>ನಕ್ಷತ್ರ <small>(ಐಚ್ಛಿಕ)</small></span><Pick list={NAK} value={d.nakshatra} onChange={v => up('nakshatra', v)} /></label>
        <label className="f"><span>ರಾಶಿ <small>(ಐಚ್ಛಿಕ)</small></span><Pick list={RASHI} value={d.rashi} onChange={v => up('rashi', v)} /></label>
        <label className="f"><span>ಗೋತ್ರ <small>(ಐಚ್ಛಿಕ)</small></span><input value={d.gotra} onChange={e => up('gotra', e.target.value)} maxLength={60} /></label>
      </div>
      <div className="f">
        <span>ಕುಟುಂಬ ಸದಸ್ಯರು (ಸಂಕಲ್ಪಕ್ಕೆ) <small>— ಐಚ್ಛಿಕ</small></span>
        <div className="fam">
          {d.family.map((m, i) => (
            <div className="famr" key={i}>
              <input className="in" value={m.name} placeholder="ಹೆಸರು" aria-label={`ಸದಸ್ಯ ${i + 1} ಹೆಸರು`} onChange={e => upM(i, 'name', e.target.value)} maxLength={100} />
              <Pick list={NAK} value={m.nakshatra} onChange={v => upM(i, 'nakshatra', v)} label={`ಸದಸ್ಯ ${i + 1} ನಕ್ಷತ್ರ`} />
              <Pick list={RASHI} value={m.rashi} onChange={v => upM(i, 'rashi', v)} label={`ಸದಸ್ಯ ${i + 1} ರಾಶಿ`} />
              <button type="button" aria-label="ತೆಗೆಯಿರಿ" onClick={() => set({ ...d, family: d.family.filter((_, j) => j !== i) })}>×</button>
            </div>
          ))}
        </div>
        <div><button type="button" className="btn ghost sm" onClick={() => set({ ...d, family: [...d.family, { name: '', nakshatra: '', rashi: '' }] })}>+ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ</button></div>
      </div>
      <div className="row">
        <div className="f sug"><label htmlFor="dv-phone">ಮೊಬೈಲ್ ಸಂಖ್ಯೆ {office ? <small>(ಐಚ್ಛಿಕ)</small> : '*'}</label>
          <input id="dv-phone" type="tel" inputMode="numeric" maxLength={10} value={d.phone} onChange={e => up('phone', e.target.value.replace(/\D/g, ''))} autoComplete={lookup ? 'off' : 'tel'} placeholder="10 ಅಂಕಿ"
            {...(lookup ? suggestProps('phone') : {})} />
          {lookup && sug.field === 'phone' && <SugList s={sug} pick={pick} />}
        </div>
        <label className="f"><span>ಪಿನ್ ಕೋಡ್</span><input inputMode="numeric" maxLength={6} value={d.pincode} onChange={e => up('pincode', e.target.value.replace(/\D/g, ''))} autoComplete="postal-code" /></label>
      </div>
      <label className="f"><span>{office ? 'ವಿಳಾಸ / ಊರು' : 'ಪ್ರಸಾದ ಕಳುಹಿಸಲು ವಿಳಾಸ *'}</span><textarea rows={2} value={d.address} onChange={e => up('address', e.target.value)} autoComplete="street-address" maxLength={500} placeholder="ಮನೆ, ಊರು, ತಾಲ್ಲೂಕು, ಜಿಲ್ಲೆ" /></label>
    </div>
  );
}

export type Qty = Record<number, number>;
export function SevaPicker({ sevas, qty, setQty, prices, setPrices }: {
  sevas: Seva[]; qty: Qty; setQty: (q: Qty) => void; prices?: Record<number, string>; setPrices?: (p: Record<number, string>) => void;
}) {
  if (!sevas.length) return <div className="empty">ಈ ಉತ್ಸವಕ್ಕೆ ಸೇವೆಗಳಿಲ್ಲ.</div>;
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  return (
    <div className="sv">
      {sevas.map(s => {
        const q = qty[s.id] || 0;
        const open = s.price === 0;
        const toggle = () => setQty({ ...qty, [s.id]: q ? 0 : 1 });
        return (
          <div key={s.id} className={'svr' + (q ? ' on' : '')} role="checkbox" aria-checked={q > 0} tabIndex={0}
            onClick={toggle} onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } }}>
            <div className="svl">
              <span className="tick" aria-hidden="true">{q ? '✓' : ''}</span>
              <div>
                <b>{s.name_kn}</b>
                <div>
                  {open && setPrices
                    ? <input className="in" style={{ maxWidth: 150, minHeight: 38, marginTop: 4 }} inputMode="numeric" placeholder="ಮೊತ್ತ ₹" aria-label={`${s.name_kn} ಮೊತ್ತ`}
                        onClick={stop} value={prices?.[s.id] || ''} onChange={e => setPrices({ ...(prices || {}), [s.id]: e.target.value.replace(/\D/g, '') })} />
                    : <span className="p">{inr(s.price)}</span>}
                </div>
              </div>
            </div>
            {q > 0 && (
              <div className="step" onClick={stop} title="ಎಷ್ಟು ಸೇವೆ">
                <button type="button" aria-label="ಕಡಿಮೆ" onClick={() => setQty({ ...qty, [s.id]: Math.max(0, q - 1) })}>−</button>
                <output aria-live="polite">{q}</output>
                <button type="button" aria-label="ಹೆಚ್ಚು" onClick={() => setQty({ ...qty, [s.id]: Math.min(50, q + 1) })}>+</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function GroupedSevaPicker(props: {
  sevas: Seva[]; groups: Group[]; qty: Qty; setQty: (q: Qty) => void; prices?: Record<number, string>; setPrices?: (p: Record<number, string>) => void;
}) {
  const gs = props.groups.filter(g => props.sevas.some(s => s.group_id === g.id));
  if (gs.length <= 1) return <SevaPicker {...props} />;
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {gs.map(g => (
        <div key={g.id} style={{ display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: 18, color: 'var(--mar)' }}>{g.name_kn}</h3>
          <SevaPicker {...props} sevas={props.sevas.filter(s => s.group_id === g.id)} />
        </div>
      ))}
    </div>
  );
}

export function UpiQr({ upi, payee, amount, note }: { upi: string; payee: string; amount: number; note: string }) {
  const [src, setSrc] = useState('');
  const link = `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(payee)}&am=${amount}.00&cu=INR&tn=${encodeURIComponent(note)}`;
  useEffect(() => {
    if (!amount || !upi) { setSrc(''); return; }
    QRCode.toDataURL(link, { width: 356, margin: 1, errorCorrectionLevel: 'M' }).then(setSrc).catch(() => setSrc(''));
  }, [link, amount, upi]);
  const [copied, setCopied] = useState(false);
  return (
    <div className="pay">
      <div className="qr">{src ? <img src={src} alt="UPI QR ಕೋಡ್" /> : <span className="note">ಸೇವೆ ಆಯ್ಕೆ ಮಾಡಿ</span>}</div>
      <div style={{ display: 'grid', gap: 10 }}>
        <div><div className="note">ಒಟ್ಟು ಕಾಣಿಕೆ</div><div className="tot">{inr(amount)}</div></div>
        {amount > 0 && <a className="btn" href={link}>UPI ಆಪ್‌ನಲ್ಲಿ ಪಾವತಿಸಿ</a>}
        <div className="btns" style={{ fontSize: 14, color: 'var(--mut)' }}>
          <span style={{ overflowWrap: 'anywhere' }}>UPI ID: <b>{upi}</b></span>
          <button type="button" className="btn ghost sm" onClick={async () => { try { await navigator.clipboard.writeText(upi); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ } }}>{copied ? 'Copied ✓' : 'Copy'}</button>
        </div>
        <p className="note">ಮೊಬೈಲ್‌ನಲ್ಲಿದ್ದರೆ ಬಟನ್ ಒತ್ತಿ; ಇಲ್ಲದಿದ್ದರೆ QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿ (PhonePe, GPay, Paytm, BHIM).</p>
      </div>
    </div>
  );
}

// ---- Returning-devotee suggestions (office only; reads the devotees table) ----
type Sug = { field: 'name' | 'phone' | null; list: Devotee[]; hi: number; open: (f: 'name' | 'phone') => void; close: () => void; closeIf: (f: 'name' | 'phone') => void; move: (n: number) => void };
function useSuggest(d: Devotee | null): Sug {
  const [field, setField] = useState<'name' | 'phone' | null>(null);
  const [list, setList] = useState<Devotee[]>([]);
  const [hi, setHi] = useState(-1);
  const seq = useRef(0);
  const q = !d || !field ? '' : field === 'name' ? d.name.trim() : d.phone;
  useEffect(() => {
    setHi(-1);
    const digits = /^\d+$/.test(q);
    if (!field || (digits ? q.length < 3 : q.length < 2)) { setList([]); return; }
    const my = ++seq.current;
    const t = setTimeout(async () => {
      let r = sb.from('devotees').select('name,phone,gotra,nakshatra,rashi,family,address,pincode').order('name').limit(8);
      if (digits) r = r.like('phone', `%${q}%`);
      else r = r.ilike('name', `%${q.replace(/[%_\\]/g, '')}%`);
      const { data } = await r;
      if (my !== seq.current) return;
      const rows = (data || []) as Devotee[];
      // hide the list once the fields already hold exactly this devotee
      setList(rows.filter(x => !(d && x.name === d.name && (x.phone || '') === (d.phone || '') && x.address === d.address)));
    }, 250);
    return () => clearTimeout(t);
  }, [field, q]); // eslint-disable-line react-hooks/exhaustive-deps
  return {
    field, list, hi,
    open: f => setField(f),
    close: () => { setField(null); setList([]); },
    closeIf: f => setField(cur => (cur === f ? null : cur)),
    move: n => setHi(h => (list.length ? (h + n + list.length) % list.length : -1)),
  };
}

function SugList({ s, pick }: { s: Sug; pick: (d: Devotee) => void }) {
  if (!s.list.length) return null;
  return (
    <ul className="sugl" role="listbox">
      {s.list.map((x, i) => (
        <li key={(x.phone || '') + x.name + i} role="option" aria-selected={i === s.hi} className={i === s.hi ? 'hi' : ''}
          onMouseDown={e => { e.preventDefault(); pick(x); }}>
          <b>{x.name}</b>{x.phone && <span> · {x.phone}</span>}
          <small>{[nakKn(x.nakshatra), x.address.split(/[,\n]/).filter(Boolean).slice(-2).join(', ').slice(0, 50)].filter(Boolean).join(' · ')}</small>
        </li>
      ))}
    </ul>
  );
}
