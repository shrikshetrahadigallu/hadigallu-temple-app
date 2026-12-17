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
function labelDocXml(rows: Booking[], from: string[]) {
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
export async function labelsDocx(rows: Booking[], s: Settings): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const z = new JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  z.file('word/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Anek Kannada" w:hAnsi="Anek Kannada" w:eastAsia="Anek Kannada" w:cs="Anek Kannada"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="kn-IN" w:bidi="kn-IN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="200" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>');
  z.file('word/document.xml', labelDocXml(rows, fromLines(s)));
  return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
