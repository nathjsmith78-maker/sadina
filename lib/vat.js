// V1.0: live VAT estimate, replayed from a Xero sales tax export (CSV or Excel).
// It is an ESTIMATE from the tax already coded in Xero, never a filing. Rates and rules stay in this code, not in the model.
// Output VAT (on sales) minus input VAT (on purchases) = VAT owing.

const norm = (s) => String(s ?? '').trim().toLowerCase();
export function parseAmount(v) {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').trim(); if (!s) return null;
  const neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /-$/.test(s);
  s = s.replace(/[^0-9.]/g, ''); if (!s) return null;
  const n = Number(s); return Number.isFinite(n) ? (neg ? -n : n) : null;
}
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
// Day first, as in Fiji and New Zealand. Also ISO dates, "14 Jul 2025" and Excel serial numbers.
export function parseDate(v) {
  if (v == null || v === '') return null;
  const p = (n) => String(n).padStart(2, '0');
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000); return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`; }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${p(m[2])}-${p(m[3])}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${p(m[2])}-${p(m[1])}`; }
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{4})/); if (m && MON[m[2].toLowerCase()]) return `${m[3]}-${p(MON[m[2].toLowerCase()])}-${p(m[1])}`;
  return null;
}
// Find the header row and which column is which. Returns null when no date and tax column can be found.
export function detectColumns(rows) {
  for (let r = 0; r < Math.min(rows.length, 25); r++) {
    const h = (rows[r] || []).map(norm);
    const find = (test) => h.findIndex(test);
    const date = find(x => /date/.test(x));
    const tax = find(x => /\b(tax|vat|gst)\b/.test(x) && !/rate|code|type|name|excl|incl|number|no\.?$|id$/.test(x) || x === 'tax amount' || x === 'vat amount');
    if (date < 0 || tax < 0) continue;
    return { headerRow: r, date, tax, net: find(x => /\bnet\b|excl/.test(x)), gross: find(x => /gross|incl|^total$|^amount$/.test(x)),
      type: find(x => /^(type|source|transaction type)$/.test(x)), account: find(x => /account/.test(x)), rate: find(x => /tax rate|vat rate|rate/.test(x)),
      ref: find(x => /reference|ref\b|invoice|number|description|details|contact/.test(x)), headers: rows[r] };
  }
  return null;
}
const SALE = /sale|revenue|income|invoice|receivable|accrec|output|takings/i, BUY = /purchase|expense|bill|payable|accpay|spend|input|cost/i;
export function toLines(rows, cols) {
  const lines = []; let skipped = 0;
  for (let r = cols.headerRow + 1; r < rows.length; r++) {
    const row = rows[r] || [], day = parseDate(row[cols.date]), tax = parseAmount(row[cols.tax]);
    if (!day || tax == null) { skipped++; continue; }
    const text = [cols.type, cols.account].filter(i => i >= 0).map(i => row[i]).join(' ');
    let dir = SALE.test(text) ? 'out' : BUY.test(text) ? 'in' : tax >= 0 ? 'out' : 'in';
    lines.push({ day, dir, tax: Math.abs(tax), net: cols.net >= 0 ? parseAmount(row[cols.net]) : null, gross: cols.gross >= 0 ? parseAmount(row[cols.gross]) : null,
      ref: cols.ref >= 0 ? String(row[cols.ref] ?? '').slice(0, 80) : '' });
  }
  return { lines, skipped };
}
const r2 = (n) => Math.round(n * 100) / 100;
const sum = (ls) => { const o = ls.filter(l => l.dir === 'out').reduce((a, l) => a + l.tax, 0), i = ls.filter(l => l.dir === 'in').reduce((a, l) => a + l.tax, 0); return { out: r2(o), in: r2(i), owing: r2(o - i), lines: ls.length }; };
export const quarterOf = (day) => `${day.slice(0, 4)}-Q${Math.floor((+day.slice(5, 7) - 1) / 3) + 1}`;
const quarterStart = (day) => `${day.slice(0, 4)}-${String(Math.floor((+day.slice(5, 7) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const label = (p) => p.includes('Q') ? `${p.slice(5)} ${p.slice(0, 4)} (${MONTHS[(+p.slice(6) - 1) * 3]}–${MONTHS[(+p.slice(6) - 1) * 3 + 2]})` : `${MONTHS[+p.slice(5, 7) - 1]} ${p.slice(0, 4)}`;

// lines: all imported lines. asOf: the day the replay stands on. period: 'monthly' | 'quarterly'. filed: { 'YYYY-MM' or 'YYYY-Qn': amount }.
export function summary(lines, asOf, period = 'quarterly', filed = {}) {
  const upto = lines.filter(l => l.day <= asOf);
  const today = sum(upto.filter(l => l.day === asOf));
  const month = sum(upto.filter(l => l.day.slice(0, 7) === asOf.slice(0, 7)));
  const quarter = sum(upto.filter(l => l.day >= quarterStart(asOf)));
  const key = period === 'monthly' ? (d) => d.slice(0, 7) : quarterOf;
  const periods = [...new Set(lines.map(l => key(l.day)))].sort().map(p => {
    const s = sum(lines.filter(l => key(l.day) === p)), f = filed[p] != null && filed[p] !== '' ? Number(filed[p]) : null;
    return { period: p, label: label(p), ...s, filed: f, gap: f == null ? null : r2(s.owing - f) };
  });
  const days = lines.map(l => l.day).sort();
  return { asOf, period, today, month, quarter, current: period === 'monthly' ? month : quarter, setAside: r2(today.out), periods, from: days[0] || null, to: days[days.length - 1] || null };
}
