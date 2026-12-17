// Test-only stand-in for Supabase, used by vite.mock.config.ts for screenshots. Not shipped.
/* eslint-disable @typescript-eslint/no-explicit-any */
const now = new Date().toISOString();
const db: Record<string, any[]> = {
  settings: [{ id: 1, temple_name: 'ಶ್ರೀ ಅಭಯಲಕ್ಷ್ಮೀನೃಸಿಂಹ ದೇವಸ್ಥಾನ, ಹಾದಿಗಲ್ಲು', address: 'ಹಾದಿಗಲ್ಲು, ತೀರ್ಥಹಳ್ಳಿ ತಾಲೂಕು, ಶಿವಮೊಗ್ಗ ಜಿಲ್ಲೆ - 577 422', upi_id: '68901911017875@cnrb', upi_payee: 'SHRI ABHAYA LAKSHMINARASIMHA DEVASTHANA', whatsapp: '919663702615', email: 'shrikshetrahadigallu@gmail.com', use_events: false }],
  seva_groups: [{ id: 1, code: 'sank', name_kn: 'ಸಂಕ್ರಮಣ ಸೇವೆ', name_en: 'Sankramana', sort: 1 }, { id: 2, code: 'nav', name_kn: 'ನವರಾತ್ರಿ ಸೇವೆ', name_en: 'Navaratri', sort: 2 }, { id: 3, code: 'daily', name_kn: 'ಹೋಮ · ದೀಪ ನಮಸ್ಕಾರ', name_en: '', sort: 3 }],
  sevas: [
    { id: 1, group_id: 1, name_kn: 'ಶ್ರೀ ಭೂತರಾಜರ ಪೂಜೆ', name_en: 'Bhootarajara Pooje', price: 251, active: true, sort: 1 },
    { id: 2, group_id: 1, name_kn: 'ಸಂಕಲ್ಪ ಸಹಿತ ಶ್ರೀ ಭೂತರಾಜರ ಪೂಜೆ', name_en: '', price: 501, active: true, sort: 2 },
    { id: 3, group_id: 1, name_kn: 'ಅನ್ನ ಸಂತರ್ಪಣೆ ಕಾಣಿಕೆ', name_en: '', price: 1001, active: true, sort: 3 },
    { id: 4, group_id: 1, name_kn: 'ಸರ್ವ ಸೇವೆ', name_en: '', price: 501, active: true, sort: 4 },
    { id: 5, group_id: 3, name_kn: 'ಚಂಡಿಕಾ ಹೋಮ', name_en: '', price: 0, active: true, sort: 1 },
  ],
  events: [
    { id: 1, group_id: 1, name_kn: 'ಮಕರ ಸಂಕ್ರಮಣ', event_date: '2027-01-15', booking_open: true, note: '' },
    { id: 2, group_id: 1, name_kn: 'ಕುಂಭ ಸಂಕ್ರಮಣ', event_date: '2027-02-13', booking_open: true, note: '' },
    { id: 3, group_id: 3, name_kn: 'ಹೋಮ · ದೀಪ ನಮಸ್ಕಾರ (ದಿನಾಂಕ ಆಯ್ಕೆ)', event_date: null, booking_open: false, note: '' },
  ],
  profiles: [{ id: 'u1', full_name: 'ಶ್ರೀಹರಿ', email: 'admin@example.com', role: 'admin', active: true, perms: [], created_at: now }, { id: 'u2', full_name: 'ಗಣೇಶ', email: 'office@example.com', role: 'staff', active: true, perms: ['counter', 'register', 'prasada'], created_at: now }],
  devotees: [
    { name: 'ರಾಮಚಂದ್ರ ಭಟ್', phone: '9876543210', gotra: 'ಕಾಶ್ಯಪ', nakshatra: 'Rohini', rashi: 'Vrishabha', family: [{ name: 'ಲಕ್ಷ್ಮಿ', nakshatra: 'Anuradha', rashi: 'Vrischika' }], address: 'ಮನೆ 12, ಹಾದಿಗಲ್ಲು, ತೀರ್ಥಹಳ್ಳಿ', pincode: '577422' },
    { name: 'ರಾಮಕೃಷ್ಣ ಹೆಗಡೆ', phone: '9845098450', gotra: '', nakshatra: 'Magha', rashi: 'Simha', family: [], address: 'ಸಾಗರ ರಸ್ತೆ, ಶಿವಮೊಗ್ಗ', pincode: '577201' },
    { name: 'ಸುಬ್ರಹ್ಮಣ್ಯ ಹೆಗಡೆ', phone: '9845012345', gotra: 'ಭಾರದ್ವಾಜ', nakshatra: 'Magha', rashi: 'Simha', family: [], address: 'ಸಾಗರ ರಸ್ತೆ, ಶಿವಮೊಗ್ಗ', pincode: '577201' },
  ],
  bookings: [
    { id: 'b1', booking_no: 'HDG-261215-A1B2C', event_id: 1, seva_date: '2027-01-15', devotee_id: null, name: 'ರಾಮಚಂದ್ರ ಭಟ್', phone: '9876543210', gotra: 'ಕಾಶ್ಯಪ', nakshatra: 'Rohini', rashi: 'Vrishabha', family: [{ name: 'ಲಕ್ಷ್ಮಿ', nakshatra: 'Anuradha', rashi: 'Vrischika' }], address: 'ಮನೆ 12, ಹಾದಿಗಲ್ಲು, ತೀರ್ಥಹಳ್ಳಿ', pincode: '577422', items: [{ seva_id: 1, name_kn: 'ಶ್ರೀ ಭೂತರಾಜರ ಪೂಜೆ', name_en: '', price: 251, qty: 1 }, { seva_id: 3, name_kn: 'ಅನ್ನ ಸಂತರ್ಪಣೆ ಕಾಣಿಕೆ', name_en: '', price: 1001, qty: 1 }], seva_total: 1252, extra: 0, total: 1252, source: 'online', pay_mode: 'upi', utr: '412345678901', status: 'pending', receipt_no: null, receipt_at: null, prasada: 'none', note: '', cancel_note: '', created_at: now },
    { id: 'b2', booking_no: 'HDG-261214-Z9Y8X', event_id: 1, seva_date: '2027-01-15', devotee_id: null, name: 'ಸುಬ್ರಹ್ಮಣ್ಯ ಹೆಗಡೆ', phone: '9845012345', gotra: 'ಭಾರದ್ವಾಜ', nakshatra: 'Magha', rashi: 'Simha', family: [], address: 'ಸಾಗರ ರಸ್ತೆ, ಶಿವಮೊಗ್ಗ', pincode: '577201', items: [{ seva_id: 2, name_kn: 'ಸಂಕಲ್ಪ ಸಹಿತ ಶ್ರೀ ಭೂತರಾಜರ ಪೂಜೆ', name_en: '', price: 501, qty: 1 }], seva_total: 501, extra: 100, total: 601, source: 'online', pay_mode: 'upi', utr: '411122233344', status: 'confirmed', receipt_no: 1, receipt_at: now, prasada: 'post', note: '', cancel_note: '', created_at: now },
    { id: 'b3', booking_no: 'HDG-261214-Q1W2E', event_id: 1, seva_date: '2027-01-15', devotee_id: null, name: 'ಗಣಪತಿ ಜೋಯಿಸ್', phone: '', gotra: '', nakshatra: '', rashi: '', family: [], address: '', pincode: '', items: [{ seva_id: 1, name_kn: 'ಶ್ರೀ ಭೂತರಾಜರ ಪೂಜೆ', name_en: '', price: 251, qty: 2 }], seva_total: 502, extra: 0, total: 502, source: 'counter', pay_mode: 'cash', utr: '', status: 'confirmed', receipt_no: 2, receipt_at: now, prasada: 'none', note: '', cancel_note: '', created_at: now },
  ],
};

class Q {
  private rows: any[]; private one = 0; private mutate: any = null; private filters: ((r: any) => boolean)[] = [];
  constructor(private table: string) { this.rows = db[table] || []; }
  select() { return this; }
  eq(k: string, v: any) { this.filters.push(r => String(r[k]) === String(v)); return this; }
  neq(k: string, v: any) { this.filters.push(r => String(r[k]) !== String(v)); return this; }
  gt(k: string, v: any) { this.filters.push(r => r[k] > v); return this; }
  gte(k: string, v: any) { this.filters.push(r => r[k] != null && r[k] >= v); return this; }
  in(k: string, vs: any[]) { this.filters.push(r => vs.includes(r[k])); return this; }
  or() { return this; }
  like(k: string, v: string) { const t = v.replace(/%/g, ''); this.filters.push(r => String(r[k] || '').includes(t)); return this; }
  ilike(k: string, v: string) { const t = v.replace(/%/g, '').toLowerCase(); this.filters.push(r => String(r[k] || '').toLowerCase().includes(t)); return this; }
  order(k: string, o?: any) { const asc = o?.ascending !== false; this.rows = [...this.rows].sort((a, b) => ((a[k] ?? '') > (b[k] ?? '') ? 1 : -1) * (asc ? 1 : -1)); return this; }
  limit() { return this; }
  single() { this.one = 1; return this; }
  maybeSingle() { this.one = 2; return this; }
  update(p: any) { this.mutate = p; return this; }
  insert(p: any) { db[this.table].push({ id: Date.now(), ...p }); return this; }
  delete() { return this; }
  then(res: any) {
    let r = this.rows.filter(x => this.filters.every(f => f(x)));
    if (this.mutate) r.forEach(x => Object.assign(x, this.mutate));
    const data = this.one ? (r[0] ?? null) : r;
    return Promise.resolve({ data, error: this.one === 1 && !r[0] ? { message: 'not found' } : null }).then(res);
  }
}
const session = { user: { id: (window as any).__uid || 'u1', email: 'admin@example.com' } };
export const configured = true;
export const sb: any = {
  from: (t: string) => new Q(t),
  rpc: async (name: string) => {
    if (name === 'create_public_booking') return { data: [{ booking_no: 'HDG-261215-NEW01', total: 752 }], error: null };
    if (name === 'next_receipt_no') return { data: 3, error: null };
    if (name === 'confirm_booking') return { data: 3, error: null };
    if (name === 'delete_bookings') return { data: 2, error: null };
    if (name === 'set_env_printed') return { data: {}, error: null };
    if (name === 'set_prasada_given') return { data: new Date().toISOString(), error: null };
    return { data: 'b2', error: null };
  },
  auth: {
    getSession: async () => ({ data: { session: (window as any).__loggedIn ? { user: { id: (window as any).__uid || 'u1', email: 'x' } } : null } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signInWithPassword: async () => ({ error: null }), signOut: async () => ({}),
  },
};
export function errMsg(e: any) { return e?.message || String(e); }
