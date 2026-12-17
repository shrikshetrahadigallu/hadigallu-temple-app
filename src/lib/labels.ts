import type { Booking, Settings } from './data';

/**
 * Prasada address labels in the temple's Navaratri-register format:
 * one address per page — "To :", name, address, mobile — then "From :" the temple (in Kannada).
 * Annual (ವಾರ್ಷಿಕ) sevas get a different label later, so they are kept out for now.
 */

export const isAnnualItem = (i: { name_kn?: string; name_en?: string }) =>
  /ವಾರ್ಷಿಕ/.test(i.name_kn || '') || /annual|varshika/i.test(i.name_en || '');
/** true when every seva in the booking is an annual one */
export const isAnnualOnly = (b: Booking) => b.items.length > 0 && b.items.every(isAnnualItem);

/** Address lines with the pincode as "– 577 422" on the last line (same as the register). */
export function addrLines(b: Pick<Booking, 'address' | 'pincode'>): string[] {
  let lines = String(b.address || '').split(/\n+/).map(x => x.trim().replace(/,\s*$/, '')).filter(Boolean);
  if (lines.length === 1 && lines[0].length > 42) {
    const parts = lines[0].split(/,\s*/); lines = []; let cur = '';
    parts.forEach(p => { if (cur && (cur + ', ' + p).length > 40) { lines.push(cur); cur = p; } else cur = cur ? cur + ', ' + p : p; });
    if (cur) lines.push(cur);
  }
  const pin = String(b.pincode || '').replace(/\D/g, '');
  if (pin.length === 6 && !lines.join(' ').replace(/\s/g, '').includes(pin)) {
    const f = pin.slice(0, 3) + ' ' + pin.slice(3);
    if (lines.length) lines[lines.length - 1] += ' – ' + f; else lines.push(f);
  }
  return lines;
}

/** Temple "From" lines in Kannada, from Settings (name, address without repeating the village, mobile). */
export function fromLines(s: Settings): string[] {
  const name = (s.temple_name || '').trim();
  let addr = (s.address || '').trim();
  // Drop leading address parts already in the temple name (e.g. "ಹಾದಿಗಲ್ಲು")
  const parts = addr.split(/,\s*/);
  while (parts.length > 1 && name.includes(parts[0].trim())) parts.shift();
  addr = parts.join(', ').replace(/\s*-\s*(\d{3})\s?(\d{3})\s*$/, ' – $1 $2');
  const ph = (s.whatsapp || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  return [name, addr, ph ? 'ಮೊ : ' + ph.slice(0, 5) + ' ' + ph.slice(5) : ''].filter(Boolean);
}

// ---------- Word (.docx) ----------
const xesc = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const KN = 'Anek Kannada';
function run(t: string, o: { b?: boolean; sz?: number } = {}) {
  return '<w:r><w:rPr><w:rFonts w:ascii="' + KN + '" w:hAnsi="' + KN + '" w:cs="' + KN + '" w:eastAsia="' + KN + '"/>' +
    (o.b ? '<w:b/><w:bCs/>' : '') + (o.sz ? '<w:sz w:val="' + o.sz + '"/><w:szCs w:val="' + o.sz + '"/>' : '') +
    '</w:rPr><w:t xml:space="preserve">' + xesc(t) + '</w:t></w:r>';
}
function para(t: string, o: { b?: boolean; sz?: number; center?: boolean; pageBreakBefore?: boolean } = {}) {
  return '<w:p><w:pPr>' + (o.pageBreakBefore ? '<w:pageBreakBefore/>' : '') + (o.center ? '<w:jc w:val="center"/>' : '') + '</w:pPr>' + (t ? run(t, o) : '') + '</w:p>';
}
/** Just what a label needs: works for a booking or a devotee from the ಭಕ್ತರು page. */
export type LabelTo = Pick<Booking, 'name' | 'address' | 'pincode' | 'phone'>;
function labelDocXml(rows: LabelTo[], from: string[]) {
  const body = rows.map((b, i) => [
    para('To :', { pageBreakBefore: i > 0, sz: 22 }),
    para(b.name, { center: true, b: true, sz: 28 }),
    ...addrLines(b).map(l => para(l, { center: true, sz: 28 })),
    ...(b.phone ? [para('M : ' + b.phone, { center: true, sz: 28 })] : []),
    para('From :', { sz: 22 }),
    para(from[0] || '', { center: true, b: true, sz: 30 }),
    ...from.slice(1).map(l => para(l, { center: true, sz: 24 })),
  ].join('')).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' +
    body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>';
}
/** Word obfuscated-font format (ECMA-376 §17.8.1): XOR the first 32 bytes with the reversed GUID bytes. */
function obfuscate(font: ArrayBuffer, guid: string): Uint8Array {
  const hex = guid.replace(/[{}-]/g, '');
  const key = new Uint8Array(16);
  for (let i = 0; i < 16; i++) key[i] = parseInt(hex.substr(30 - i * 2, 2), 16);
  const out = new Uint8Array(font.slice(0));
  for (let i = 0; i < 32; i++) out[i] ^= key[i % 16];
  return out;
}
const newGuid = () => '{' + crypto.randomUUID().toUpperCase() + '}';

export async function labelsDocx(rows: LabelTo[], s: Settings): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const z = new JSZip();
  // Embed Anek Kannada (Regular + Bold) so the labels look right on any computer, even without the font installed.
  let fonts: { reg: Uint8Array; bold: Uint8Array; kReg: string; kBold: string } | null = null;
  try {
    const [r, b] = await Promise.all(['/fonts/AnekKannada-Regular.ttf', '/fonts/AnekKannada-Bold.ttf'].map(u => fetch(u).then(x => { if (!x.ok) throw new Error(u); return x.arrayBuffer(); })));
    const kReg = newGuid(), kBold = newGuid();
    fonts = { reg: obfuscate(r, kReg), bold: obfuscate(b, kBold), kReg, kBold };
  } catch { fonts = null; /* still make the file; Word will use an installed Kannada font */ }

  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/></Relationships>');
  z.file('word/settings.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' + (fonts ? '<w:embedTrueTypeFonts/>' : '') + '<w:defaultTabStop w:val="720"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>');
  z.file('word/fontTable.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:font w:name="Anek Kannada"><w:charset w:val="00"/><w:family w:val="auto"/><w:pitch w:val="variable"/>' +
    (fonts ? '<w:embedRegular r:id="rId1" w:fontKey="' + fonts.kReg + '"/><w:embedBold r:id="rId2" w:fontKey="' + fonts.kBold + '"/>' : '') + '</w:font></w:fonts>');
  if (fonts) {
    z.file('word/_rels/fontTable.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/font1.odttf"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/font2.odttf"/></Relationships>');
    z.file('word/fonts/font1.odttf', fonts.reg);
    z.file('word/fonts/font2.odttf', fonts.bold);
  }
  z.file('word/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Anek Kannada" w:hAnsi="Anek Kannada" w:eastAsia="Anek Kannada" w:cs="Anek Kannada"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="kn-IN" w:bidi="kn-IN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="200" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>');
  z.file('word/document.xml', labelDocXml(rows, fromLines(s)));
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
