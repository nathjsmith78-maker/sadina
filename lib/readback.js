// Deterministic English read-back, used when the model does not supply one (or when it is not trusted for a language).
const ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export function words(n) {
  n = Math.floor(n);
  if (n < 20) return ones[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? '-' + ones[n % 10] : '');
  if (n < 1000) return ones[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + words(n % 100) : '');
  return words(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + words(n % 1000) : '');
}
export function sayMoney(a) {
  if (a == null) return 'an amount I could not read';
  const d = Math.floor(a), c = Math.round((a - d) * 100);
  return `${words(d)} dollar${d === 1 ? '' : 's'}${c ? ' ' + words(c) + ' cents' : ''}`;
}
export function sayDate(iso, today) {
  if (!iso) return 'no date';
  if (iso === today) return 'today';
  const t = new Date(today + 'T12:00:00'); t.setDate(t.getDate() - 1);
  const local = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;   // local date, not UTC (Fiji is ahead of UTC)
  if (iso === local) return 'yesterday';
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}
export function sayTime(t) {
  if (!t) return '';
  let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12;
  return m ? `${h} ${m} ${ap}` : `${h} ${ap}`;
}
// V0.17.3: the currency is said when the record has one ("forty-seven dollars eighteen cents, in New Zealand dollars")
const CUR_NAME = { FJD: 'Fiji dollars', NZD: 'New Zealand dollars', AUD: 'Australian dollars', USD: 'US dollars' };
const inCur = (c) => (CUR_NAME[c] ? `, in ${CUR_NAME[c]}` : '');
export function readbackEn(a, today) {
  if (a.kind === 'event') return `${a.title || 'An event'}, ${sayDate(a.date, today)}, from ${sayTime(a.start)} to ${sayTime(a.end)}${a.category ? ', ' + a.category : ''}. Is that right?`;
  if (a.kind === 'petty_cash_in') return `Cash in from ${a.party || 'the company'}, ${sayMoney(a.amount)}, ${sayDate(a.date, today)}. Is that right?`;
  if (a.kind === 'rock_update') return `Rock ${a.rock}${a.status ? ' is ' + a.status : ''}${a.notes ? ', note: ' + a.notes : ''}. Is that right?`;
  const who = a.kind === 'reimbursement' ? 'You paid' : 'Petty cash paid';
  return `${who} ${sayMoney(a.amount)}${inCur(a.currency)} to ${a.party || 'someone'}${a.description ? ' for ' + a.description : ''}, ${sayDate(a.date, today)}${a.kind === 'reimbursement' && a.paid_with ? ', with ' + a.paid_with.toLowerCase() : ''}. Is that right?`;
}
export const readbackReceipt = (x, today, cur) => `I read a receipt from ${x.vendor || 'an unknown shop'}, total ${sayMoney(x.total)}${inCur(cur)}, ${sayDate(x.date, today)}. Is that right?`;
