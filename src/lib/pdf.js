/**
 * Mini-générateur PDF sans dépendance (A4, polices standard Helvetica).
 * Suffisant pour produire des documents textuels propres : modèle de mandat
 * pré-rempli, pièces de démonstration. Gère le retour à la ligne et le multipage.
 */
'use strict';

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 56;

// Caractères Unicode courants absents de Latin-1 -> équivalents WinAnsi/ASCII
const REPLACEMENTS = { '\u2019': "'", '\u2018': "'", '\u201c': '"', '\u201d': '"', '\u2013': '-', '\u2014': '-', '\u2026': '...', '\u202f': ' ', '\u00a0': ' ', '\u0153': 'oe', '\u0152': 'OE', '\u2022': '-' };

function toLatin1(text) {
  return String(text)
    .replace(/[\u2019\u2018\u201c\u201d\u2013\u2014\u2026\u202f\u00a0\u0153\u0152\u2022]/g, (c) => REPLACEMENTS[c])
    .replace(/[^\x20-\xff]/g, '?');
}

function escapePdf(text) {
  return toLatin1(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

/** Découpe un paragraphe en lignes selon une largeur approximative (Helvetica ≈ 0,5 em). */
function wrap(text, size, width) {
  const maxChars = Math.max(10, Math.floor(width / (size * 0.5)));
  const words = toLatin1(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line ? `${line} ${w}` : w).length > maxChars) {
      if (line) lines.push(line);
      line = w;
    } else {
      line = line ? `${line} ${w}` : w;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

/**
 * Construit un PDF.
 * @param {Array<{text:string,size?:number,bold?:boolean,gap?:number}>} blocks
 * @returns {Buffer}
 */
function createPdf(blocks, { title = 'Document' } = {}) {
  const pages = [[]];
  let y = PAGE_H - MARGIN;
  for (const block of blocks) {
    const size = block.size || 11;
    const leading = size * 1.4;
    for (const line of wrap(block.text, size, PAGE_W - 2 * MARGIN)) {
      if (y - leading < MARGIN) { pages.push([]); y = PAGE_H - MARGIN; }
      y -= leading;
      pages[pages.length - 1].push(`BT /${block.bold ? 'F2' : 'F1'} ${size} Tf ${MARGIN} ${y.toFixed(2)} Td (${escapePdf(line)}) Tj ET`);
    }
    y -= block.gap ?? size * 0.6;
  }

  const objects = [];
  const add = (body) => { objects.push(body); return objects.length; };
  const catalogId = add(null);
  const pagesId = add(null);
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const boldId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const infoId = add(`<< /Title (${escapePdf(title)}) /Producer (Mandato) >>`);
  const pageIds = pages.map((ops, i) => {
    const footer = `BT /F1 9 Tf ${MARGIN} 30 Td (${escapePdf(`${title} - page ${i + 1}/${pages.length}`)}) Tj ET`;
    const content = [...ops, footer].join('\n');
    const contentId = add(`<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`);
    return add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldId} 0 R >> >> /Contents ${contentId} 0 R >>`);
  });
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R /Lang (fr-FR) >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

module.exports = { createPdf };
