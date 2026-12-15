import { RefObject, useMemo, useRef } from 'react';
import { todayIso } from '../lib/data';

export const WD = ['ಭಾನು', 'ಸೋಮ', 'ಮಂಗಳ', 'ಬುಧ', 'ಗುರು', 'ಶುಕ್ರ', 'ಶನಿ'];
export const MON = ['ಜನ', 'ಫೆಬ್ರ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿ', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗ', 'ಸೆಪ್ಟೆಂ', 'ಅಕ್ಟೋ', 'ನವೆಂ', 'ಡಿಸೆಂ'];
const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
function nextDays(n: number) {
  const out: { iso: string; d: Date }[] = [];
  const base = new Date(todayIso() + 'T00:00:00');
  for (let i = 0; i < n; i++) { const d = new Date(base); d.setDate(base.getDate() + i); out.push({ iso: iso(d), d }); }
  return out;
}

/** Numbered step bar (1 ✓ — 2 — 3) with a progress line. Earlier steps are clickable. */
export function Stepper({ steps, step, go, navRef }: { steps: string[]; step: number; go: (i: number) => void; navRef?: RefObject<HTMLElement | null> }) {
  return (
    <nav className="wz-steps" aria-label="ಹಂತಗಳು" ref={navRef as RefObject<HTMLElement>}>
      <ol>
        {steps.map((label, i) => {
          const state = i < step ? 'done' : i === step ? 'now' : 'todo';
          return (
            <li key={label} className={state}>
              <button type="button" disabled={i >= step} onClick={() => go(i)} aria-current={i === step ? 'step' : undefined}>
                <span className="dot">{i < step ? '✓' : i + 1}</span><span className="lb">{label}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="wz-prog" aria-hidden="true"><i style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
    </nav>
  );
}

export function DateChips({ value, onChange, allowPast }: { value: string; onChange: (v: string) => void; allowPast?: boolean }) {
  const days = useMemo(() => nextDays(14), []);
  const inList = days.some(x => x.iso === value);
  const pickRef = useRef<HTMLInputElement>(null);
  return (
    <div className="wz-dates" role="radiogroup" aria-label="ಸೇವೆಯ ದಿನಾಂಕ">
      {days.map(({ iso: v, d }, i) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className={'dt' + (value === v ? ' on' : '')} onClick={() => onChange(v)}>
          <small>{i === 0 ? 'ಇಂದು' : i === 1 ? 'ನಾಳೆ' : WD[d.getDay()]}</small>
          <b>{d.getDate()}</b>
          <small>{MON[d.getMonth()]}</small>
        </button>
      ))}
      <label className={'dt more' + (value && !inList ? ' on' : '')}>
        <small>{value && !inList ? WD[new Date(value + 'T00:00:00').getDay()] : 'ಬೇರೆ'}</small>
        <b>{value && !inList ? new Date(value + 'T00:00:00').getDate() : '📅'}</b>
        <small>{value && !inList ? MON[new Date(value + 'T00:00:00').getMonth()] : 'ದಿನ'}</small>
        <input ref={pickRef} type="date" min={allowPast ? undefined : todayIso()} value={value} aria-label="ಬೇರೆ ದಿನ ಆರಿಸಿ" onChange={e => onChange(e.target.value)}
          onClick={() => { try { pickRef.current?.showPicker(); } catch { /* older browsers open on tap */ } }} />
      </label>
    </div>
  );
}

