// V0.21: the General Daily Report and the General Monthly Report (Matanataki Pte Ltd and any organisation that is not a cafe or
// restaurant). No VAT and no takings: who worked and when, every payment made and how it was paid, what is owed back to whom,
// petty cash, what is still outstanding, and comments from the staff with their names.
// Pure functions: the server gathers the records and these work out the report, so they are easy to test.

// How a payment was made. Receipts fill this in by themselves: petty cash paid out -> Petty cash; a reimbursement (my own money) ->
// Personal funds. A line the manager adds by hand can be any of these except Personal funds, which always goes through Receipts so
// it is approved and paid back in the normal way.
export const PAID_BY = [
  ['petty', 'Petty cash'],
  ['personal', 'Personal funds (to reimburse)'],
  ['company', 'Company card / bank'],
  ['owed', 'Owed to supplier (on credit)'],
  ['other', 'Other'],
];
export const MANUAL_PAID_BY = PAID_BY.map(([k]) => k).filter(k => k !== 'personal');
export const REPORT_TYPES = [['hospitality', 'Hospitality (cafes and restaurants)'], ['general', 'General (offices and other work)']];   // V0.21: both are called "Daily Report" on screen
const LABEL = Object.fromEntries(PAID_BY);
const STATE = { submitted: 'Waiting for approval', approved: 'Approved', paid: 'Paid' };

const num = (v) => { const n = Number(String(v ?? '').replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : 0; };
const r2 = (n) => Math.round(n * 100) / 100;
const s = (v, n = 300) => String(v ?? '').trim().slice(0, n);
const t5 = (v) => (/^\d{1,2}:\d{2}$/.test(String(v || '')) ? String(v).padStart(5, '0') : '');

// The report type of an organisation. Saved in its setup; when never chosen, Matanataki is General and everyone else Hospitality
// (what they had before V0.21).
export const reportTypeOf = (saved, org) => (saved?.reportType === 'general' || saved?.reportType === 'hospitality' ? saved.reportType : /matanataki/i.test(org || '') ? 'general' : 'hospitality');

// One row the manager adds by hand (kind "payment"), or a staff comment (kind "comment"), checked.
export function cleanGeneralLog(kind, d = {}) {
  if (kind === 'payment') {
    if (d.method === 'personal') throw new Error('Personal money goes through Receipts, so it is approved and paid back.');
    const o = { time: t5(d.time), paidTo: s(d.paidTo, 80), what: s(d.what, 160), category: s(d.category, 40), method: MANUAL_PAID_BY.includes(d.method) ? d.method : 'company', amount: r2(num(d.amount)), receiptNo: s(d.receiptNo, 30), notes: s(d.notes, 200) };
    if (!(o.amount > 0)) throw new Error('How much was it?');
    if (!o.paidTo && !o.what) throw new Error('Who was paid, or what was it for?');
    return o;
  }
  if (kind === 'comment') { const o = { text: s(d.text, 1000) }; if (!o.text) throw new Error('Write or say the comment first.'); return o; }
  throw new Error('Unknown kind');
}

// A receipt (an entry) as a payment line.
function fromEntry(e) {
  const personal = e.kind === 'reimbursement';
  return { id: e.id, source: 'receipt', time: '', paidTo: e.party || '', what: e.description || '', category: e.category || '', method: personal ? 'personal' : 'petty',
    methodLabel: personal ? `Personal funds: ${e.ownerName || 'staff'} (to reimburse)` : 'Petty cash', person: e.ownerName || '', ownerId: e.ownerId || '',
    amount: r2(num(e.amount)), currency: e.currency || 'FJD', receiptNo: e.receipt_no || '', receiptId: e.receiptId || null, state: e.state, stateLabel: STATE[e.state] || e.state || '', notes: e.notes || '' };
}
const fromManual = (x) => ({ id: x.id, source: 'manual', ...x.data, methodLabel: LABEL[x.data.method] || 'Other', person: '', currency: 'FJD', receiptId: null, state: '', stateLabel: '', by: x.by || '' });

// Totals of payment lines, in Fiji dollars (other currencies are listed, never added in).
export function totalsOf(payments) {
  const fj = payments.filter(p => (p.currency || 'FJD') === 'FJD'), byMethod = Object.fromEntries(PAID_BY.map(([k]) => [k, 0])), other = {};
  for (const p of fj) byMethod[p.method] = r2((byMethod[p.method] || 0) + p.amount);
  for (const p of payments.filter(p => (p.currency || 'FJD') !== 'FJD')) other[p.currency] = r2((other[p.currency] || 0) + p.amount);
  return { total: r2(fj.reduce((n, p) => n + p.amount, 0)), count: payments.length, byMethod, otherCurrencies: other };
}
// V0.21.1: money spent, how much of it is approved, and how much is still waiting (Fiji dollars). A line the manager added is counted
// as approved (the manager added it). Paid back means personal funds already returned to the person.
export function summaryOf(lines) {
  const fj = lines.filter(p => (p.currency || 'FJD') === 'FJD'), add = (f) => r2(fj.filter(f).reduce((n, p) => n + p.amount, 0));
  return { spent: add(() => true), count: lines.length, waiting: add(p => p.source === 'receipt' && p.state === 'submitted'), approved: add(p => p.source !== 'receipt' || p.state === 'approved' || p.state === 'paid'),
    paidBack: add(p => p.method === 'personal' && p.state === 'paid'), toReimburse: add(p => p.method === 'personal' && p.state !== 'paid'), pettyOut: add(p => p.method === 'petty') };
}
export const linesOf = (receipts = [], payments = []) => [...receipts.map(fromEntry), ...payments.map(fromManual)];
// Personal funds to pay back, one line per person: claimed, already paid back, still owed.
export function reimburseOf(payments) {
  const m = new Map();
  for (const p of payments.filter(p => p.method === 'personal' && (p.currency || 'FJD') === 'FJD')) {
    const k = p.person || 'staff', o = m.get(k) || { name: k, claimed: 0, approved: 0, paid: 0, waiting: 0, owed: 0 };
    o.claimed = r2(o.claimed + p.amount);
    if (p.state === 'paid') o.paid = r2(o.paid + p.amount); else { o.owed = r2(o.owed + p.amount); if (p.state === 'approved') o.approved = r2(o.approved + p.amount); else o.waiting = r2(o.waiting + p.amount); }
    m.set(k, o);
  }
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
}
// Who worked and when, from clock-in and clock-out. staff: [{ id, name, title, summary (clock.summarise), notes: [{text, place}] }]
export function staffLines(staff, isToday) {
  return staff.map(p => {
    const sm = p.summary, segs = [];
    let from = null;
    for (const e of sm.events || []) { if (e.kind === 'in') from = e.local; if (e.kind === 'out' && from) { segs.push(`${from}–${e.local}`); from = null; } }
    if (from) segs.push(`${from}–${isToday ? 'now' : '?'}`);
    const status = !sm.firstIn ? (isToday ? 'Not in yet' : 'Did not clock in') : sm.state === 'out' ? 'Finished' : sm.state === 'break' ? (isToday ? 'On break' : 'Did not clock out') : isToday ? 'Still working' : 'Did not clock out';
    return { id: p.id, name: p.name, role: p.title || '', from: sm.firstIn || '', to: sm.state === 'out' ? sm.lastOut || '' : '', times: segs.join(', '), rostered: sm.shift?.start && sm.shift?.end ? `${sm.shift.start}–${sm.shift.end}` : '',
      breakMinutes: sm.breakMinutes || 0, workedMinutes: sm.workedMinutes || 0, hours: r2((sm.workedMinutes || 0) / 60), status, work: (p.notes || []).map(n => (typeof n === 'string' ? n : n.text)).filter(Boolean).join(' / ') };
  }).sort((a, b) => (a.from || '99').localeCompare(b.from || '99') || a.name.localeCompare(b.name));
}
function outstandingOf(payments) {
  const out = [];
  for (const p of payments) {
    const who = p.paidTo || p.what || 'payment', amt = `$${p.amount.toFixed(2)}`;
    if (p.method === 'personal' && p.state !== 'paid') out.push({ kind: 'reimburse', id: p.id, text: `Pay back ${p.person || 'staff'} ${amt} (${who})${p.state === 'submitted' ? ', not approved yet' : ''}` });
    else if (p.source === 'receipt' && p.state === 'submitted') out.push({ kind: 'approve', id: p.id, text: `Approve ${p.person || 'staff'}'s petty cash receipt, ${amt} (${who})` });
    if (p.method === 'owed') out.push({ kind: 'owed', id: p.id, text: `Owed to ${p.paidTo || 'supplier'}: ${amt}${p.what ? ` (${p.what})` : ''}` });
    if (p.source === 'receipt' && !p.receiptId) out.push({ kind: 'photo', id: p.id, text: `No receipt photo: ${p.person || 'staff'}, ${amt} (${who})` });
  }
  return out;
}

// The General Daily Report for one organisation and one day.
// receipts: that day's reimbursement and petty_cash_out entries (each with ownerName); pettyIn: that day's petty_cash_in entries;
// payments: the manager's own payment rows; comments: comment rows; pettyMonth: { in, out } for the month so far.
export function buildGeneral({ day, setup = {}, staff = [], receipts = [], pettyIn = [], payments = [], comments = [], signoffs = [], isToday = false, pettyMonth = { in: 0, out: 0 }, pettyAll = null, sentIn = [], monthLines = null }) {
  const lines = [...receipts.map(fromEntry), ...payments.map(fromManual)].sort((a, b) => (a.time || '').localeCompare(b.time || '') || (a.paidTo || '').localeCompare(b.paidTo || ''));
  const totals = totalsOf(lines), reimburse = reimburseOf(lines), people = staffLines(staff, isToday);
  const inToday = r2(pettyIn.filter(e => (e.currency || 'FJD') === 'FJD').reduce((n, e) => n + num(e.amount), 0));
  const petty = { inToday, outToday: totals.byMethod.petty, monthIn: r2(pettyMonth.in), monthOut: r2(pettyMonth.out), monthNet: r2(pettyMonth.in - pettyMonth.out), balance: pettyAll ? r2(pettyAll.in - pettyAll.out) : null };
  const notes = comments.map(c => ({ id: c.id, by: c.by, userId: c.data.userId || '', at: c.at, text: c.data.text })).sort((a, b) => a.at.localeCompare(b.at));
  const hours = r2(people.reduce((n, p) => n + p.workedMinutes, 0) / 60);
  const day$ = summaryOf(lines);
  const glance = { approved: day$.approved, waiting: day$.waiting, staff: people.length, working: people.filter(p => /Still working|On break/.test(p.status)).length, hours, spent: totals.total, payments: lines.length,
    toReimburse: r2(reimburse.reduce((n, r) => n + r.owed, 0)), pettyOut: totals.byMethod.petty, company: totals.byMethod.company, owed: totals.byMethod.owed, comments: notes.length };
  const outstanding = outstandingOf(lines), warnings = [];
  if (Object.keys(totals.otherCurrencies).length) warnings.push(`Some payments are not in Fiji dollars and are not in the totals: ${Object.entries(totals.otherCurrencies).map(([c, v]) => `${c} ${v.toFixed(2)}`).join(', ')}.`);
  if (people.some(p => p.status === 'Did not clock out')) warnings.push('Someone did not clock out, so their hours are short. Fix the time in Schedule & timesheets.');
  return { type: 'general', title: 'Daily Report', day, setup: { companyName: setup.cafeName || '', managerName: setup.managerName || '', managerTitle: setup.managerTitle || '' },
    // V0.21.1: receipts sent in on this day but dated another day (an older receipt, or a date read wrong): listed so nothing sent in
    // goes missing; they count on the day printed on them, not here
    sentIn: sentIn.map(e => ({ ...fromEntry(e), date: e.date })).sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    monthToDate: monthLines ? { from: day.slice(0, 8) + '01', ...summaryOf(monthLines) } : null,
    // V0.21.3: who is at work right now and how long they have worked today (today's report only), and a one-line summary
    atWork: isToday ? { people: people.filter(p => /Still working|On break/.test(p.status)).map(p => ({ id: p.id, name: p.name, role: p.role, since: p.from, hours: p.hours, onBreak: p.status === 'On break' })),
      hoursToday: r2(people.reduce((n, p) => n + p.workedMinutes, 0) / 60) } : null,
    glance, staff: people, payments: lines, totals, reimburse, petty, outstanding, comments: notes, signoffs, warnings, paidBy: PAID_BY, manualPaidBy: MANUAL_PAID_BY };
}

// The General Monthly Report: the month's daily reports added up.
// days: [{ day, report (buildGeneral) }] for every day that had anything; allReceipts: the month's payment lines are inside the days.
export function buildMonthly({ month, days = [], pettyAll = null }) {
  const lines = days.flatMap(d => d.report.payments.map(p => ({ ...p, day: d.day })));
  const totals = totalsOf(lines), reimburse = reimburseOf(lines);
  const cats = new Map(); for (const p of lines.filter(p => (p.currency || 'FJD') === 'FJD')) { const k = p.category || 'Not given', o = cats.get(k) || { category: k, amount: 0, count: 0 }; o.amount = r2(o.amount + p.amount); o.count++; cats.set(k, o); }
  const suppliers = new Map(); for (const p of lines.filter(p => (p.currency || 'FJD') === 'FJD')) { const k = p.paidTo || 'Not given', o = suppliers.get(k) || { name: k, amount: 0, count: 0 }; o.amount = r2(o.amount + p.amount); o.count++; suppliers.set(k, o); }
  const staff = new Map();
  for (const d of days) for (const p of d.report.staff) { const o = staff.get(p.name) || { name: p.name, role: p.role, days: 0, minutes: 0, notClockedOut: 0 }; if (p.workedMinutes > 0) o.days++; o.minutes += p.workedMinutes; if (p.status === 'Did not clock out') o.notClockedOut++; staff.set(p.name, o); }
  const pettyIn = r2(days.reduce((n, d) => n + d.report.petty.inToday, 0));
  const byDay = days.map(d => ({ day: d.day, spent: d.report.totals.total, payments: d.report.payments.length, petty: d.report.totals.byMethod.petty, personal: d.report.totals.byMethod.personal,
    company: d.report.totals.byMethod.company, owed: d.report.totals.byMethod.owed, staff: d.report.staff.filter(p => p.workedMinutes > 0).length, hours: d.report.glance.hours, comments: d.report.comments.length,
    signed: d.report.signoffs.map(x => x.by).join(', ') }));
  const comments = days.flatMap(d => d.report.comments.map(c => ({ ...c, day: d.day })));
  const staffList = [...staff.values()].map(o => ({ ...o, hours: r2(o.minutes / 60) })).sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name));
  return { type: 'general-monthly', title: 'Monthly Report', month, totals, reimburse,
    byCategory: [...cats.values()].sort((a, b) => b.amount - a.amount), bySupplier: [...suppliers.values()].sort((a, b) => b.amount - a.amount).slice(0, 15),
    petty: { in: pettyIn, out: totals.byMethod.petty, net: r2(pettyIn - totals.byMethod.petty), balance: pettyAll ? r2(pettyAll.in - pettyAll.out) : null },
    staff: staffList, hours: r2(staffList.reduce((n, o) => n + o.minutes, 0) / 60), byDay, comments,
    outstanding: days.flatMap(d => d.report.outstanding.map(o => ({ ...o, day: d.day }))),
    glance: { spent: totals.total, payments: lines.length, toReimburse: r2(reimburse.reduce((n, r) => n + r.owed, 0)), reimbursedPaid: r2(reimburse.reduce((n, r) => n + r.paid, 0)),
      daysWithSpending: byDay.filter(d => d.payments).length, daysSigned: byDay.filter(d => d.signed).length, staffHours: r2(staffList.reduce((n, o) => n + o.minutes, 0) / 60), comments: comments.length } };
}
