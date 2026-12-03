// V2 receipt helpers: image preparation for long receipts, turning what was read into a draft,
// and working out what is still missing so the app can ask for it.
import sharp from 'sharp';

// ---- images
// A long receipt in one photo used to be shrunk to 1800px tall, which left the text too small to read.
// Now a tall photo is cut into overlapping strips at a readable width, and several photos of one receipt are all sent.
const STRIP_W = 1000, STRIP_H = 1400, OVERLAP = 140, MAX_PARTS = 12;
export async function prepareImages(buffers) {
  const display = [], model = [];
  for (const raw of buffers) {
    const upright = await sharp(raw).rotate().toBuffer();
    const { width, height } = await sharp(upright).metadata();
    display.push(await sharp(upright).resize({ width: 1800, height: 4000, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer());
    if (height / width <= 1.8) {
      model.push(await sharp(upright).resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer());
      continue;
    }
    const w = Math.min(width, STRIP_W), scaled = await sharp(upright).resize({ width: w, withoutEnlargement: true }).toBuffer();
    const h = (await sharp(scaled).metadata()).height;
    for (let top = 0; top < h; top += STRIP_H - OVERLAP) {
      const sh = Math.min(STRIP_H, h - top);
      if (sh < 200 && top > 0) break;
      model.push(await sharp(scaled).extract({ left: 0, top, width: w, height: sh }).jpeg({ quality: 88 }).toBuffer());
      if (top + sh >= h) break;
    }
  }
  return { display, model: model.slice(0, MAX_PARTS), cut: model.length > MAX_PARTS };
}

// ---- what was read -> form values
export const PAID_WITH = ['Personal card', 'Personal cash', 'Personal bank transfer'];
export function paidWithFrom(method) {
  const m = String(method || '').toLowerCase();
  if (!m) return '';
  if (/cash/.test(m)) return 'Personal cash';
  if (/card|eftpos|visa|master|amex|debit|credit|contactless|tap/.test(m)) return 'Personal card';
  if (/bank|transfer|deposit|direct/.test(m)) return 'Personal bank transfer';
  return '';   // mobile money (M-PAiSA, MyCash) and cheques are asked about, not guessed
}
export function matchCategory(s, cats) {
  if (!s) return '';
  const t = String(s).toLowerCase();
  const exact = cats.find(c => c.toLowerCase() === t); if (exact) return exact;
  const words = (x) => x.toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2);
  let best = '', score = 0;
  for (const c of cats) { const n = words(c).filter(w => t.includes(w)).length; if (n > score) { best = c; score = n; } }
  return best;
}
const itemSummary = (items) => (Array.isArray(items) ? items.map(i => i?.description).filter(Boolean) : []).slice(0, 4).join(', ').slice(0, 80);
// V0.21.1: the date read off a receipt, checked. Receipts here print the day first (03/12/26 is 3 December), and a reader that takes it
// month first files a 3 December receipt under 12 March, so it is on no report for today. A date after today, or one that is more than
// a month old but would be within the last month with day and month swapped, is swapped; a date after today that cannot be swapped is today.
const DAY = 86400000, ymd = (d) => d.toISOString().slice(0, 10);
export function receiptDate(read, today) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(read || ''); if (!m || !today) return today || read || '';
  const t = Date.parse(today + 'T00:00:00Z'), d = Date.parse(read + 'T00:00:00Z'); if (Number.isNaN(d)) return today;
  const swapped = +m[3] <= 12 && m[2] !== m[3] ? `${m[1]}-${m[3]}-${m[2]}` : null, s = swapped ? Date.parse(swapped + 'T00:00:00Z') : NaN;
  const okSwap = swapped && !Number.isNaN(s) && ymd(new Date(s)) === swapped && s <= t;
  if (d > t) return okSwap ? swapped : today;
  if (t - d > 31 * DAY && okSwap && t - s <= 31 * DAY) return swapped;
  return read;
}
// Only the day-and-month swap (never the fall-back to today), so a receipt really dated after today is still flagged by the checks.
export function dateSwap(read, today) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(read || ''); if (!m) return null;
  const swapped = `${m[1]}-${m[3]}-${m[2]}`;
  return swapped !== read && receiptDate(read, today) === swapped ? swapped : null;
}
export function draftFromReceipt(x, settings, today, currency) {
  return { kind: 'reimbursement', ...(currency ? { currency } : {}), date: receiptDate(x.date, today) || today, party: x.vendor || '', description: itemSummary(x.line_items), category: matchCategory(x.suggested_category, settings.expenseCategories),
    paid_with: paidWithFrom(x.payment_method), amount: Number.isFinite(Number(x.total)) && x.total !== null ? Number(x.total) : null, vat_charged: x.vat_charged || null, vat_amount: x.vat_amount ?? null, receipt_no: x.receipt_no || '', notes: '' };
}

// ---- what is still missing, and how to ask for it (spoken and on screen, plain English)
const ASK = {
  amount: ['Amount', 'How much was it?'],
  date: ['Date', 'What day was it?'],
  party: ['Paid to', 'Which shop or person did you pay?'],
  category: ['Category', 'What was it for? For example fuel, food or office supplies.'],
  paid_with: ['Paid with', 'How did you pay: cash, card or bank transfer?'],
  description: ['Description', 'What did you buy?'],
};
export function missingFor(d) {
  if (!d || !['reimbursement', 'petty_cash_out'].includes(d.kind)) return [];
  const keys = ['amount', 'date', 'party', 'category', ...(d.kind === 'reimbursement' ? ['paid_with'] : []), 'description'];
  return keys.filter(k => d[k] === null || d[k] === undefined || d[k] === '').map(k => ({ key: k, label: ASK[k][0], ask: ASK[k][1] }));
}
// One question at a time is easiest to answer by voice; the screen shows the full list.
export const promptFor = (missing) => (missing.length ? missing[0].ask : '');

// Merge what someone said into a draft. The receipt is trusted for amount, date, shop and receipt number;
// what the person says decides category, how they paid, what it was for, and whether it was petty cash.
export function mergeSpoken(draft, said) {
  const out = { ...draft };
  const say = (k) => said[k] !== null && said[k] !== undefined && said[k] !== '';
  for (const k of ['category', 'paid_with', 'description', 'notes']) if (say(k)) out[k] = said[k];
  for (const k of ['amount', 'date', 'party', 'receipt_no', 'vat_charged', 'vat_amount']) if (say(k) && (out[k] === null || out[k] === undefined || out[k] === '' || !draft.receiptId)) out[k] = said[k];
  // The parser defaults to "reimbursement" when unsure, so only switch kind on a clear signal.
  if (said.kind === 'petty_cash_out' && draft.kind === 'reimbursement') { out.kind = 'petty_cash_out'; delete out.paid_with; }
  else if (said.kind === 'reimbursement' && draft.kind === 'petty_cash_out' && say('paid_with')) out.kind = 'reimbursement';
  return out;
}
