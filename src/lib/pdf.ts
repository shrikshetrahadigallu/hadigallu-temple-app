import { toCanvas, getFontEmbedCSS } from 'html-to-image';

/**
 * Turn a printable sheet (sankalpa list, labels) into a real A4 PDF file.
 * Works on iPad/phones where the browser's "Print → Save as PDF" is missing or unreliable.
 * Pages are split only between rows/blocks, so a name is never cut in half.
 */
export async function sheetToPdf(el: HTMLElement, opts: { breakSelector?: string } = {}): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const W = 780;                        // layout width in CSS px (≈ A4 at 96dpi minus margins)
  const MARGIN_MM = 10, PAGE_W_MM = 210, PAGE_H_MM = 297;
  const contentWmm = PAGE_W_MM - 2 * MARGIN_MM, contentHmm = PAGE_H_MM - 2 * MARGIN_MM;
  const pageH = Math.floor((W * contentHmm) / contentWmm);   // CSS px that fit on one page

  // Lay the sheet out at A4 width while we measure and capture it.
  el.classList.add('pdf-mode');
  el.style.width = W + 'px';
  try {
    await document.fonts?.ready;
    await Promise.all([...el.querySelectorAll('img')].map(i => (i.complete ? null : i.decode().catch(() => null))));
    const top0 = el.getBoundingClientRect().top;
    const total = Math.ceil(el.scrollHeight);
    const sel = opts.breakSelector || 'tr, h3, section, .lab, .sh';
    const breaks = [...new Set([...el.querySelectorAll(sel)].map(n => Math.round(n.getBoundingClientRect().top - top0)))]
      .filter(y => y > 0 && y < total).sort((a, b) => a - b);

    // Page slices [start, end)
    const slices: [number, number][] = [];
    let start = 0;
    while (start < total) {
      let end = Math.min(start + pageH, total);
      if (end < total) {
        const cand = breaks.filter(y => y > start + pageH * 0.3 && y <= end);
        if (cand.length) end = cand[cand.length - 1];
      }
      slices.push([start, end]);
      start = end;
    }

    const fontEmbedCSS = await getFontEmbedCSS(el).catch(() => undefined);
    const ratio = 2;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    for (let i = 0; i < slices.length; i++) {
      const [s, e] = slices[i];
      const h = e - s;
      const canvas = await toCanvas(el, {
        pixelRatio: ratio, backgroundColor: '#ffffff', width: W, height: h, fontEmbedCSS,
        style: { margin: '0', transform: `translateY(-${s}px)`, width: W + 'px', maxWidth: 'none' },
      });
      if (i > 0) pdf.addPage();
      const img = canvas.toDataURL('image/jpeg', 0.92);
      pdf.addImage(img, 'JPEG', MARGIN_MM, MARGIN_MM, contentWmm, (h * contentWmm) / W, undefined, 'FAST');
      pdf.setFontSize(8); pdf.setTextColor(120);
      pdf.text(`${i + 1} / ${slices.length}`, PAGE_W_MM / 2, PAGE_H_MM - 4, { align: 'center' });
    }
    return pdf.output('blob');
  } finally {
    el.classList.remove('pdf-mode');
    el.style.width = '';
  }
}

/** Hand the PDF to the person: share sheet on phones/iPad (Save to Files, WhatsApp, Print), download elsewhere. */
export async function deliverPdf(blob: Blob, fileName: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], fileName, { type: 'application/pdf' });
  const touch = navigator.maxTouchPoints > 1 && /iPad|iPhone|Macintosh|Android/i.test(navigator.userAgent);
  if (touch && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled'; /* lost the tap → fall through */ }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = fileName; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'downloaded';
}

/** One element per A4 page (used for address labels: one address per page, like the Word file). */
export async function nodesToPdf(nodes: HTMLElement[]): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  await document.fonts?.ready;
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  const fontEmbedCSS = nodes[0] ? await getFontEmbedCSS(nodes[0]).catch(() => undefined) : undefined;
  const Wmm = 170, X = 20, Y = 22;
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    const w = el.offsetWidth, h = el.offsetHeight;
    const canvas = await toCanvas(el, { pixelRatio: 2, backgroundColor: '#ffffff', width: w, height: h, fontEmbedCSS, style: { margin: '0', boxShadow: 'none', border: 'none', borderColor: '#ffffff', borderStyle: 'none' } });
    if (i > 0) pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', X, Y, Wmm, (h * Wmm) / w, undefined, 'FAST');
  }
  return pdf.output('blob');
}

/** Same as deliverPdf, for any file type (e.g. a Word .docx). */
export async function deliverFile(blob: Blob, fileName: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = new File([blob], fileName, { type: blob.type });
  const touch = navigator.maxTouchPoints > 1 && /iPad|iPhone|Macintosh|Android/i.test(navigator.userAgent);
  if (touch && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = fileName; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'downloaded';
}
