import type { Booking, Item } from './data';
import { addrLines } from './labels';

/**
 * Annual (ವಾರ್ಷಿಕ) pooja envelopes — 12 per seva, printed straight onto 7×4 inch envelopes
 * fed through the A4 tray of the Epson L3250. The layout copies the temple's Photoshop file
 * ("Pooje Adress default Navagraha and Satyanarayana", A4 @ 300 dpi): every number below is in
 * pixels of that 2480×3508 page.
 */

// ---------- which annual pooja ----------
export type Annual = { kind: 'full' | 'new'; side: string; item: Item };
export function annualPoojas(b: Pick<Booking, 'items'>): Annual[] {
  const out: Annual[] = [];
  for (const i of b.items) {
    const t = (i.name_kn || '') + ' ' + (i.name_en || '');
    if (!/ವಾರ್ಷಿಕ|annual|varshika/i.test(t)) continue;
    if (/ಅಮಾವಾಸ್ಯೆ|ನವಗ್ರಹ|amavas|navagraha/i.test(t)) out.push({ kind: 'new', side: 'ಶ್ರೀ ನವಗ್ರಹ ಪೂಜೆ ಪ್ರಸಾದ', item: i });
    else if (/ಹುಣ್ಣಿಮೆ|ಸತ್ಯನಾರಾಯಣ|hunnime|purnima|satyanarayana/i.test(t)) out.push({ kind: 'full', side: 'ಶ್ರೀ ಸತ್ಯನಾರಾಯಣ ಪೂಜೆ ಪ್ರಸಾದ', item: i });
  }
  return out;
}

// ---------- moon phases (Meeus, Astronomical Algorithms ch. 49) ----------
const D2R = Math.PI / 180;
/** Julian Ephemeris Day of the new moon (phase 0) or full moon (phase 0.5) for lunation k. */
function phaseJDE(k: number): number {
  const T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = (2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3) * D2R;
  const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * D2R;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * D2R;
  const Om = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * D2R;
  const s = Math.sin;
  const full = Math.abs(k % 1) > 0.25;
  const c = full
    ? [-0.40614, 0.17302 * E, 0.01614, 0.01043, 0.00734 * E, -0.00515 * E, 0.00209 * E * E, -0.00111, -0.00057, 0.00056 * E, -0.00042, 0.00042 * E, 0.00038 * E, -0.00024 * E, -0.00017]
    : [-0.40720, 0.17241 * E, 0.01608, 0.01039, 0.00739 * E, -0.00514 * E, 0.00208 * E * E, -0.00111, -0.00057, 0.00056 * E, -0.00042, 0.00042 * E, 0.00038 * E, -0.00024 * E, -0.00017];
  const a = [s(Mp), s(M), s(2 * Mp), s(2 * F), s(Mp - M), s(Mp + M), s(2 * M), s(Mp - 2 * F), s(Mp + 2 * F), s(2 * Mp + M), s(3 * Mp), s(M + 2 * F), s(M - 2 * F), s(2 * Mp - M), s(Om)];
  for (let i = 0; i < c.length; i++) jde += c[i] * a[i];
  return jde;
}
/** Date (in India time) of each new/full moon after `from`, `n` of them. */
export function nextMoons(kind: 'full' | 'new', from: Date, n = 12): Date[] {
  const jdFrom = from.getTime() / 86400000 + 2440587.5;
  let k = Math.floor((jdFrom - 2451550.09766) / 29.530588861) - 1 + (kind === 'full' ? 0.5 : 0);
  const out: Date[] = [];
  while (out.length < n) {
    const jde = phaseJDE(k); k += 1;
    const ms = (jde - 2440587.5) * 86400000 - 69_000; // ΔT ≈ 69 s
    if (ms <= from.getTime()) continue;
    const ist = new Date(ms + 5.5 * 3600000);              // shift to IST, read the UTC fields
    out.push(new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate())));
  }
  return out;
}
const MON = ['Jan', 'Feb', 'March', 'April', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
export const monYear = (d: Date) => `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
export const dmy = (d: Date) => `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}`;

// ---------- drawing (pixel values from the Photoshop file) ----------
const TO_COL = '#0f0047', FROM_COL = '#510f0f', SIDE_COL = '#9a9a9a';
export const FROM_LINES = ['ಶ್ರೀ ಅಭಯಲಕ್ಷ್ಮೀನೃಸಿಂಹ ದೇವಸ್ಥಾನ ಹಾದಿಗಲ್ಲು', 'ತೀರ್ಥಹಳ್ಳಿ ತಾ. ಶಿವಮೊಗ್ಗ ಜಿಲ್ಲೆ – 577 422'];
const PAGE_W = 2480, ENV_H = 1240;          // A4 width; only the top (envelope) part is drawn
const CX = 1240;
const SHIFT_UP = Math.round((10 / 25.4) * 300); // 1 cm at 300 dpi = 118 px
const NAME = { size: 67.6, base: 343 }, LINE = { size: 59, pitch: 104 };
const FROM1 = { size: 73.6, base: 926 }, FROM2 = { size: 65.3, gap: 100 }, FROM_AFTER_TO = 168;

let fontsReady: Promise<void> | null = null;
function loadFonts() {
  return fontsReady ??= (async () => {
    const f = [
      new FontFace('EnvAnek', 'url(/fonts/AnekKannada-Regular.ttf)', { weight: '400' }),
      new FontFace('EnvAnek', 'url(/fonts/AnekKannada-Bold.ttf)', { weight: '700' }),
      new FontFace('EnvOcr', 'url(/fonts/OCRA.ttf)'), // OCR-A, same design as the Photoshop file's OCR A Std
    ];
    await Promise.all(f.map(x => x.load().then(y => document.fonts.add(y))));
  })().catch(e => { fontsReady = null; throw e; });
}

export type EnvTo = Pick<Booking, 'name' | 'address' | 'pincode' | 'phone'>;
export function toLines(b: EnvTo): string[] {
  const ph = (b.phone || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  return [...addrLines(b), ...(ph ? ['ಮೊ : ' + ph] : [])];
}

/** One envelope as a canvas (2480 × 1240 px, 300 dpi). */
export async function drawEnvelope(to: EnvTo, side: string, endText: string): Promise<HTMLCanvasElement> {
  await loadFonts();
  const cv = document.createElement('canvas'); cv.width = PAGE_W; cv.height = ENV_H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, PAGE_W, ENV_H);
  // Everything sits 1 cm higher than the Photoshop file: on the 7×4 envelope the last line was getting cut.
  g.translate(0, -SHIFT_UP);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';

  // To — name, address lines, mobile
  const lines = toLines(to);
  let pitch = LINE.pitch, size = LINE.size;
  // Too many lines for the envelope? squeeze so "From" still fits above the 4-inch edge.
  const room = 1110 - FROM2.gap - FROM_AFTER_TO - NAME.base;
  if (lines.length * pitch > room) { const k = room / (lines.length * pitch); pitch *= k; size *= Math.max(k, 0.8); }
  g.fillStyle = TO_COL;
  g.font = `400 ${NAME.size}px EnvAnek`; g.fillText(to.name, CX, NAME.base, 1900);
  g.font = `400 ${size}px EnvAnek`;
  lines.forEach((l, i) => g.fillText(l, CX, NAME.base + pitch * (i + 1), 1900));
  const lastTo = NAME.base + pitch * lines.length;

  // From — the temple
  const f1 = Math.max(FROM1.base, lastTo + FROM_AFTER_TO);
  g.fillStyle = FROM_COL;
  g.font = `700 ${FROM1.size}px EnvAnek`; g.fillText(FROM_LINES[0], CX, f1, 2200);
  g.font = `700 ${FROM2.size}px EnvAnek`; g.fillText(FROM_LINES[1], CX, f1 + FROM2.gap, 2200);

  // Side tint, reading bottom → top: "ಶ್ರೀ … ಪೂಜೆ ಪ್ರಸಾದ    Sept 2027"
  g.save();
  g.translate(312, 867); g.rotate(-Math.PI / 2); g.fillStyle = SIDE_COL; g.textAlign = 'left';
  g.font = '400 36px EnvAnek';
  const kn = g.measureText(side);
  g.fillText(side, kn.actualBoundingBoxLeft, 3);
  g.font = '41.9px EnvOcr';
  const en = g.measureText(endText);
  g.fillText(endText, kn.actualBoundingBoxLeft + kn.actualBoundingBoxRight + 78 + en.actualBoundingBoxLeft, 1);
  g.restore();
  return cv;
}

/** PDF with one envelope per A4 page (print at "Actual size", envelope in the A4 tray). */
export async function envelopesPdf(pages: { to: EnvTo; side: string; endText: string; copies: number }[]): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  let first = true, n = 0;
  for (const p of pages) {
    const cv = await drawEnvelope(p.to, p.side, p.endText);
    const data = cv.toDataURL('image/png');
    const alias = 'env' + n++;
    for (let i = 0; i < p.copies; i++) {
      if (!first) pdf.addPage();
      first = false;
      pdf.addImage(data, 'PNG', 0, 0, 210, (210 * ENV_H) / PAGE_W, alias, 'FAST');
    }
  }
  return pdf.output('blob');
}
