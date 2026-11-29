// Flags decide which records a bookkeeper must look at. Everything else is trusted once the worker has said yes.
// V2: every flag also carries "fix", a plain-English line saying how to clear it.
const mins = (t) => (t ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : null);
const FIX = {
  'end-before-start': 'Fix the start or end time.',
  'long-event': 'Check the times are right, or split it into two events.',
  'odd-hours': 'Check the times. If the work really happened then, mark it checked.',
  overlap: 'Move one event so they do not overlap, or delete the duplicate.',
  'long-day': 'Check nothing is entered twice.',
  'no-amount': 'Add the amount.',
  large: 'Large amounts always need a second look. Check it against the receipt.',
  'no-receipt': 'Attach a receipt photo, or note why there is none.',
  'no-paid-with': 'Say how it was paid: cash, card or bank transfer.',
  'no-category': 'Pick a category.',
  'receipt-amount': 'Make the amount match the receipt total, or explain the difference.',
  'receipt-date': 'Make the date match the receipt.',
  'receipt-date-old': 'Old receipts need a second look. Check it has not been claimed before.',
  'receipt-date-future': 'Check the date on the receipt.',
  'receipt-vendor': 'Make "Paid to" match the shop name on the receipt.',
  'receipt-receipt-no': 'Fix the receipt number.',
  'receipt-vat-flag': 'Set "VAT charged" to match the receipt.',
  'receipt-vat-math': 'Look at the VAT line on the receipt. If it was misread, correct "VAT ($)" with Fix details.',
  'receipt-tin': 'Check the receipt is a proper tax invoice with the shop\'s TIN.',
  'receipt-legible': 'Retake the photo flat, in good light.',
  'receipt-totals': 'Add up the receipt by eye. If a line was misread, retake or add a photo of that part.',
  'receipt-edited': 'Look at the original paper receipt.',
  'receipt-screenshot': 'Ask for a photo of the paper receipt.',
  'receipt-paper': 'Ask for a photo of the paper receipt.',
  'receipt-dup-file': 'This photo is already on another record. Delete one of them.',
  'receipt-dup-image': 'Check this is not the same receipt claimed twice.',
  'receipt-dup-content': 'Check this is not the same receipt claimed twice.',
  'receipt-read': 'Retake the receipt photo.',
};
export function computeFlags(e, ctx) {
  const f = []; const S = ctx.settings; const add = (id, msg) => f.push({ id, msg, fix: FIX[id] || 'Check it against the receipt, then mark it checked.' });
  if (e.kind === 'event') {
    const a = mins(e.start), b = mins(e.end);
    if (a != null && b != null) {
      if (b <= a) add('end-before-start', 'End time is not after the start time.');
      else if ((b - a) / 60 > S.maxEventHours) add('long-event', `Event is ${((b - a) / 60).toFixed(1)} hours long.`);
      if (a < mins(S.dayStart) || b > mins(S.dayEnd)) add('odd-hours', `Outside normal hours (${S.dayStart} to ${S.dayEnd}).`);
      const clash = ctx.sameOwnerEvents.find(o => o.id !== e.id && o.date === e.date && mins(o.start) != null && mins(o.end) != null && mins(o.start) < b && a < mins(o.end));
      if (clash) add('overlap', `Overlaps "${clash.title}" at ${clash.start}-${clash.end}.`);
    }
    const dayTotal = [...ctx.sameOwnerEvents.filter(o => o.id !== e.id && o.date === e.date), e].reduce((s, o) => s + Math.max(0, (mins(o.end) ?? 0) - (mins(o.start) ?? 0)) / 60, 0);
    if (dayTotal > 12) add('long-day', `${dayTotal.toFixed(1)} hours planned on one day.`);
  } else if (e.kind === 'reimbursement' || e.kind === 'petty_cash_out') {
    if (e.amount == null) add('no-amount', 'No amount.');
    else if (e.amount >= S.largeAmount) add('large', `Amount is $${e.amount.toFixed(2)} (limit before review: $${S.largeAmount}).`);
    if (e.kind === 'reimbursement' && !e.paid_with) add('no-paid-with', 'How it was paid is missing.');
    if (!e.category) add('no-category', 'No category.');
    const v = e.verification;
    if (!v || !e.receiptId) add('no-receipt', 'No receipt photo.');
    else if (v.status !== 'verified') for (const c of v.checks.filter(c => c.level === 'warn' || c.level === 'fail')) add('receipt-' + c.id, c.msg);
  }
  return f;
}
