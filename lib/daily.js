// V0.15: the manager's daily report (from Nathan's "Naivuatolu Cafe Daily Report" draft, v2) and VAT so far.
// Pure functions: the server gathers the day's records and these work out the report, so they are easy to test.

// The draft's Setup sheet, as settings each organisation fills in once (Daily report, Setup).
export const SETUP_DEFAULTS = {
  cafeName: '', managerName: '', managerTitle: '',
  graceMinutes: 5,          // later than this after the rostered start = Late
  float: 100,               // standard opening float in the till (FJ$), used when none is entered
  start: '07:00', finish: '17:00', breakMinutes: 30,   // standard day, used when nobody is rostered
  menu: [['Lamb neck', 'Food'], ['Soup bone', 'Food'], ['Beef curry', 'Food'], ['Tuna roti', 'Food'], ['Custard pie', 'Food'], ['Scone', 'Food'],
    ['Tea', 'Drink'], ['Coffee', 'Drink'], ['Milo', 'Drink'], ['Water', 'Drink']].map(([item, type]) => ({ item, type })),
  expenseCategories: ['Food & produce', 'Meat & fish', 'Drinks & beverages', 'Gas / fuel', 'Cleaning supplies', 'Packaging & takeaway', 'Repairs & maintenance', 'Casual labour', 'Transport', 'Other'],
  complaintTypes: ['Food quality', 'Food temperature', 'Wait time', 'Wrong order', 'Staff service', 'Cleanliness', 'Price / billing', 'Other'],
  paidFrom: ['Till cash', 'Petty cash', 'Bank transfer', 'Card', 'Paid on account'],
  vatRegistered: true, pricesIncludeVat: true,
  // V0.21: which daily report the organisation uses: 'hospitality' (this one: takings, kitchen, VAT) or 'general' (lib/general.js).
  // Left out when never chosen, so lib/general.js reportTypeOf() can pick the default.
};
export const PAY_METHODS = [['cash', 'Cash'], ['card', 'EFTPOS / card'], ['mobile', 'Mobile money (M-PAiSA / MyCash)'], ['account', 'On account / credit'], ['other', 'Other']];
export const LOG_KINDS = ['cashup', 'kitchen', 'expense', 'complaint', 'accident'];

const num = (v) => { const n = Number(String(v ?? '').replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : 0; };
const r2 = (n) => Math.round(n * 100) / 100;
const mins = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
const t5 = (v) => (/^\d{1,2}:\d{2}$/.test(String(v || '')) ? String(v).padStart(5, '0') : '');
const yn = (v) => (/^(y|yes|true|1|io)$/i.test(String(v ?? '').trim()) ? 'Y' : /^(n|no|false|0|sega)$/i.test(String(v ?? '').trim()) ? 'N' : '');
const s = (v, n = 300) => String(v ?? '').trim().slice(0, n);

export function setupOf(saved = {}) {
  const o = { ...SETUP_DEFAULTS, ...saved };
  o.menu = (Array.isArray(o.menu) ? o.menu : []).map(m => ({ item: s(m.item, 60), type: m.type === 'Drink' ? 'Drink' : 'Food' })).filter(m => m.item);
  for (const k of ['expenseCategories', 'complaintTypes', 'paidFrom']) o[k] = (Array.isArray(o[k]) ? o[k] : SETUP_DEFAULTS[k]).map(x => s(x, 40)).filter(Boolean);
  if (!o.paidFrom.includes('Till cash')) o.paidFrom.unshift('Till cash');
  return o;
}
// What a manager types into Setup, checked.
export function cleanSetup(b, cur) {
  const o = { ...cur };
  for (const k of ['cafeName', 'managerName', 'managerTitle']) if (b[k] !== undefined) o[k] = s(b[k], 80);
  for (const k of ['graceMinutes', 'float', 'breakMinutes']) if (b[k] !== undefined) { const n = num(b[k]); if (n < 0 || n > 100000) throw new Error('That number does not look right.'); o[k] = n; }
  for (const k of ['start', 'finish']) if (b[k] !== undefined) { if (!t5(b[k])) throw new Error('Times look like 07:00.'); o[k] = t5(b[k]); }
  if (b.menu !== undefined) o.menu = (Array.isArray(b.menu) ? b.menu : []).slice(0, 80).map(m => ({ item: s(m.item, 60), type: m.type === 'Drink' ? 'Drink' : 'Food' })).filter(m => m.item);
  for (const k of ['expenseCategories', 'complaintTypes', 'paidFrom']) if (b[k] !== undefined) o[k] = (Array.isArray(b[k]) ? b[k] : String(b[k]).split(/\n|,/)).map(x => s(x, 40)).filter(Boolean).slice(0, 40);
  for (const k of ['vatRegistered', 'pricesIncludeVat']) if (b[k] !== undefined) o[k] = !!b[k];
  if (b.reportType !== undefined) { if (!['hospitality', 'general'].includes(b.reportType)) throw new Error('Pick Hospitality or General.'); o.reportType = b.reportType; }   // V0.21
  return setupOf(o);
}
// One row in a log, checked; the fields follow the draft's sheets.
export function cleanLog(kind, d = {}) {
  if (kind === 'cashup') {
    const o = { opened: t5(d.opened), closed: t5(d.closed), weather: s(d.weather, 200), comments: s(d.comments, 2000), countedBy: s(d.countedBy, 60) };
    for (const [k] of PAY_METHODS) o[k] = d[k] === '' || d[k] == null ? null : r2(num(d[k]));
    o.float = d.float === '' || d.float == null ? null : r2(num(d.float));
    o.counted = d.counted === '' || d.counted == null ? null : r2(num(d.counted));
    return o;
  }
  if (kind === 'kitchen') { const o = { item: s(d.item, 60), made: d.made === '' || d.made == null ? null : num(d.made), sold: d.sold === '' || d.sold == null ? null : num(d.sold), notes: s(d.notes, 200) }; if (!o.item) throw new Error('Which menu item?'); return o; }
  if (kind === 'expense') { const o = { paidTo: s(d.paidTo, 80), what: s(d.what, 160), category: s(d.category, 40), receiptNo: s(d.receiptNo, 30), paidFrom: s(d.paidFrom, 30) || 'Till cash', amount: r2(num(d.amount)), notes: s(d.notes, 200) }; if (!(o.amount > 0)) throw new Error('How much was it?'); return o; }
  if (kind === 'complaint') { const o = { time: t5(d.time), guest: s(d.guest, 60), type: s(d.type, 40), text: s(d.text, 400), resolved: yn(d.resolved) || 'N', action: s(d.action, 300) }; if (!o.text) throw new Error('What was the complaint?'); return o; }
  if (kind === 'accident') { const o = { time: t5(d.time), person: s(d.person, 60), who: ['Staff', 'Guest', 'Other'].includes(d.who) ? d.who : 'Staff', where: s(d.where, 80), what: s(d.what, 400), firstAid: yn(d.firstAid) || 'N', action: s(d.action, 300) }; if (!o.what) throw new Error('What happened?'); return o; }
  throw new Error('Unknown kind');
}

// staff: [{ name, title, summary (from clock.summarise) }]; logs: { cashup, kitchen[], expense[], complaint[], accident[] };
// receipts: the day's receipt entries for the organisation (money out)
export function buildReport({ day, setup, staff, logs, receipts, isToday, signoffs = [] }) {
  const S = setup;
  const attendance = staff.map(p => {
    const sm = p.summary, rostered = sm.shift?.start && sm.shift?.end ? sm.shift : (sm.events.length ? { start: S.start, finish: S.finish, standard: true } : null);
    const rs = rostered ? mins(rostered.start) : null, re = rostered ? mins(rostered.end || rostered.finish) : null;
    let status = 'On time';
    if (!sm.firstIn) status = isToday && rs != null && mins(new Date().toTimeString().slice(0, 5)) < rs + S.graceMinutes ? 'Not in yet' : 'Absent / no arrival';
    else {
      const late = rs != null && mins(sm.firstIn) > rs + S.graceMinutes, early = re != null && sm.lastOut && sm.state === 'out' && mins(sm.lastOut) < re - S.graceMinutes;
      status = late && early ? 'Late, left early' : late ? 'Late' : early ? 'Left early' : sm.state !== 'out' ? (isToday ? 'Still in' : 'Did not clock out') : 'On time';
    }
    return { id: p.id, name: p.name, role: p.title || '', rostered: rostered ? `${rostered.start}–${rostered.end || rostered.finish}${rostered.standard ? ' (standard)' : ''}` : '', arrived: sm.firstIn || '', left: sm.lastOut || '',
      breakMinutes: sm.breakMinutes || 0, hours: r2((sm.workedMinutes || 0) / 60), workedMinutes: sm.workedMinutes || 0, status, notes: (p.notes || []).join(' / '), now: sm.state || 'none' };
  });
  const menuType = Object.fromEntries(S.menu.map(m => [m.item.toLowerCase(), m.type]));
  const kitchen = (logs.kitchen || []).map(k => ({ ...k, type: menuType[k.item.toLowerCase()] || 'Food', left: k.made == null && k.sold == null ? null : num(k.made) - num(k.sold) }));
  const sumK = (t, f) => kitchen.filter(k => k.type === t).reduce((n, k) => n + num(k[f]), 0);
  const cu = logs.cashup ? logs.cashup.data : null;
  const takings = PAY_METHODS.map(([k, label]) => ({ key: k, label, amount: cu ? cu[k] : null }));
  const totalTakings = r2(takings.reduce((n, t) => n + num(t.amount), 0));
  // expenses: the manager's own rows plus every receipt for the day (paid out of petty cash or someone's own money)
  const fromReceipts = receipts.map(e => ({ paidTo: e.party || '', what: e.description || '', category: e.category || '', receiptNo: e.receipt_no || '', paidFrom: e.kind === 'petty_cash_out' ? 'Petty cash' : `Own money (${e.ownerName || 'staff'}), to pay back`,
    amount: r2(num(e.amount)), vat: e.vat_amount == null ? null : num(e.vat_amount), notes: e.state === 'approved' || e.state === 'paid' ? '' : 'Receipt not approved yet', fromReceipt: true, id: e.id }));
  const expenses = [...(logs.expense || []).map(x => ({ ...x.data, id: x.id, vat: null })), ...fromReceipts];
  const totalExpenses = r2(expenses.reduce((n, x) => n + num(x.amount), 0));
  const tillOut = r2(expenses.filter(x => x.paidFrom === 'Till cash').reduce((n, x) => n + num(x.amount), 0));
  const float = cu?.float ?? S.float, expected = cu ? r2(num(float) + num(cu.cash) - tillOut) : null;
  const overShort = cu && cu.counted != null ? r2(cu.counted - expected) : null;
  const complaints = (logs.complaint || []).map(x => ({ ...x.data, id: x.id })).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const accidents = (logs.accident || []).map(x => ({ ...x.data, id: x.id })).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const totalHours = r2(attendance.reduce((n, a) => n + a.workedMinutes, 0) / 60);
  // V0.20 (review 24): who is on and who is off. Today: who is clocked in right now (or on a break). Another day: who worked.
  const working = (a) => (isToday ? a.now === 'in' || a.now === 'break' : !!a.arrived);
  const offWhy = (a) => (a.now === 'out' ? 'finished' : /Absent/.test(a.status) ? 'absent' : /Not in yet/.test(a.status) ? 'not in yet' : '');
  const glance = {
    staff: attendance.length, hours: totalHours,
    on: attendance.filter(working).map(a => ({ name: a.name, note: isToday && a.now === 'break' ? 'on break' : isToday ? `since ${a.arrived}` : `${a.arrived}–${a.left || '…'}` })),
    off: attendance.filter(a => !working(a)).map(a => ({ name: a.name, note: isToday ? offWhy(a) : /Absent/.test(a.status) ? 'absent' : '' })),
    late: attendance.filter(a => /Late/.test(a.status)).length, leftEarly: attendance.filter(a => /early/.test(a.status)).length, absent: attendance.filter(a => /Absent/.test(a.status)).length,
    dishesMade: sumK('Food', 'made'), drinksSold: sumK('Drink', 'sold'),
    takings: totalTakings, expenditure: totalExpenses, net: r2(totalTakings - totalExpenses),
    overShort, counted: cu?.counted != null, complaints: complaints.length, unresolved: complaints.filter(c => c.resolved !== 'Y').length, accidents: accidents.length,
  };
  const warnings = [];
  if (!cu) warnings.push('No takings entered for this day yet, so takings and the cash check are blank.');
  else if (cu.counted == null) warnings.push('The cash in the till has not been counted yet.');
  if (fromReceipts.some(x => x.notes)) warnings.push('Some receipts for this day are not approved yet.');
  return { day, setup: { cafeName: S.cafeName, managerName: S.managerName, managerTitle: S.managerTitle },
    opened: cu?.opened || '', closed: cu?.closed || '', weather: cu?.weather || '', comments: cu?.comments || '', countedBy: cu?.countedBy || '',
    glance, attendance, kitchen, kitchenTotals: { foodMade: sumK('Food', 'made'), foodSold: sumK('Food', 'sold'), drinkMade: sumK('Drink', 'made'), drinkSold: sumK('Drink', 'sold') },
    takings, totalTakings, cash: cu ? { float: r2(num(float)), floatStandard: cu.float == null, cashSales: r2(num(cu.cash)), tillOut, expected, counted: cu.counted, overShort } : null,
    expenses, totalExpenses, complaints, accidents, warnings, signoffs, cashupId: logs.cashup?.id || null };
}

// VAT so far: VAT in the takings (sales) less VAT on the receipts (purchases), for today, this week (from Monday) and this month.
export function vatSoFar({ today, rate, setup, takingsByDay, receipts }) {
  // all in UTC, so the computer's own time zone cannot move a day
  const d = new Date(today + 'T00:00:00Z'), monday = new Date(d); monday.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const iso = (x) => x.toISOString().slice(0, 10);
  const ranges = [['today', 'Today', today, today], ['week', 'This week', iso(monday), today], ['month', 'Month to date', today.slice(0, 8) + '01', today]];
  const vatIn = (gross) => (!setup.vatRegistered ? 0 : setup.pricesIncludeVat ? gross * rate / (1 + rate) : gross * rate);
  return { rate, registered: setup.vatRegistered, pricesIncludeVat: setup.pricesIncludeVat, periods: ranges.map(([key, label, from, to]) => {
    const sales = r2(Object.entries(takingsByDay).filter(([k]) => k >= from && k <= to).reduce((n, [, v]) => n + v, 0));
    const rs = receipts.filter(e => e.date >= from && e.date <= to);
    const purchases = r2(rs.reduce((n, e) => n + num(e.amount), 0)), inputVat = r2(rs.reduce((n, e) => n + num(e.vat_amount), 0)), outputVat = r2(vatIn(sales));
    return { key, label, from, to, sales, outputVat, purchases, inputVat, net: r2(outputVat - inputVat), daysWithTakings: Object.keys(takingsByDay).filter(k => k >= from && k <= to).length, receiptsWithoutVat: rs.filter(e => e.vat_amount == null).length };
  }) };
}

// "Say or type" for the daily report. A quick reader that works with no AI (and in tests): cash-up amounts and kitchen lines.
// "Cash 520, EFTPOS 300, M-PAiSA 85, float 100, counted 598" ; "Beef curry made 20 sold 18" ; "opened 7 closed 5".
const MONEY = '\\$?\\s*(\\d+(?:[.,]\\d{1,2})?)';
export function quickRead(text, menu = []) {
  const t = ' ' + String(text || '').toLowerCase().replace(/\s+/g, ' ') + ' ', out = { cashup: {}, kitchen: [] };
  const grab = (re) => { const m = re.exec(t); return m ? r2(num(m[1].replace(',', '.'))) : undefined; };
  const set = (k, v) => { if (v !== undefined) out.cashup[k] = v; };
  set('cash', grab(new RegExp(`\\bcash(?: sales| takings)?\\s*(?:was|is|of|=|:)?\\s*${MONEY}`)));
  set('card', grab(new RegExp(`\\b(?:eftpos|card|cards)\\s*(?:was|is|of|=|:)?\\s*${MONEY}`)));
  set('mobile', grab(new RegExp(`\\b(?:m-?paisa|mpaisa|mycash|my cash|mobile(?: money)?)\\s*(?:was|is|of|=|:)?\\s*${MONEY}`)));
  set('account', grab(new RegExp(`\\b(?:on account|account|credit)\\s*(?:was|is|of|=|:)?\\s*${MONEY}`)));
  set('float', grab(new RegExp(`\\bfloat\\s*(?:was|is|of|=|:)?\\s*${MONEY}`)));
  set('counted', grab(new RegExp(`\\b(?:counted|count|cash in (?:the )?till)\\s*(?:was|is|of|=|:)?\\s*${MONEY}`)));
  const tm = (re) => { const m = re.exec(t); if (!m) return undefined; let h = +m[1], mi = +(m[2] || 0); if (m[3] === 'pm' && h < 12) h += 12; if (!m[3] && re.source.includes('close') && h < 9) h += 12; return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`; };
  const op = tm(/\bopen(?:ed)?(?: at)? (\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/), cl = tm(/\bclose(?:d)?(?: at)? (\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/);
  if (op) out.cashup.opened = op; if (cl) out.cashup.closed = cl;
  const names = [...menu.map(m => m.item)].sort((a, b) => b.length - a.length);
  for (const n of names) {
    const re = new RegExp(`${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^.;]*?(?:made|cooked)\\s*(\\d+)(?:[^.;]*?sold\\s*(\\d+))?`), m = re.exec(t);
    if (m) out.kitchen.push({ item: n, made: +m[1], sold: m[2] != null ? +m[2] : null });
  }
  if (!Object.keys(out.cashup).length) delete out.cashup;
  return out;
}
