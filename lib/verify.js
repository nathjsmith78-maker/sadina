// Receipt verification: compares what the person said/typed against what the receipt shows,
// checks VAT arithmetic, looks for duplicates and tamper signals. Every check returns
// { id, level: 'ok'|'warn'|'fail'|'info', msg } so the UI can show exactly why.

const r2 = (n) => Math.round(n * 100) / 100;
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

function similar(a, b) {
  a = norm(a); b = norm(b);
  if (!a || !b) return null;
  if (a.includes(b) || b.includes(a)) return 1;
  const ta = new Set(a.split(' ')), tb = new Set(b.split(' '));
  const common = [...ta].filter(x => tb.has(x) && x.length > 2).length;
  return common / Math.max(ta.size, tb.size);
}

export function verifyReceipt({ entry, extracted, file, others, settings }) {
  const checks = [];
  const add = (id, level, msg) => checks.push({ id, level, msg });
  const vatRate = settings.vatRate ?? 0.125;

  if (!extracted || extracted.error) {
    add('read', 'fail', extracted?.error === 'not a receipt' ? 'The image does not look like a receipt.' : 'Could not read the receipt.');
    return finish(checks);
  }
  if (extracted.legibility === 'poor') add('legible', 'warn', 'Photo is hard to read. Retake it flat, in good light.');

  // 1. Amount
  const total = Number(extracted.total);
  if (!Number.isFinite(total)) add('amount', 'warn', 'No total could be read from the receipt.');
  else if (entry.amount == null) add('amount', 'info', `Receipt total is $${total.toFixed(2)}.`);
  else if (Math.abs(total - Number(entry.amount)) <= 0.01) add('amount', 'ok', `Amount matches ($${total.toFixed(2)}).`);
  else add('amount', 'fail', `Amount claimed $${Number(entry.amount).toFixed(2)} but receipt shows $${total.toFixed(2)}.`);

  // 2. Date
  const today = new Date(settings.today || Date.now());
  if (extracted.date) {
    const d = new Date(extracted.date);
    const ageDays = Math.floor((today - d) / 86400000);
    if (entry.date && entry.date !== extracted.date) add('date', 'fail', `Date entered ${entry.date} but receipt shows ${extracted.date}.`);
    else if (entry.date) add('date', 'ok', 'Date matches.');
    if (ageDays < 0) add('date-future', 'fail', 'Receipt is dated in the future.');
    else if (ageDays > (settings.maxAgeDays ?? 60)) add('date-old', 'warn', `Receipt is ${ageDays} days old.`);
  } else add('date', 'warn', 'No date could be read from the receipt.');

  // 3. Vendor
  if (extracted.vendor && entry.party) {
    const s = similar(entry.party, extracted.vendor);
    if (s != null && s >= 0.5) add('vendor', 'ok', `Vendor matches (${extracted.vendor}).`);
    else add('vendor', 'warn', `Vendor entered "${entry.party}" but receipt says "${extracted.vendor}".`);
  }

  // 4. Receipt number
  if (extracted.receipt_no && entry.receipt_no && norm(extracted.receipt_no) !== norm(entry.receipt_no))
    add('receipt-no', 'warn', `Receipt # entered ${entry.receipt_no} but receipt shows ${extracted.receipt_no}.`);

  // 5. VAT arithmetic, TIN. V0.17.3: only for Fiji receipts. A New Zealand receipt has GST at 15% and no Fiji TIN.
  const foreign = entry.currency && entry.currency !== 'FJD';
  const noVat = !!settings.noVat;   // V0.22.1: Matanataki does not use VAT, so nothing about VAT is checked
  if (foreign && noVat) add('currency', 'info', `Paid in ${entry.currency}, not Fiji dollars. Not converted to FJD yet.`);
  else if (foreign) add('currency', 'info', `Paid in ${entry.currency}, not Fiji dollars, so the Fiji VAT checks were skipped. Not converted to FJD yet.`);
  const vatPrinted = !noVat && !foreign && extracted.vat_charged === 'Y';
  if (!noVat && !foreign && entry.vat_charged && entry.vat_charged !== extracted.vat_charged)
    add('vat-flag', 'warn', `VAT charged marked "${entry.vat_charged}" but the receipt ${vatPrinted ? 'shows VAT' : 'shows no VAT'}.`);
  if (vatPrinted && Number.isFinite(total)) {
    // V3: the person can correct the VAT figure; their number is what is checked. Not every item carries VAT
    // (zero-rated basics), so VAT below the full-rate share of the total is normal, and only VAT above it is a problem.
    const read = extracted.vat_amount != null ? Number(extracted.vat_amount) : null;
    const given = entry.vat_amount != null && entry.vat_amount !== '' ? Number(entry.vat_amount) : null;
    const vat = given ?? read;
    if (given != null && read != null && Math.abs(given - read) > 0.005) add('vat-edit', 'info', `VAT corrected by hand from $${read.toFixed(2)} (as read) to $${given.toFixed(2)}.`);
    const base = Number.isFinite(Number(extracted.taxable_amount)) && extracted.taxable_amount > 0 ? Number(extracted.taxable_amount)
      : Number.isFinite(Number(extracted.zero_rated_amount)) && extracted.zero_rated_amount > 0 ? total - Number(extracted.zero_rated_amount) : total;
    const expected = r2(base * vatRate / (1 + vatRate)), full = r2(total * vatRate / (1 + vatRate));
    if (vat != null) {
      if (Math.abs(expected - vat) <= 0.02) add('vat-math', 'ok', `VAT $${vat.toFixed(2)} is consistent with ${vatRate * 100}% VAT-inclusive${base !== total ? ` on $${base.toFixed(2)} of VAT-able items` : ''}.`);
      else if (vat < full) add('vat-math', 'info', `VAT $${vat.toFixed(2)} is less than ${vatRate * 100}% of the whole $${total.toFixed(2)} ($${full.toFixed(2)}). That is normal when some items are zero-rated. Check the VAT line on the receipt.`);
      else add('vat-math', 'warn', `VAT $${vat.toFixed(2)} is more than ${vatRate * 100}% of $${total.toFixed(2)} should allow ($${full.toFixed(2)}). Check the VAT line on the receipt, and correct it if it was misread.`);
    }
    if (!extracted.tin) add('tin', 'warn', 'VAT is charged but no supplier TIN / VAT number is visible. A valid tax invoice normally shows one.');
    else add('tin', 'info', `Supplier TIN on receipt: ${extracted.tin}. (Format read only; not checked against FRCS.)`);
  }

  // 6. Internal consistency and tamper signals
  const a = extracted.authenticity || {};
  // V3: do the sums ourselves rather than trusting the model's judgement, which misfired on long and multi-photo receipts.
  const items = Array.isArray(extracted.line_items) ? extracted.line_items.map(i => Number(i?.amount)).filter(Number.isFinite) : [];
  const itemSum = r2(items.reduce((x, y) => x + y, 0)), disc = Math.abs(Number(extracted.discount) || 0);
  const sumsOk = Number.isFinite(total) && items.length > 0 && [itemSum - disc, itemSum - disc + (Number(extracted.vat_amount) || 0), itemSum].some(v => Math.abs(r2(v) - total) <= 0.05);
  if (a.totals_consistent === false && !sumsOk) add('totals', 'warn', items.length ? `The items add up to $${itemSum.toFixed(2)}${disc ? ` less $${disc.toFixed(2)} discount` : ''}, but the total is $${Number.isFinite(total) ? total.toFixed(2) : '?'}. Check for a missed or misread line.` : 'The receipt\'s lines and total may not add up. Check it by eye.');
  if (Array.isArray(a.signs_of_editing) && a.signs_of_editing.length) add('edited', 'fail', `Possible editing: ${a.signs_of_editing.join('; ')}.`);
  if (a.looks_like_screenshot) add('screenshot', 'warn', 'Looks like a screenshot, not a photo or scan of a paper receipt.');
  if (a.looks_like_photo_of_paper === 'no') add('paper', 'warn', 'Does not look like a photographed paper receipt.');
  if (file && file.hasExif === false) add('exif', 'info', 'Image has no camera metadata (stripped by the app or messaging service). Informational only.');

  // 7. Duplicates
  if (file) {
    const same = others.find(o => o.id !== entry.id && o.receipt?.sha256 === file.sha256);
    if (same) add('dup-file', 'fail', `This exact image is already attached to another entry (${same.date}, ${same.party}).`);
    const lookalike = file.ahash && others.find(o => o.id !== entry.id && o.receipt?.sha256 !== file.sha256 && o.receipt?.ahash && hamming(o.receipt.ahash, file.ahash) <= 4);
    if (lookalike) add('dup-image', 'warn', `Image is very similar to the receipt on another entry (${lookalike.date}, ${lookalike.party}). Could be a re-photo of the same receipt.`);
    const near = others.find(o => o.id !== entry.id && o.receipt?.sha256 !== file.sha256 && o.receipt?.extracted && (
      (extracted.receipt_no && norm(o.receipt.extracted.receipt_no) === norm(extracted.receipt_no) && norm(o.receipt.extracted.vendor) === norm(extracted.vendor)) ||
      (Number.isFinite(total) && Number(o.receipt.extracted.total) === total && o.receipt.extracted.date === extracted.date && norm(o.receipt.extracted.vendor) === norm(extracted.vendor))));
    if (near) add('dup-content', 'fail', `Same vendor, date and total (or receipt #) as another entry (${near.date}, ${near.party}). Possible double claim.`);
  }
  return finish(checks);
}

export function noReceiptChecks() {
  return finish([{ id: 'none', level: 'warn', msg: 'No receipt attached.' }]);
}

function hamming(a, b) {
  let d = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { d += x & 1; x >>= 1; } }
  return d;
}

function finish(checks) {
  const status = checks.some(c => c.level === 'fail') ? 'rejected'
    : checks.some(c => c.level === 'warn') ? 'review'
    : checks.some(c => c.id === 'amount' && c.level === 'ok') ? 'verified' : 'review';
  return { status, checks };
}

// Pure arithmetic used by both server and tests
export const vatFromGross = (gross, rate) => r2(gross * rate / (1 + rate));
