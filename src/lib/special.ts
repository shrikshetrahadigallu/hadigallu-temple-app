import type { TEvent } from './data';
import { nextMoons } from './envelope';

export type Special = { label: string; kind: 'sank' | 'full' | 'new' | 'event'; eventId?: number };

const isoLocal = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

/** Special days from today on: ಸಂಕ್ರಮಣ / other dated utsavas (from Settings), ಹುಣ್ಣಿಮೆ, ಅಮಾವಾಸ್ಯೆ. */
export function specialDays(events: TEvent[], fromIso: string, months = 3): Map<string, Special[]> {
  const m = new Map<string, Special[]>();
  const add = (d: string, s: Special) => m.set(d, [...(m.get(d) || []), s]);
  const until = new Date(fromIso + 'T00:00:00Z'); until.setUTCMonth(until.getUTCMonth() + months);
  const untilIso = isoLocal(until);
  for (const e of events) {
    if (!e.event_date || e.event_date < fromIso || e.event_date > untilIso) continue;
    add(e.event_date, { label: e.name_kn, kind: /ಸಂಕ್ರಮಣ/.test(e.name_kn) ? 'sank' : 'event', eventId: e.id });
  }
  const start = new Date(new Date(fromIso + 'T00:00:00+05:30').getTime() - 1000);
  for (const kind of ['full', 'new'] as const) {
    for (const d of nextMoons(kind, start, months + 1)) {
      const s = isoLocal(d);
      if (s <= untilIso) add(s, { label: kind === 'full' ? 'ಹುಣ್ಣಿಮೆ' : 'ಅಮಾವಾಸ್ಯೆ', kind });
    }
  }
  return m;
}

/** The utsava a date belongs to (so registers and sankalpa lists still group by ಸಂಕ್ರಮಣ). */
export const eventOnDate = (events: TEvent[], d: string) =>
  events.filter(e => e.event_date === d).sort((a, b) => Number(/ಸಂಕ್ರಮಣ/.test(b.name_kn)) - Number(/ಸಂಕ್ರಮಣ/.test(a.name_kn)))[0] || null;
