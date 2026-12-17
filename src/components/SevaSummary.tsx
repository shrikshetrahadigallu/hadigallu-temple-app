import { useMemo } from 'react';
import { inr, type Booking, type Group, type Seva } from '../lib/data';

export type SevaRow = { key: string; name: string; group: string; gsort: number; sort: number; qty: number; bookings: number; people: number; amount: number };

/** Seva-wise totals (confirmed bookings only): how many of each seva, for how many people, how much. */
export function sevaTotals(rows: Booking[], sevas: Seva[], groups: Group[]): SevaRow[] {
  const m = new Map<string, SevaRow>();
  for (const b of rows) {
    if (b.status !== 'confirmed') continue;
    for (const it of b.items) {
      const s = sevas.find(x => x.id === it.seva_id);
      const g = groups.find(x => x.id === s?.group_id);
      const key = s ? 'id' + s.id : 'n' + it.name_kn;
      const r = m.get(key) || { key, name: s?.name_kn || it.name_kn, group: g?.name_kn || 'ಇತರೆ', gsort: g?.sort ?? 99, sort: s?.sort ?? 99, qty: 0, bookings: 0, people: 0, amount: 0 };
      r.qty += it.qty || 1; r.bookings += 1; r.people += 1 + (b.family?.length || 0); r.amount += (it.price || 0) * (it.qty || 1);
      m.set(key, r);
    }
  }
  return [...m.values()].sort((a, b) => a.gsort - b.gsort || a.sort - b.sort || b.qty - a.qty);
}

export function sevaCsv(list: SevaRow[], name: string) {
  const q = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const lines = [['ಗುಂಪು', 'ಸೇವೆ', 'ಸೇವೆಗಳ ಸಂಖ್ಯೆ', 'ಕುಟುಂಬ', 'ಹೆಸರುಗಳು', 'ಮೊತ್ತ'], ...list.map(r => [r.group, r.name, r.qty, r.bookings, r.people, r.amount])];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + lines.map(l => l.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click();
}

/** Table with a bar per seva, grouped by seva group. */
export default function SevaSummary({ rows, sevas, groups, title }: { rows: Booking[]; sevas: Seva[]; groups: Group[]; title?: string }) {
  const list = useMemo(() => sevaTotals(rows, sevas, groups), [rows, sevas, groups]);
  const max = Math.max(1, ...list.map(r => r.qty));
  const tot = list.reduce((a, r) => ({ qty: a.qty + r.qty, amount: a.amount + r.amount }), { qty: 0, amount: 0 });
  if (!list.length) return <p className="mut">ಈ ಅವಧಿಯಲ್ಲಿ ದೃಢಪಡಿಸಿದ ಸೇವೆಗಳಿಲ್ಲ.</p>;
  let lastG = '';
  return (
    <div className="ssum">
      {title && <div className="ssum-h"><b>{title}</b><span>{tot.qty} ಸೇವೆ · {inr(tot.amount)}</span></div>}
      <table className="ssum-t">
        <thead><tr><th>ಸೇವೆ</th><th className="r">ಸಂಖ್ಯೆ</th><th className="r hide-s">ಹೆಸರು</th><th className="r">ಮೊತ್ತ</th></tr></thead>
        <tbody>
          {list.map(r => {
            const gh = r.group !== lastG ? (lastG = r.group, <tr key={'g' + r.key} className="ssum-g"><td colSpan={4}>{r.group}</td></tr>) : null;
            return [gh, (
              <tr key={r.key}>
                <td><div className="ssum-n">{r.name}</div><div className="ssum-bar"><i style={{ width: (r.qty / max) * 100 + '%' }} /></div></td>
                <td className="r big">{r.qty}</td>
                <td className="r hide-s">{r.people}</td>
                <td className="r">{inr(r.amount)}</td>
              </tr>
            )];
          })}
        </tbody>
        <tfoot><tr><td>ಒಟ್ಟು</td><td className="r big">{tot.qty}</td><td className="r hide-s">{list.reduce((a, r) => a + r.people, 0)}</td><td className="r">{inr(tot.amount)}</td></tr></tfoot>
      </table>
    </div>
  );
}
