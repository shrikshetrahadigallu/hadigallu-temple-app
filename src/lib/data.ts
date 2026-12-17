export type Settings = {
  temple_name: string; address: string; upi_id: string; upi_payee: string; whatsapp: string; email: string; use_events: boolean;
};
export type Group = { id: number; code: string; name_kn: string; name_en: string; sort: number };
export type Seva = { id: number; group_id: number; name_kn: string; name_en: string; price: number; active: boolean; sort: number };
export type TEvent = { id: number; group_id: number; name_kn: string; event_date: string | null; booking_open: boolean; note: string };
export type Member = { name: string; nakshatra: string; rashi: string };
export type Item = { seva_id: number; name_kn: string; name_en: string; price: number; qty: number };
export type Booking = {
  id: string; booking_no: string; event_id: number | null; seva_date: string | null; devotee_id: string | null;
  name: string; phone: string; gotra: string; nakshatra: string; rashi: string; family: Member[];
  address: string; pincode: string; items: Item[]; seva_total: number; extra: number; total: number;
  source: 'online' | 'counter'; pay_mode: 'upi' | 'cash' | 'bank'; utr: string;
  status: 'pending' | 'confirmed' | 'cancelled'; receipt_no: number | null; receipt_at: string | null;
  prasada: 'post' | 'sent' | 'none'; note: string; cancel_note: string; created_at: string;
  prasada_given_at?: string | null;
  env_printed?: Record<string, { at: string; by?: string }>;
};
export type Profile = { id: string; full_name: string; email: string | null; role: 'admin' | 'staff'; active: boolean; perms: string[] };
/** Staff permissions (admin always has all). Keys match the database's has_perm(). */
export const PERMS: [string, string][] = [
  ['counter', 'ಕೌಂಟರ್ ರಸೀದಿ ನೀಡುವುದು'],
  ['register', 'ರಿಜಿಸ್ಟರ್ ನೋಡುವುದು'],
  ['confirm', 'ಆನ್‌ಲೈನ್ ಪಾವತಿ ದೃಢೀಕರಿಸಿ ರಸೀದಿ'],
  ['edit', 'ಬುಕಿಂಗ್ ವಿವರ ತಿದ್ದುವುದು'],
  ['cancel', 'ಬುಕಿಂಗ್ ರದ್ದು ಮಾಡುವುದು'],
  ['devotees', 'ಭಕ್ತರ ಪಟ್ಟಿ ನೋಡುವುದು/ತಿದ್ದುವುದು'],
  ['prints', 'ಸಂಕಲ್ಪ ಪಟ್ಟಿ · ಲೇಬಲ್'],
  ['prasada', 'ಪ್ರಸಾದ ಕೊಡುವುದು (ಪ್ರಸಾದ ಪಟ್ಟಿ)'],
];
export const DEFAULT_PERMS = ['counter', 'register', 'confirm', 'prints', 'devotees', 'prasada'];

/** [stored English key, Kannada label] — same keys as the old seva register */
export const NAK: [string, string][] = [["Ashwini","ಅಶ್ವಿನಿ"],["Bharani","ಭರಣಿ"],["Krittika","ಕೃತ್ತಿಕಾ"],["Rohini","ರೋಹಿಣಿ"],["Mrigashira","ಮೃಗಶಿರಾ"],["Ardra","ಆರ್ದ್ರಾ"],["Punarvasu","ಪುನರ್ವಸು"],["Pushya","ಪುಷ್ಯ"],["Ashlesha","ಆಶ್ಲೇಷ"],["Magha","ಮಘಾ"],["Purva Phalguni","ಪೂರ್ವ ಫಲ್ಗುಣಿ (ಹುಬ್ಬ)"],["Uttara Phalguni","ಉತ್ತರ ಫಲ್ಗುಣಿ (ಉತ್ತರೆ)"],["Hasta","ಹಸ್ತ"],["Chitra","ಚಿತ್ತಾ"],["Swati","ಸ್ವಾತಿ"],["Vishakha","ವಿಶಾಖ"],["Anuradha","ಅನುರಾಧ"],["Jyeshtha","ಜ್ಯೇಷ್ಠ"],["Moola","ಮೂಲ"],["Purvashadha","ಪೂರ್ವಾಷಾಢ"],["Uttarashadha","ಉತ್ತರಾಷಾಢ"],["Shravana","ಶ್ರವಣ"],["Dhanishtha","ಧನಿಷ್ಠ"],["Shatabhisha","ಶತಭಿಷ"],["Purva Bhadrapada","ಪೂರ್ವಾಭಾದ್ರ"],["Uttara Bhadrapada","ಉತ್ತರಾಭಾದ್ರ"],["Revati","ರೇವತಿ"]];
export const RASHI: [string, string][] = [["Mesha","ಮೇಷ"],["Vrishabha","ವೃಷಭ"],["Mithuna","ಮಿಥುನ"],["Karka","ಕರ್ಕಾಟಕ"],["Simha","ಸಿಂಹ"],["Kanya","ಕನ್ಯಾ"],["Tula","ತುಲಾ"],["Vrischika","ವೃಶ್ಚಿಕ"],["Dhanu","ಧನು"],["Makara","ಮಕರ"],["Kumbha","ಕುಂಭ"],["Meena","ಮೀನ"]];
export const nakKn = (v: string) => NAK.find(x => x[0] === v)?.[1] || v || '';
export const rashiKn = (v: string) => RASHI.find(x => x[0] === v)?.[1] || v || '';

export const PAY: Record<string, string> = { upi: 'UPI', cash: 'ನಗದು', bank: 'ಬ್ಯಾಂಕ್ / ಚೆಕ್' };
export const STATUS: Record<string, string> = { pending: 'ಪರಿಶೀಲನೆ ಬಾಕಿ', confirmed: 'ದೃಢಪಡಿಸಲಾಗಿದೆ', cancelled: 'ರದ್ದು' };

const MONTHS = ['ಜನವರಿ','ಫೆಬ್ರವರಿ','ಮಾರ್ಚ್','ಏಪ್ರಿಲ್','ಮೇ','ಜೂನ್','ಜುಲೈ','ಆಗಸ್ಟ್','ಸೆಪ್ಟೆಂಬರ್','ಅಕ್ಟೋಬರ್','ನವೆಂಬರ್','ಡಿಸೆಂಬರ್'];
const DAYS = ['ಭಾನುವಾರ','ಸೋಮವಾರ','ಮಂಗಳವಾರ','ಬುಧವಾರ','ಗುರುವಾರ','ಶುಕ್ರವಾರ','ಶನಿವಾರ'];

/** "2027-01-15" → "15 ಜನವರಿ 2027, ಶುಕ್ರವಾರ" (date-only strings read as local dates) */
export function fmtDate(iso: string | null | undefined, withDay = true): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${d} ${MONTHS[m - 1]} ${y}` + (withDay ? `, ${DAYS[dt.getDay()]}` : '');
}
export function fmtDateTime(ts: string | null | undefined): string {
  if (!ts) return '';
  const t = new Date(ts);
  const iso = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  return fmtDate(iso, false) + ' · ' + t.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}
export function todayIso(): string {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}
export const inr = (n: number | null | undefined) => '₹' + Number(n || 0).toLocaleString('en-IN');
export const rno = (n: number | null) => (n == null ? '' : String(n).padStart(4, '0'));

export function amountWords(n: number): string {
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (x: number) => (x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : ''));
  const three = (x: number) => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
  if (!n) return 'Zero';
  let s = '';
  const cr = Math.floor(n / 1e7), l = Math.floor(n / 1e5) % 100, th = Math.floor(n / 1e3) % 100, r = n % 1000;
  if (cr) s += three(cr) + ' Crore ';
  if (l) s += two(l) + ' Lakh ';
  if (th) s += two(th) + ' Thousand ';
  if (r) s += three(r);
  return 'Rupees ' + s.trim() + ' only';
}

export const ls = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
};

export const itemsText = (items: Item[]) => items.map(i => i.name_kn + (i.qty > 1 ? ` × ${i.qty}` : '')).join(', ');
