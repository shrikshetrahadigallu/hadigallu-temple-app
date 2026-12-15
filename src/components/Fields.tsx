import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Group, Member, NAK, RASHI, Seva, inr } from '../lib/data';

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

export function DevoteeFields({ d, set, office }: { d: Devotee; set: (d: Devotee) => void; office?: boolean }) {
  const up = (k: keyof Devotee, v: unknown) => set({ ...d, [k]: v });
  const upM = (i: number, k: keyof Member, v: string) => set({ ...d, family: d.family.map((m, j) => (j === i ? { ...m, [k]: v } : m)) });
  return (
    <div className="card">
      <label className="f"><span>ಹೆಸರು *</span><input value={d.name} onChange={e => up('name', e.target.value)} autoComplete="name" maxLength={100} placeholder="ಉದಾ: ರಾಮಚಂದ್ರ ಭಟ್" /></label>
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
        <label className="f"><span>ಮೊಬೈಲ್ ಸಂಖ್ಯೆ {office ? <small>(ಐಚ್ಛಿಕ)</small> : '*'}</span><input type="tel" inputMode="numeric" maxLength={10} value={d.phone} onChange={e => up('phone', e.target.value.replace(/\D/g, ''))} autoComplete="tel" placeholder="10 ಅಂಕಿ" /></label>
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
