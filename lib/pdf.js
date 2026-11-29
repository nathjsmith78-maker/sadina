// V0.13.1: the same tables as the Excel files, as a PDF or CSV. No extra packages: a small PDF writer with the built-in
// Helvetica font, A4 landscape, one table per sheet, the title on every page and a total line where the Excel file has one.
const CP1252 = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '★': 0x2a, '✓': 0x76, '✎': 0x2a, '−': 0x2d };
const enc = (s) => { let o = ''; for (const ch of String(s ?? '')) { const c = ch.codePointAt(0); const m = CP1252[ch]; o += String.fromCharCode(m ?? (c < 256 ? c : 0x3f)); } return o; };
const pdfStr = (s) => '(' + enc(s).replace(/[\\()]/g, (c) => '\\' + c).replace(/[\r\n\t]+/g, ' ') + ')';
// Helvetica average widths are about half the font size; bold a little more. Good enough to cut text that would not fit.
const fits = (s, w, size, bold) => { const per = size * (bold ? 0.56 : 0.5), n = Math.max(1, Math.floor(w / per)); const t = String(s ?? ''); return t.length <= n ? t : t.slice(0, Math.max(1, n - 1)) + '…'; };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function cellText(v, t) {
  if (v === null || v === undefined || v === '') return '';
  if (t === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v)) { const d = new Date(v + 'T12:00:00Z'); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; }
  if (t === 'money' && typeof v === 'number') return v.toFixed(2);
  if (t === 'hours' && typeof v === 'number') return v.toFixed(2);
  return String(v);
}
const totalsOf = (sh) => (sh.total || []).length ? sh.columns.map((c) => (sh.total.includes(c.h) ? sh.rows.reduce((n, r) => n + (Number(r[sh.columns.indexOf(c)]) || 0), 0) : null)) : null;

// V0.19 (review 16 to 18): the new look, the same as the Excel files. An orange band with the logo and title, a yellow line with who and
// when, bigger writing (10 point, words wrap onto up to 3 lines instead of being cut), taller rows, cream on every other row, an orange
// total line. The daily report's front page (layout "report") is drawn as a page of its own: big-number boxes, ruled money lines, and
// a box for each complaint and accident, never split across two pages.
const RGB = { orange: '1 0.42 0.1', yellow: '1 0.84 0.32', cream: '1 0.965 0.89', line: '0.92 0.87 0.75', ink: '0.165 0.08 0.04', brown: '0.49 0.22 0.18', mute: '0.55 0.42 0.33', white: '1 1 1', green: '0.12 0.48 0.3', red: '0.75 0.22 0.17', paper: '1 0.99 0.97' };
const textW = (s, size, bold) => String(s ?? '').length * size * (bold ? 0.56 : 0.52);
function wrap(s, w, size, bold, max = 99) {
  const out = [];
  for (const para of String(s ?? '').split(/\n/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const t = line ? line + ' ' + word : word;
      if (textW(t, size, bold) <= w) line = t;
      else { if (line) out.push(line); line = textW(word, size, bold) <= w ? word : fits(word, w, size, bold); }
    }
    out.push(line);
  }
  if (out.length > max) { out.length = max; out[max - 1] = fits(out[max - 1] + ' …', w, size, bold); }
  return out.length ? out : [''];
}
function painter(ops) {
  return {
    text: (x, y, s, { size = 10, font = 'F1', color = 'ink' } = {}) => ops.push(`${RGB[color]} rg BT /${font} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td ${pdfStr(s)} Tj ET`),
    rect: (x, y, w, h, color) => ops.push(`${RGB[color]} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`),
    line: (x1, y1, x2, y2, color, width = 0.6) => ops.push(`${RGB[color]} RG ${width} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`),
    frame: (x, y, w, h, color, width = 1) => ops.push(`${RGB[color]} RG ${width} w ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`),
  };
}
// the band at the top of every page; returns the y under it
function drawBand(P, W, H, M, title, subtitle, logo) {
  const bh = 46, top = H - M;
  P.rect(M, top - bh, W - 2 * M, bh, 'orange');
  let x = M + 12;
  if (logo?.jpeg) { const lh = 34, lw = Math.min(120, lh * logo.w / Math.max(1, logo.h)); P.ops.push(`q ${lw.toFixed(1)} 0 0 ${lh} ${x.toFixed(1)} ${(top - bh + 6).toFixed(1)} cm /Im1 Do Q`); x += lw + 12; }
  P.text(x, top - bh + 16, fits(title, W - 2 * M - (x - M) - 10, 18, true), { size: 18, font: 'F2', color: 'white' });
  P.rect(M, top - bh - 22, W - 2 * M, 22, 'yellow');
  P.text(x, top - bh - 15, fits(subtitle, W - 2 * M - (x - M) - 10, 10, true), { size: 10, font: 'F2', color: 'brown' });
  return top - bh - 22 - 14;
}

function tablePages(sh, { title, subtitle, logo, many }) {
  const W = 842, H = 595, M = 26, size = 10, lh = 12.5, pages = [];
  const num = (t) => t === 'money' || t === 'hours' || t === 'int';
  // dates without the year (the yellow line already says which dates)
  const body = sh.rows.map((r) => sh.columns.map((c, i) => (c.t === 'date' ? cellText(r[i], c.t).replace(/ \d{4}$/, '') : cellText(r[i], c.t))));
  // V0.19: each column as wide as what is in it (headings may take two lines); long writing columns share what is left and wrap
  const avail = W - 2 * M, longText = (c) => c.t === 'text' && (c.w || 14) >= 20;
  const want = sh.columns.map((c, k) => {
    const head = Math.max(...String(c.h).split(/\s+/).map((w) => textW(w, size, true))), cells = Math.max(0, ...body.slice(0, 300).map((r) => textW(r[k], size)));
    return Math.max(head, Math.min(cells, longText(c) ? 260 : 150)) + 12;
  });
  const fixed = want.reduce((n, w, k) => n + (longText(sh.columns[k]) ? 0 : w), 0), flex = want.reduce((n, w, k) => n + (longText(sh.columns[k]) ? w : 0), 0);
  const widths = fixed + flex <= avail ? want.map((w) => w * avail / (fixed + flex))
    : want.map((w, k) => (longText(sh.columns[k]) ? Math.max(70, w * Math.max(0, avail - fixed) / Math.max(1, flex)) : w * Math.min(1, avail / Math.max(1, fixed + 70 * sh.columns.filter(longText).length))));
  const tot = sh.totalRow || totalsOf(sh);
  const totRow = tot && sh.rows.length ? sh.columns.map((c, i) => (i === 0 ? (tot[0] || 'Total') : tot[i] == null ? '' : typeof tot[i] === 'number' ? cellText(Math.round(tot[i] * 100) / 100, c.t) : String(tot[i]))) : null;
  const cellLines = (row, bold) => row.map((v, k) => (num(sh.columns[k].t) ? [fits(v, widths[k] - 10, size, bold)] : wrap(v, widths[k] - 10, size, bold, 3)));
  let i = 0, first = true;
  do {
    const ops = [], P = { ...painter(ops), ops };
    let y = drawBand(P, W, H, M, title, subtitle, logo);
    if (many) { P.text(M, y, sh.name + (first ? '' : ' (continued)'), { size: 13, font: 'F2', color: 'orange' }); y -= 12; }
    // heading row
    const HL = sh.columns.map((c, k) => wrap(c.h, widths[k] - 10, size, true, 2)), hh = Math.max(...HL.map((l) => l.length)) > 1 ? 34 : 22;
    P.rect(M, y - hh, W - 2 * M, hh, 'yellow'); P.line(M, y - hh, W - M, y - hh, 'orange', 1.5);
    let x = M; sh.columns.forEach((c, k) => { HL[k].forEach((t, j) => P.text(num(c.t) ? x + widths[k] - 5 - textW(t, size, true) : x + 5, y - 15 - j * 12, t, { size, font: 'F2' })); x += widths[k]; });
    y -= hh;
    if (!body.length) P.text(M + 5, y - 16, 'Nothing for these dates.', { font: 'F3', color: 'mute' });
    while (i < body.length) {
      const L = cellLines(body[i], false), rh = Math.max(22, Math.max(...L.map((l) => l.length)) * lh + 9);
      if (y - rh < M + 14 + (i === body.length - 1 && totRow ? 24 : 0)) break;
      if (i % 2 === 1) P.rect(M, y - rh, W - 2 * M, rh, 'cream');
      P.line(M, y - rh, W - M, y - rh, 'line', 0.6);
      let xx = M; L.forEach((ls, k) => { ls.forEach((t, j) => P.text(num(sh.columns[k].t) ? xx + widths[k] - 5 - textW(t, size) : xx + 5, y - 14 - j * lh, t, { size })); xx += widths[k]; });
      y -= rh; i++;
    }
    if (i >= body.length && totRow) {
      const th = 24; P.rect(M, y - th, W - 2 * M, th, 'orange');
      let xx = M; totRow.forEach((v, k) => { const t = fits(v, widths[k] - 10, 10.5, true); P.text(num(sh.columns[k].t) ? xx + widths[k] - 5 - textW(t, 10.5, true) : xx + 5, y - 16, t, { size: 10.5, font: 'F2', color: 'white' }); xx += widths[k]; });
    }
    pages.push({ ops, W, H }); first = false;
  } while (i < body.length);
  return pages;
}

function reportPages(sh, { title, subtitle, logo }) {
  const W = 595, H = 842, M = 34, CW = W - 2 * M, pages = [];
  let ops, P, y;
  const newPage = () => { ops = []; P = { ...painter(ops), ops }; y = drawBand(P, W, H, M, title, subtitle, logo); pages.push({ ops, W, H }); };
  const need = (h) => { if (y - h < M + 16) newPage(); };
  const money = (v) => (typeof v === 'number' ? (v < 0 ? `(${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})` : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : v == null ? '' : String(v));
  newPage();
  for (const sec of sh.sections) {
    // a section title stays with the start of what it heads
    const firstH = sec.type === 'tiles' ? 76 : sec.type === 'lines' ? 24 : sec.type === 'note' ? 60 : 70;
    if (sec.title) { need(34 + firstH); y -= 6; P.text(M, y - 14, sec.title, { size: 14, font: 'F2', color: 'orange' }); y -= 20; P.line(M, y, W - M, y, 'orange', 1.5); y -= 10; }
    if (sec.type === 'tiles') {
      const n = 4, gap = 8, tw = (CW - gap * (n - 1)) / n, th = 70;
      for (let s0 = 0; s0 < sec.tiles.length; s0 += n) {
        need(th + 10);
        sec.tiles.slice(s0, s0 + n).forEach((t, k) => {
          const x = M + k * (tw + gap), mid = (s, sz, b) => x + (tw - textW(s, sz, b)) / 2;
          P.rect(x, y - th, tw, th, 'cream'); P.frame(x, y - th, tw, th, 'line', 0.8);
          const lab = fits(t.label, tw - 8, 9, true), val = fits(String(t.value ?? ''), tw - 8, 22, true), note = fits(t.note || '', tw - 8, 8.5);
          P.text(mid(lab, 9, true), y - 16, lab, { size: 9, font: 'F2', color: 'mute' });
          P.text(mid(val, 22, true), y - 44, val, { size: 22, font: 'F2' });
          P.text(mid(note, 8.5), y - 61, note, { size: 8.5, font: 'F3', color: 'mute' });
        });
        y -= th + 10;
      }
    } else if (sec.type === 'lines') {
      for (const ln of sec.lines) {
        const big = ln.style === 'total' || ln.style === 'key', rh = big ? 26 : 21, bold = !!ln.style, sz = big ? 12 : 11;
        need(rh);
        if (ln.style === 'key') P.rect(M, y - rh, CW, rh, 'yellow'); else if (ln.style === 'total') { P.rect(M, y - rh, CW, rh, 'cream'); P.line(M, y, W - M, y, 'ink', 0.8); }
        P.line(M, y - rh, W - M, y - rh, 'line', 0.6);
        const v = ln.t === 'money' ? money(ln.value) : ln.value == null ? '' : String(ln.value), neg = typeof ln.value === 'number' && ln.value < 0;
        P.text(M + (ln.style ? 6 : 12), y - rh + (big ? 9 : 7), fits(ln.label, CW * 0.65, sz, bold), { size: sz, font: bold ? 'F2' : 'F1' });
        P.text(W - M - 6 - textW(v, big ? 13 : 11, bold), y - rh + (big ? 9 : 7), v, { size: big ? 13 : 11, font: bold ? 'F2' : 'F1', color: neg ? 'red' : 'ink' });
        y -= rh;
      }
      y -= 10;
    } else if (sec.type === 'boxes') {
      if (!(sec.boxes || []).length) { need(24); P.text(M + 6, y - 14, sec.empty || 'None today.', { size: 11, color: 'green' }); y -= 30; }
      for (const bx of sec.boxes || []) {
        const body = wrap(bx.text, CW - 16, 11, false), foot = bx.foot ? wrap(bx.foot, CW - 16, 10, false) : [];
        const h = 24 + 8 + body.length * 14 + (foot.length ? 6 + foot.length * 13 : 0) + 8;
        need(h + 10);   // V0.19 (review 18): a box is never split across two pages
        P.rect(M, y - 24, CW, 24, 'cream');
        P.text(M + 8, y - 16, fits(bx.head, CW - 140, 11, true), { size: 11, font: 'F2' });
        if (bx.tag) { const tw = 110; if (bx.good != null) P.rect(W - M - tw, y - 24, tw, 24, bx.good ? 'green' : 'red'); const t = fits(bx.tag, tw - 8, 10, true); P.text(W - M - tw + (tw - textW(t, 10, true)) / 2, y - 16, t, { size: 10, font: 'F2', color: bx.good != null ? 'white' : 'ink' }); }
        let yy = y - 24 - 8;
        body.forEach((t) => { P.text(M + 8, yy - 10, t, { size: 11 }); yy -= 14; });
        if (foot.length) { yy -= 6; foot.forEach((t) => { P.text(M + 8, yy - 9, t, { size: 10, font: 'F3', color: 'brown' }); yy -= 13; }); }
        P.frame(M, y - h, CW, h, 'orange', 1.4);
        y -= h + 10;
      }
    } else if (sec.type === 'note') {
      const body = wrap(sec.text || 'Nothing written.', CW - 16, 11, false), h = Math.max(60, body.length * 14 + 18);
      need(h + 10);
      P.rect(M, y - h, CW, h, 'paper'); P.frame(M, y - h, CW, h, 'orange', 1.4);
      let yy = y - 8; body.forEach((t) => { P.text(M + 8, yy - 10, t, { size: 11, font: sec.text ? 'F1' : 'F3', color: sec.text ? 'ink' : 'mute' }); yy -= 14; });
      y -= h + 14;
    }
  }
  return pages;
}

// A report sheet as plain rows, for CSV
export function reportAsTable(sh) {
  const rows = [];
  for (const sec of sh.sections) {
    if (sec.type === 'tiles') sec.tiles.forEach((t) => rows.push([sec.title || '', t.label, t.value, t.note || '']));
    else if (sec.type === 'lines') sec.lines.forEach((l) => rows.push([sec.title || '', l.label, l.value, '']));
    else if (sec.type === 'boxes') { if (!(sec.boxes || []).length) rows.push([sec.title, sec.empty || 'None', '', '']); sec.boxes.forEach((b) => rows.push([sec.title, b.head, b.text, [b.tag, b.foot].filter(Boolean).join(' · ')])); }
    else if (sec.type === 'note') rows.push([sec.title, sec.text || '', '', '']);
  }
  return { name: sh.name, columns: [{ h: 'Section', t: 'text' }, { h: 'Item', t: 'text' }, { h: 'Value', t: 'text' }, { h: 'Notes', t: 'text' }], rows };
}

const hexRgb = (h) => (/^[0-9a-f]{6}$/i.test(h || '') ? [0, 2, 4].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ') : null);
export function toPdf({ title = 'SaDina', subtitle = '', sheets = [], logo = null, style = null }) {
  // V0.20 (review 23): the organisation's own colours, for this file only
  const keep = { ...RGB };
  if (style) for (const [k, v] of [['orange', style.band], ['yellow', style.head], ['cream', style.alt], ['line', style.line]]) if (hexRgb(v)) RGB[k] = hexRgb(v);
  try { return buildPdf({ title, subtitle, sheets, logo }); } finally { Object.assign(RGB, keep); }
}
function buildPdf({ title, subtitle, sheets, logo }) {
  const pages = [];
  for (const sh of sheets) pages.push(...(sh.layout === 'report' ? reportPages(sh, { title, subtitle, logo }) : tablePages(sh, { title, subtitle, logo, many: sheets.length > 1 })));
  if (!pages.length) pages.push({ ops: [`BT /F2 14 Tf 28 553 Td ${pdfStr(title)} Tj ET`], W: 842, H: 595 });
  // Objects: 1 catalog, 2 pages, 3 Helvetica, 4 Helvetica-Bold, then a page and its content for each page.
  const objs = [];
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  const f3 = 5 + pages.length * 2 + (logo?.jpeg ? 1 : 0);   // V0.19: Helvetica-Oblique, after the pages and the logo
  objs[f3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>';
  const kids = [];
  // V0.14: the company logo, a JPEG shown as is (DCTDecode), on every page. It is the object after the last page.
  const imgObj = logo?.jpeg ? 5 + pages.length * 2 : 0;
  pages.forEach(({ ops, W, H }, k) => {
    const p = 5 + k * 2, c = p + 1, footer = `0.55 0.42 0.33 rg BT /F1 8 Tf ${W / 2 - 22} 14 Td ${pdfStr(`Page ${k + 1} of ${pages.length}`)} Tj ET`;
    const stream = [...ops, footer].join('\n');
    objs[p] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 ${f3} 0 R >>${imgObj ? ` /XObject << /Im1 ${imgObj} 0 R >>` : ''} >> /Contents ${c} 0 R >>`;
    objs[c] = `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`;
    kids.push(`${p} 0 R`);
  });
  objs[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  if (imgObj) objs[imgObj] = { head: `<< /Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.jpeg.length} >>\nstream\n`, bin: logo.jpeg };
  // Built from pieces so the logo's JPEG bytes go in unchanged (they are not text).
  const parts = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')], offs = []; let len = parts[0].length;
  const put = (b) => { parts.push(b); len += b.length; };
  for (let n = 1; n < objs.length; n++) {
    offs[n] = len; const o = objs[n];
    if (typeof o === 'object') { put(Buffer.from(`${n} 0 obj\n${o.head}`, 'latin1')); put(o.bin); put(Buffer.from('\nendstream\nendobj\n', 'latin1')); }
    else put(Buffer.from(`${n} 0 obj\n${o}\nendobj\n`, 'latin1'));
  }
  const xref = len; let out = '';
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + offs.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.concat([...parts, Buffer.from(out, 'latin1')]);
}

const csvCell = (s) => (/[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
export function toCsv(sh) {
  if (sh.layout === 'report') sh = reportAsTable(sh);   // V0.19
  const lines = [sh.columns.map((c) => csvCell(c.h)).join(','), ...sh.rows.map((r) => sh.columns.map((c, i) => csvCell(r[i] === null || r[i] === undefined ? '' : t2(r[i], c.t))).join(','))];
  if (sh.totalRow && sh.rows.length) lines.push(sh.columns.map((c, i) => csvCell(sh.totalRow[i] == null ? '' : t2(sh.totalRow[i], c.t))).join(','));   // V0.14
  return '﻿' + lines.join('\r\n') + '\r\n';   // the mark at the start makes Excel open it as UTF-8
}
const t2 = (v, t) => (typeof v === 'number' && (t === 'money' || t === 'hours') ? v.toFixed(2) : String(v));
