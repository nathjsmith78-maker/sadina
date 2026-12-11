// Unit tests for the verification rules (no network, no keys needed): npm test
import { verifyReceipt } from '../lib/verify.js';
import { extractJson } from '../lib/providers.js';
import assert from 'node:assert';
const S = { vatRate: 0.125, maxAgeDays: 60, today: '2026-11-14' };
const rx = { vendor: 'Fuel Co', date: '2026-11-10', receipt_no: 'A1', total: 58.2, vat_charged: 'Y', vat_amount: 6.47, tin: '1', authenticity: { totals_consistent: true, signs_of_editing: [] } };
const f = { sha256: 'a', ahash: '0000000000000000', hasExif: true };
let r = verifyReceipt({ entry: { id: 1, amount: 58.2, date: '2026-11-10', party: 'Fuel Co', vat_charged: 'Y' }, extracted: rx, file: f, others: [], settings: S });
assert.equal(r.status, 'verified');
r = verifyReceipt({ entry: { id: 1, amount: 60, date: '2026-11-10', party: 'Fuel Co' }, extracted: rx, file: f, others: [], settings: S });
assert.equal(r.status, 'rejected');
r = verifyReceipt({ entry: { id: 1, amount: 58.2, date: '2026-11-10', party: 'Fuel Co' }, extracted: { ...rx, vat_amount: 9 }, file: f, others: [], settings: S });
assert.equal(r.status, 'review');
r = verifyReceipt({ entry: { id: 2, amount: 58.2, date: '2026-11-10', party: 'Fuel Co' }, extracted: rx, file: { ...f, sha256: 'b' }, others: [{ id: 1, date: 'x', party: 'Fuel Co', receipt: { sha256: 'a', ahash: f.ahash, extracted: rx } }], settings: S });
assert.equal(r.status, 'rejected');
r = verifyReceipt({ entry: { id: 1, amount: 58.2, date: '2026-12-01', party: 'Fuel Co' }, extracted: { ...rx, date: '2026-12-01' }, file: f, others: [], settings: S });
assert(r.checks.some(c => c.id === 'date-future'));
assert.deepEqual(extractJson('Sure! ```json\n{"a":{"b":"}"}}\n``` done'), { a: { b: '}' } });

// ---- flags, read-back, sovereign guard
import { computeFlags } from '../lib/flags.js';
import { readbackEn, sayMoney } from '../lib/readback.js';
import { parseNote, replyIntent } from '../lib/providers.js';
const FS = { largeAmount: 200, maxEventHours: 10, dayStart: '05:00', dayEnd: '22:00' };
const flags = (e, same = []) => computeFlags(e, { settings: FS, sameOwnerEvents: same }).map(f => f.id);
assert.deepEqual(flags({ id: 1, kind: 'event', date: 'd', start: '09:00', end: '10:00' }), []);
assert(flags({ id: 1, kind: 'event', date: 'd', start: '04:00', end: '09:00' }).includes('odd-hours'));
assert(flags({ id: 1, kind: 'event', date: 'd', start: '09:00', end: '08:00' }).includes('end-before-start'));
assert(flags({ id: 1, kind: 'event', date: 'd', start: '08:00', end: '20:00' }).includes('long-event'));
assert(flags({ id: 2, kind: 'event', date: 'd', start: '09:30', end: '10:30' }, [{ id: 1, date: 'd', start: '09:00', end: '10:00', title: 'x' }]).includes('overlap'));
assert(flags({ id: 1, kind: 'reimbursement', amount: 450, receiptId: null }).includes('large'));
assert.deepEqual(flags({ id: 1, kind: 'reimbursement', amount: 20, paid_with: 'Personal cash', category: 'Other', receiptId: 'r', verification: { status: 'verified', checks: [] } }), []);
assert.deepEqual(flags({ id: 1, kind: 'reimbursement', amount: 20, receiptId: 'r', verification: { status: 'verified', checks: [] } }), ['no-paid-with', 'no-category']);   // V2: a blank Paid with is flagged
assert(computeFlags({ id: 1, kind: 'reimbursement', amount: 450, receiptId: null }, { settings: FS, sameOwnerEvents: [] }).every(f => f.fix), 'every flag says how to clear it');
// ---- V2 receipt helpers
import { paidWithFrom, matchCategory, draftFromReceipt, missingFor, mergeSpoken, prepareImages } from '../lib/receipt.js';
import sharpT from 'sharp';
assert.equal(paidWithFrom('CASH'), 'Personal cash'); assert.equal(paidWithFrom('eftpos'), 'Personal card'); assert.equal(paidWithFrom('mobile money'), '');
const CATS = ['Office & stationery', 'Fuel & transport', 'Meals & refreshments', 'Other'];
assert.equal(matchCategory('Fuel & transport', CATS), 'Fuel & transport'); assert.equal(matchCategory('fuel', CATS), 'Fuel & transport');
const dr = draftFromReceipt({ vendor: 'RB Patel', total: 64.9, date: '2026-11-19', payment_method: 'cash', suggested_category: 'Meals & refreshments', line_items: [{ description: 'Bread' }, { description: 'Milk' }] }, { expenseCategories: CATS }, '2026-11-20');
assert.equal(dr.paid_with, 'Personal cash'); assert.equal(dr.category, 'Meals & refreshments'); assert.equal(dr.description, 'Bread, Milk');
assert.deepEqual(missingFor({ ...dr, paid_with: '', category: '' }).map(m => m.key), ['category', 'paid_with']);
const mg = mergeSpoken({ ...dr, receiptId: 'r', paid_with: '', amount: 64.9 }, { kind: 'reimbursement', paid_with: 'Personal card', amount: 99, category: 'Other' });
assert.equal(mg.paid_with, 'Personal card'); assert.equal(mg.amount, 64.9, 'the receipt total wins over a spoken amount'); assert.equal(mg.category, 'Other');
assert.equal(mergeSpoken({ ...dr }, { kind: 'reimbursement' }).kind, 'reimbursement');
assert.equal(mergeSpoken({ ...dr }, { kind: 'petty_cash_out' }).kind, 'petty_cash_out');
const tall = await sharpT({ create: { width: 800, height: 6000, channels: 3, background: '#fff' } }).jpeg().toBuffer();
const prep = await prepareImages([tall]);
assert(prep.model.length >= 4, 'a tall receipt is cut into strips the model can read'); assert.equal(prep.display.length, 1);
const sq = await sharpT({ create: { width: 3000, height: 4000, channels: 3, background: '#fff' } }).jpeg().toBuffer();
assert.equal((await prepareImages([sq, sq])).model.length, 2, 'two normal photos -> two parts');
assert.equal(sayMoney(58.2), 'fifty-eight dollars twenty cents');
assert.equal(sayMoney(1), 'one dollar');
assert.match(readbackEn({ kind: 'event', title: 'Team meeting', date: '2026-11-16', start: '09:00', end: '10:30', category: 'Meeting' }, '2026-11-14'), /9 am to 10 30 am/);
assert.equal(replyIntent('no, not yes'), 'unclear');
process.env.ANTHROPIC_API_KEY = 'x'; process.env.SOVEREIGN_HOSTS = 'ai.example.org'; delete process.env.MOCK;
await assert.rejects(() => parseNote('hello', { today: '2026-11-14', weekday: 'Saturday', employee: 'x', langName: 'English', expenseCategories: [], calendarCategories: [], rocks: [] }), /Blocked: api\.anthropic\.com/);

// ---- agent: schema validation and adapters (a fake fetch stands in for the model API)
const { validate } = await import('../lib/agent/schema.js');
const { runAgent, claudeModel, openaiModel } = await import('../lib/agent/loop.js');
const { makeTools } = await import('../lib/agent/tools.js');
assert.equal(typeof validate({ type: 'object', required: ['n'], properties: { n: { type: 'number' } } }, {}), 'string');
assert.deepEqual(validate({ type: 'object', properties: { n: { type: 'number' } } }, { n: 2, evil: 1 }).value, { n: 2 });
assert.equal(typeof validate({ type: 'object', properties: { k: { type: 'string', enum: ['a'] } } }, { k: 'b' }), 'string');
const fakeTools = makeTools({ db: { getSettings: () => ({ expenseCategories: ['x'], calendarCategories: ['y'] }) }, clean: (k, a) => a, reverify() {}, refreshFlags() {}, todayStr: () => '2026-11-14', readbackEn: () => 'x' });
assert.ok(!fakeTools.all.some(t => /save|approve|delete|paid|create/i.test(t.name)), 'no tool may save, approve, delete or pay');
assert.deepEqual(fakeTools.forLevel(1).map(t => t.name).filter(n => /memory|remember/.test(n)), []);
const calls = []; const audit = (a, d) => calls.push([a, d]);
const ctx = { user: { id: 'u', workspace_id: 'w' }, state: {}, sessionId: 's' };
// a model that asks for a tool above the level, a bad argument, and an unknown tool
let n = 0;
const bm = async () => ++n === 1 ? { toolCalls: [{ id: '1', name: 'remember', args: { key: 'language', value: 'x' } }, { id: '2', name: 'nope', args: {} }, { id: '3', name: 'find_past_entries', args: { days: 9999 } }] } : { text: 'done' };
const res = await runAgent({ model: bm, tools: fakeTools, level: 1, ctx, messages: [{ role: 'user', text: 'hi' }], system: '', audit });
assert.equal(res.text, 'done'); assert.equal(calls.filter(c => c[0] === 'agent-refused-tool').length, 2); assert.ok(res.log.includes('bad-args: find_past_entries'));
// Claude adapter: tool_use and tool_result shapes
let sent; globalThis.fetch = async (u, o) => { sent = { u, body: JSON.parse(o.body) }; return { ok: true, text: async () => JSON.stringify(sent.u.includes('anthropic') ? { content: [{ type: 'tool_use', id: 't1', name: 'get_options', input: {} }] } : { choices: [{ message: { content: null, tool_calls: [{ id: 't1', type: 'function', function: { name: 'get_options', arguments: '{}' } }] } }] }) }; };
delete process.env.SOVEREIGN_HOSTS;
const hist = [{ role: 'user', text: 'a' }, { role: 'assistant', text: '', toolCalls: [{ id: 'x', name: 'get_options', args: {} }] }, { role: 'tool', results: [{ id: 'x', name: 'get_options', content: { ok: 1 } }] }];
let out = await claudeModel({ apiKey: 'k', model: 'm' })({ system: 's', messages: hist, tools: fakeTools.forLevel(1) });
assert.equal(out.toolCalls[0].name, 'get_options'); assert.equal(sent.body.messages[2].content[0].type, 'tool_result'); assert.ok(sent.body.tools[0].input_schema);
out = await openaiModel({ apiKey: 'k', model: 'm', baseUrl: 'https://ai.example.org/v1' })({ system: 's', messages: hist, tools: fakeTools.forLevel(1) });
assert.equal(out.toolCalls[0].name, 'get_options'); assert.equal(sent.body.messages.at(-1).role, 'tool'); assert.equal(sent.body.tools[0].type, 'function');
process.env.SOVEREIGN_HOSTS = 'ai.example.org';
await assert.rejects(() => claudeModel({ apiKey: 'k', model: 'm' })({ system: '', messages: hist, tools: [] }), /Blocked: api\.anthropic\.com/);
console.log('all tests passed');

// ---- V3 VAT checks
{
  const base = { vendor: 'Shop', total: 57.33, vat_charged: 'Y', tin: '1', date: '2026-11-10', authenticity: {} };
  const chk = (x, entry = {}) => verifyReceipt({ entry: { id: 9, amount: 57.33, date: '2026-11-10', party: 'Shop', ...entry }, extracted: { ...base, ...x }, file: { sha256: 'v3', ahash: '00' }, others: [], settings: { vatRate: 0.125 } }).checks.find(c => c.id === 'vat-math');
  assert.equal(chk({ vat_amount: 6.37 }).level, 'ok', '12.5% of 57.33 is 6.37');
  assert.equal(chk({ vat_amount: 6.24 }).level, 'info', 'lower VAT (zero-rated items) is not a warning');
  assert.equal(chk({ vat_amount: 7.5 }).level, 'warn', 'VAT above the full-rate share is a warning');
  assert.equal(chk({ vat_amount: 6.24 }, { vat_amount: 6.37 }).level, 'ok', 'a hand-corrected VAT is what gets checked');
  assert.equal(chk({ vat_amount: 4.0, zero_rated_amount: 21.33 }).level, 'ok', 'zero-rated items taken out of the base');
  const t = (x) => verifyReceipt({ entry: { id: 9, amount: 57.33, date: '2026-11-10', party: 'Shop' }, extracted: { ...base, vat_amount: 6.37, ...x }, file: { sha256: 'v3b', ahash: '00' }, others: [], settings: { vatRate: 0.125 } }).checks.find(c => c.id === 'totals');
  assert.equal(t({ line_items: [{ amount: 50 }, { amount: 7.33 }], authenticity: { totals_consistent: false } }), undefined, 'our own sum overrules a wrong "does not add up"');
  assert.equal(t({ line_items: [{ amount: 50 }], authenticity: { totals_consistent: false } }).level, 'warn', 'a real mismatch is a warning, not a fail');
}
console.log('V3 checks passed');

// ---- V1.0 clock and VAT
{
  const { summarise, allowedNext } = await import('../lib/clock.js');
  const ev = (k, t) => ({ kind: k, local: t });
  const day = [ev('in', '08:05'), ev('break_start', '12:00'), ev('break_end', '12:45'), ev('out', '16:30')];
  const s = summarise(day, [{ start: '08:00', end: '17:00' }], null);
  assert.equal(s.workedMinutes, 7 * 60 + 40); assert.equal(s.breakMinutes, 45);
  assert.deepEqual(s.flags.map(f => f.id), ['left-early'], 'within 10 min grace is not late; leaving 30 min early is flagged');
  assert.deepEqual(allowedNext([]), ['in']); assert.deepEqual(allowedNext([ev('in', '08:00')]), ['break_start', 'out']); assert.deepEqual(allowedNext([ev('in', '08:00'), ev('break_start', '10:00')]), ['break_end']);
  const live = summarise([ev('in', '08:30')], [{ start: '08:00', end: '17:00' }], '10:00');
  assert.equal(live.workedMinutes, 90); assert.ok(live.flags.some(f => f.id === 'late'));
  assert.ok(summarise([], [{ start: '08:00', end: '17:00' }], '09:00').flags.some(f => f.id === 'not-in'));
  assert.ok(summarise([ev('in', '08:00')], [], null).flags.some(f => f.id === 'no-finish'));
}
{
  const vat = await import('../lib/vat.js');
  assert.equal(vat.parseDate('14/07/2025'), '2025-07-14'); assert.equal(vat.parseDate('14 Jul 2025'), '2025-07-14'); assert.equal(vat.parseDate(45852), '2025-07-14');
  assert.equal(vat.parseAmount('(1,234.50)'), -1234.5); assert.equal(vat.parseAmount('$56.25'), 56.25);
  const rows = [['Sales Tax Report'], [], ['Date', 'Type', 'Reference', 'Net', 'Tax', 'Gross'],
    ['01/07/2025', 'Sales', 'Takings', '400.00', '50.00', '450.00'], ['02/07/2025', 'Sales', 'Takings', '800.00', '100.00', '900.00'],
    ['02/07/2025', 'Purchases', 'Market', '160.00', '20.00', '180.00'], ['15/08/2025', 'Sales', 'Takings', '80.00', '10.00', '90.00'], ['', 'Total', '', '', '180', '']];
  const cols = vat.detectColumns(rows); assert.equal(cols.headerRow, 2); assert.equal(cols.tax, 4);
  const { lines, skipped } = vat.toLines(rows, cols); assert.equal(lines.length, 4); assert.equal(skipped, 1);
  const s = vat.summary(lines, '2025-07-02', 'quarterly', { '2025-Q3': 135 });
  assert.equal(s.today.owing, 80); assert.equal(s.setAside, 100); assert.equal(s.month.owing, 130); assert.equal(s.quarter.owing, 130);
  const q3 = s.periods.find(p => p.period === '2025-Q3'); assert.equal(q3.owing, 140); assert.equal(q3.gap, 5);
}
console.log('V1.0 clock and VAT checks passed');

// ---- V0.14: one sentence, several times -> several schedule items
import { readPlan } from '../lib/when.js';
const plan = (t) => readPlan(t, '2026-11-24').map(x => `${x.date} ${x.start}-${x.end} ${x.title}`);
assert.deepEqual(plan("Tomorrow at 2 o'clock I'm going to feed the chickens, 3 o'clock collect the eggs, then at 4.30 lock up"),
  ['2026-11-25 14:00-15:00 Feed the chickens', '2026-11-25 15:00-16:30 Collect the eggs', '2026-11-25 16:30-17:30 Lock up']);
assert.deepEqual(plan('feed the chickens at 2, collect eggs at 3 and lock up at 5pm'), ['2026-11-24 14:00-15:00 Feed the chickens', '2026-11-24 15:00-17:00 Collect eggs', '2026-11-24 17:00-18:00 Lock up']);
assert.deepEqual(plan('9am open the cafe, 10:30 meeting with Jodi, half past 12 lunch, from 2 to 4 weeding'),
  ['2026-11-24 09:00-10:30 Open the cafe', '2026-11-24 10:30-12:30 Meeting with Jodi', '2026-11-24 12:30-14:00 Lunch', '2026-11-24 14:00-16:00 Weeding']);
assert.deepEqual(plan('I need to feed 20 chickens and buy 3 bags'), [], 'plain numbers are not times');
assert.deepEqual(plan('Saturday 8 to 4'), [], 'one shift is not a plan');
assert.deepEqual(plan('every weekday in December, 9 to 2'), []);
import { langIntent } from '../lib/providers.js';
assert.equal(langIntent('English please'), 'en'); assert.equal(langIntent('vakavalagi'), 'en'); assert.equal(langIntent('Vakaviti'), 'fj'); assert.equal(langIntent('hindi mein'), 'hif'); assert.equal(langIntent('yes'), null);
import { checkPassword } from '../lib/auth.js';
assert.throws(() => checkPassword('short')); assert.throws(() => checkPassword('aaaaaaaaaa')); assert.throws(() => checkPassword('password123')); assert.equal(checkPassword('blue boat Savusavu'), 'blue boat Savusavu');
console.log('V0.14 unit tests passed');

// ---- V0.15: daily report sums and VAT periods
import { buildReport, setupOf, vatSoFar, quickRead } from '../lib/daily.js';
{
  const S = setupOf({});
  const rep = buildReport({ day: '2026-11-19', setup: S, isToday: false, receipts: [{ kind: 'petty_cash_out', amount: 24.95, vat_amount: 2.77, party: 'Hardware shop', state: 'approved' }],
    staff: [{ name: 'Staff B', summary: { firstIn: '07:20', lastOut: '16:30', state: 'out', workedMinutes: 520, breakMinutes: 30, shift: null, events: [1] } }],
    logs: { cashup: { id: 'c', data: { cash: 645.5, card: 380, mobile: 110, account: 0, other: null, float: 100, counted: 690.4 } }, kitchen: [{ item: 'Beef curry', made: 20, sold: 17 }, { item: 'Tea', made: 40, sold: 38 }],
      expense: [{ id: 'e1', data: { paidTo: 'Market', amount: 46.5, paidFrom: 'Till cash' } }, { id: 'e2', data: { paidTo: 'Fiji Gas', amount: 3.6, paidFrom: 'Till cash' } }, { id: 'e3', data: { paidTo: 'Fish', amount: 162, paidFrom: 'Bank transfer' } }], complaint: [], accident: [] } });
  assert.equal(rep.totalTakings, 1135.5); assert.equal(rep.cash.tillOut, 50.1); assert.equal(rep.cash.expected, 695.4); assert.equal(rep.cash.overShort, -5);   // the draft's 19 Nov example
  assert.equal(rep.totalExpenses, 237.05); assert.equal(rep.attendance[0].status, 'Late, left early'); assert.equal(rep.glance.dishesMade, 20); assert.equal(rep.glance.drinksSold, 38);
  const v = vatSoFar({ today: '2026-11-24', rate: 0.125, setup: S, takingsByDay: { '2026-11-22': 100, '2026-11-23': 225, '2026-11-24': 112.5, '2026-11-01': 1000 }, receipts: [{ date: '2026-11-24', amount: 22.5, vat_amount: 2.5 }] });
  assert.deepEqual(v.periods.map(p => [p.from, p.sales]), [['2026-11-24', 112.5], ['2026-11-23', 337.5], ['2026-11-01', 1437.5]], 'the week starts on Monday 23 November');
  assert.equal(v.periods[0].outputVat, 12.5); assert.equal(v.periods[0].net, 10);
  assert.deepEqual(quickRead('cash $520, eftpos 300, mycash 85, float 100, counted 598', S.menu).cashup, { cash: 520, card: 300, mobile: 85, float: 100, counted: 598 });
  console.log('V0.15 daily report checks passed');
}
// V0.20.5: on OpenAI, each voice name keeps its own voice, even with TTS_VOICE set (Railway had TTS_VOICE=alloy)
{
  const keep = { ...process.env };
  Object.assign(process.env, { TTS_BASE_URL: 'https://api.openai.com/v1', TTS_API_KEY: 'sk-test', TTS_MODEL: 'tts-1', TTS_VOICE: 'alloy' });
  const { voiceFor } = await import('../lib/providers.js');
  assert.deepEqual(['us_f', 'us_m', 'uk_f', 'uk_m', 'hi_f', 'hi_m'].map(k => voiceFor(k, 'en')), ['nova', 'echo', 'shimmer', 'fable', 'coral', 'onyx']);
  assert.equal(voiceFor('us_f', 'hif'), 'coral', 'Fiji Hindi: the Hindi lady'); assert.equal(voiceFor('', 'en'), 'nova', 'April unless picked');
  process.env.TTS_VOICE_UK_M = 'ash'; assert.equal(voiceFor('uk_m', 'en'), 'ash', 'one voice can still be changed in the settings');
  for (const k of Object.keys(process.env)) if (!(k in keep)) delete process.env[k]; Object.assign(process.env, keep);
  console.log('V0.20.5 voice checks passed');
}

// ---- V0.21: the General Daily Report and the General Monthly Report (pure parts)
{
  const { buildGeneral, buildMonthly, cleanGeneralLog, reportTypeOf } = await import('../lib/general.js');
  assert.equal(reportTypeOf(undefined, 'Matanataki Pte Ltd'), 'general', 'Matanataki starts on General');
  assert.equal(reportTypeOf(undefined, 'Naivuatolu Co-operative'), 'hospitality', 'everyone else keeps Hospitality');
  assert.equal(reportTypeOf({ reportType: 'hospitality' }, 'Matanataki Pte Ltd'), 'hospitality', 'a saved choice wins');
  assert.throws(() => cleanGeneralLog('payment', { paidTo: 'X', amount: 5, method: 'personal' }), /Receipts/);
  assert.throws(() => cleanGeneralLog('payment', { paidTo: 'X', amount: 0 }), /How much/);
  assert.throws(() => cleanGeneralLog('comment', { text: '  ' }), /comment/);
  const day = '2026-12-02', ev = (kind, local) => ({ kind, local });
  const staff = [{ id: 'a', name: 'Ana', title: 'Associate', notes: [{ text: 'Office: filing' }], summary: { events: [ev('in', '08:00'), ev('break_start', '12:00'), ev('break_end', '12:30'), ev('out', '16:30')], state: 'out', firstIn: '08:00', lastOut: '16:30', workedMinutes: 480, breakMinutes: 30, shift: null } },
    { id: 'b', name: 'Bill', title: '', summary: { events: [ev('in', '09:15')], state: 'in', firstIn: '09:15', lastOut: null, workedMinutes: 300, breakMinutes: 0, shift: null } }];
  const receipts = [{ id: 'r1', kind: 'reimbursement', ownerName: 'Ana', amount: 40, party: 'Fuel Co', category: 'Fuel', state: 'approved', receiptId: 'x' },
    { id: 'r2', kind: 'reimbursement', ownerName: 'Ana', amount: 10, party: 'Shop', state: 'paid', receiptId: 'y' },
    { id: 'r3', kind: 'petty_cash_out', ownerName: 'Bill', amount: 15.5, party: 'Post', state: 'submitted', receiptId: null },
    { id: 'r4', kind: 'reimbursement', ownerName: 'Bill', amount: 20, currency: 'AUD', party: 'Online', state: 'submitted', receiptId: 'z' }];
  const payments = [{ id: 'p1', by: 'Manager', data: cleanGeneralLog('payment', { paidTo: 'Vodafone', amount: 99, method: 'company' }) }, { id: 'p2', by: 'Manager', data: cleanGeneralLog('payment', { paidTo: 'Hardware', what: 'Paint', amount: 60, method: 'owed' }) }];
  const comments = [{ id: 'c2', by: 'Bill', at: '2026-12-02T03:00:00Z', data: { text: 'Printer out of ink', userId: 'b' } }, { id: 'c1', by: 'Ana', at: '2026-12-02T01:00:00Z', data: { text: 'Courier came late', userId: 'a' } }];
  const g = buildGeneral({ day, staff, receipts, pettyIn: [{ amount: 100 }], payments, comments, pettyMonth: { in: 300, out: 120 }, pettyAll: { in: 1000, out: 700 } });
  assert.equal(g.totals.total, 224.5, 'FJD only: 40 + 10 + 15.50 + 99 + 60');
  assert.deepEqual(g.totals.byMethod, { petty: 15.5, personal: 50, company: 99, owed: 60, other: 0 });
  assert.deepEqual(g.totals.otherCurrencies, { AUD: 20 }); assert.ok(g.warnings.some(w => /AUD 20.00/.test(w)));
  assert.deepEqual(g.reimburse.map(r => [r.name, r.claimed, r.paid, r.owed]), [['Ana', 50, 10, 40]]);
  assert.equal(g.glance.toReimburse, 40); assert.equal(g.glance.hours, 13);
  assert.equal(g.staff[0].times, '08:00–16:30'); assert.equal(g.staff[0].status, 'Finished'); assert.equal(g.staff[0].work, 'Office: filing');
  assert.equal(g.staff[1].status, 'Did not clock out', 'not today');
  assert.deepEqual(g.comments.map(c => c.by), ['Ana', 'Bill'], 'comments in time order, with names');
  assert.ok(g.outstanding.some(o => o.kind === 'reimburse' && /Ana \$40\.00/.test(o.text)));
  assert.ok(g.outstanding.some(o => o.kind === 'approve' && /Bill/.test(o.text))); assert.ok(g.outstanding.some(o => o.kind === 'owed' && /Hardware/.test(o.text)));
  assert.ok(g.outstanding.some(o => o.kind === 'photo' && /15\.50/.test(o.text)));
  assert.deepEqual([g.petty.inToday, g.petty.outToday, g.petty.monthNet, g.petty.balance], [100, 15.5, 180, 300]);
  assert.ok(!JSON.stringify(g).includes('vat'), 'no VAT on the General report');
  const m = buildMonthly({ month: '2026-12', days: [{ day, report: g }, { day: '2026-12-03', report: buildGeneral({ day: '2026-12-03', receipts: [{ id: 'r5', kind: 'reimbursement', ownerName: 'Ana', amount: 5, category: 'Fuel', state: 'submitted' }] }) }] });
  assert.equal(m.totals.total, 229.5); assert.equal(m.glance.toReimburse, 45); assert.equal(m.glance.reimbursedPaid, 10);
  assert.equal(m.byCategory[0].category, 'Not given'); assert.equal(m.byCategory.find(c => c.category === 'Fuel').amount, 45);
  assert.deepEqual(m.staff.map(s => [s.name, s.days, s.hours]), [['Ana', 1, 8], ['Bill', 1, 5]]);
  assert.equal(m.byDay.length, 2); assert.equal(m.comments.length, 2); assert.equal(m.petty.in, 100);
  console.log('V0.21 general report checks passed');
}

// ---- V0.21.1: receipt dates are day first; spent, approved and waiting
{
  const { receiptDate, dateSwap } = await import('../lib/receipt.js');
  const { summaryOf, linesOf } = await import('../lib/general.js');
  const T = '2026-12-03';
  assert.equal(receiptDate('2026-03-12', T), '2026-12-03', '12 March read for 3 December');
  assert.equal(receiptDate('2026-01-12', T), '2026-12-01', 'month-first misread of 1 December');
  assert.equal(receiptDate('2026-11-20', T), '2026-11-20'); assert.equal(receiptDate('2026-05-05', T), '2026-05-05'); assert.equal(receiptDate('2026-12-25', T), T, 'after today: today');
  assert.equal(receiptDate('2026-07-12', T), '2026-07-12', 'swapping would be after today: kept'); assert.equal(receiptDate(null, T), T);
  assert.equal(dateSwap('2026-03-12', T), '2026-12-03'); assert.equal(dateSwap('2026-12-25', T), null, 'a future date is not hidden'); assert.equal(dateSwap(T, T), null);
  const L = linesOf([{ id: 1, kind: 'reimbursement', amount: 10, state: 'submitted' }, { id: 2, kind: 'reimbursement', amount: 20, state: 'approved' }, { id: 3, kind: 'reimbursement', amount: 5, state: 'paid' }, { id: 4, kind: 'petty_cash_out', amount: 4, state: 'approved' }, { id: 5, kind: 'reimbursement', amount: 9, currency: 'NZD', state: 'submitted' }],
    [{ id: 'm', by: 'M', data: { paidTo: 'X', amount: 100, method: 'company' } }]);
  assert.deepEqual(summaryOf(L), { spent: 139, count: 6, waiting: 10, approved: 129, paidBack: 5, toReimburse: 30, pettyOut: 4 });
  console.log('V0.21.1 receipt date and approval checks passed');
}

// ---- V0.21.3: the type of work
{
  const { pickWorkType, cleanWorkTypes, DEFAULT_WORK_TYPES: D } = await import('../lib/worktypes.js');
  assert.equal(pickWorkType('meetings', 'whatever', D), 'Meetings'); assert.equal(pickWorkType('Surfing', 'had a meeting', D), '', 'a pick not on the list is not guessed');
  assert.equal(pickWorkType('', 'Sorted the invoices and emails', D), 'Admin'); assert.equal(pickWorkType('', 'Flew to Suva', D), 'Travel');
  assert.equal(pickWorkType('', 'Site inspection at Namaka', D), 'Site visit'); assert.equal(pickWorkType('', 'Zoom with the bank', D), 'Meetings'); assert.equal(pickWorkType('', 'Cleaned up', D), '');
  assert.equal(pickWorkType('', 'Did the stocktake', [...D, 'Stocktake']), 'Stocktake', 'a type the manager added is found by its name');
  assert.equal(pickWorkType('', 'Admin for the site visit', ['Site visit', 'Admin']), 'Site visit', 'the list order wins');
  assert.deepEqual(cleanWorkTypes(' Admin \n\nadmin\nTravel '), ['Admin', 'Travel']); assert.throws(() => cleanWorkTypes([]), /at least one/);
  console.log('V0.21.3 work type checks passed');
}

// ---- V0.21.4/0.21.5: a run of days said with a start and an end
{
  const { readDays, readTimes, readSchedule } = await import('../lib/when.js');
  const T = '2026-11-28', D = (t) => readDays(t, T)?.days || null;
  const ex = readDays('please add a shift from monday 1st december from 9am to 5pm until friday', T);
  assert.deepEqual(ex.days, ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'], 'the date wins; until Friday');
  assert.match(ex.note, /1 December is a Tuesday/); assert.deepEqual(readTimes(ex.rest), { start: '09:00', end: '17:00' });
  assert.deepEqual(D('Monday 1st December to Friday 5th December 9am to 5pm'), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  assert.equal(D('starting Monday 1 December, 9 to 5, through to Friday').length, 4);
  assert.deepEqual(D('from tomorrow until Thursday 7am to 3pm'), ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03']);
  assert.equal(D('every weekday until the 12th 8 to 4').at(-1), '2026-12-11', 'weekdays only, up to the 12th');
  assert.deepEqual(D('from 3 December to 10 December except Sunday 8 to 4'), ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10']);
  // unchanged: plain weekday ranges are the next four weeks; one day is one day
  assert.equal(D('Monday to Friday 10 to 4').length, 20); assert.equal(D('starting Wednesday till Saturday 10 to 6').length, 16); assert.equal(D('Saturday 8 to 4'), null);
  assert.equal(D('from the 1st to the 5th of December, 9 to 5').length, 5);
  assert.deepEqual(readSchedule('please add a shift from monday 1st december from 9am to 5pm until friday', T).map(g => [g.days.length, g.start, g.end]), [[4, '09:00', '17:00']], 'voice only too');
  console.log('V0.21.5 date range checks passed');
}

// ---- V0.21.6: metrics
{
  const { summarise, deviceOf, maskIp, flagOf } = await import('../lib/metrics.js');
  assert.equal(deviceOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1', true), 'iPhone · Safari · Home Screen app');
  assert.equal(deviceOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36'), 'Windows · Chrome');
  assert.equal(maskIp('202.62.10.77'), '202.62.10.0'); assert.equal(maskIp('::ffff:8.8.8.8'), '8.8.8.0'); assert.equal(maskIp('2001:db8:85a3:0:0:8a2e:370:7334'), '2001:db8:85a3::');
  assert.equal(flagOf('FJ'), '🇫🇯');
  const users = [{ id: 'a', name: 'Ana', org: 'M', role: 'worker', active: 1 }, { id: 'b', name: 'Bill', org: 'M', role: 'worker', active: 1 }, { id: 'c', name: 'Cee', org: 'M', role: 'ceo', active: 1 }];
  const sessions = [{ user_id: 'a', started_at: '2026-12-01T01:00:00Z', last_seen_at: '2026-12-01T01:30:00Z', minutes: 30, country: 'FJ', device: 'iPhone · Safari', screens: '{"receipts":20,"chat":10}' },
    { user_id: 'a', started_at: '2026-12-02T01:00:00Z', last_seen_at: '2026-12-02T01:10:00Z', minutes: 10, country: 'NZ', device: 'iPhone · Safari', screens: '{"chat":10}' },
    { user_id: 'b', started_at: '2026-12-02T03:00:00Z', last_seen_at: '2026-12-02T03:05:00Z', minutes: 5, country: 'FJ', device: 'Android phone · Chrome', screens: { time: 5 }, estimated: true }];
  const logins = [{ user_id: 'a', at: '2026-12-01T00:59:00Z', ok: 1, country: 'FJ' }, { user_id: 'b', name_tried: 'Bill', at: '2026-12-02T02:00:00Z', ok: 0 }, { user_id: null, name_tried: 'Bil', at: '2026-12-02T02:01:00Z', ok: 0 }];
  const m = summarise({ users, sessions, logins, days: ['2026-12-01', '2026-12-02'], dayOf: (iso) => iso.slice(0, 10), now: '2026-12-02T03:06:00Z' });
  assert.deepEqual([m.tiles.activePeople, m.tiles.minutes, m.tiles.sessions, m.tiles.signIns, m.tiles.failed, m.tiles.countries, m.tiles.onlineNow], [2, 45, 3, 1, 2, 2, 1]);
  assert.deepEqual(m.people.map(p => [p.name, p.minutes, p.daysActive]), [['Ana', 40, 2], ['Bill', 5, 1], ['Cee', 0, 0]]);
  assert.deepEqual(m.neverUsed.map(p => p.name), ['Cee']); assert.equal(m.people[0].avgSession, 20);
  assert.deepEqual(m.countries.map(c => [c.code, c.minutes]), [['FJ', 35], ['NZ', 10]]);
  assert.deepEqual(m.screens.map(s => [s.screen, s.minutes]).sort(), [['chat', 20], ['receipts', 20], ['time', 5]]);
  assert.deepEqual(m.days.map(d => [d.people, d.minutes, d.signIns]), [[1, 30, 1], [2, 15, 0]]);
  assert.deepEqual(m.failedByName.map(f => [f.name, f.count]), [['Bill', 1], ['Bil', 1]]);
  console.log('V0.21.6 metrics checks passed');
}

// ---- V0.21.7: encrypted backups
{
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), crypto = await import('node:crypto');
  const { lock, unlock, isLocked, backupKey, runBackup, lockOld, readBackupState } = await import('../lib/backup.js');
  const { DatabaseSync } = await import('node:sqlite');
  const k = crypto.randomBytes(32), box = lock(Buffer.from('Vinaka'), k);
  assert.ok(isLocked(box)); assert.equal(unlock(box, k).toString(), 'Vinaka'); assert.ok(!box.includes(Buffer.from('Vinaka')), 'not readable');
  assert.throws(() => unlock(box, crypto.randomBytes(32)), /wrong key/); const bad = Buffer.from(box); bad[20] ^= 1; assert.throws(() => unlock(bad, k), /changed or damaged/);
  assert.equal(backupKey(k.toString('base64')).toString('hex'), k.toString('hex')); assert.throws(() => backupKey('short'), /too short/);
  assert.equal(backupKey('a long passphrase of our own here').length, 32); assert.equal(backupKey(''), null);
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'sdbk-')), data = path.join(t, 'data'); fs.mkdirSync(path.join(data, 'media'), { recursive: true });
  fs.writeFileSync(path.join(data, 'media', 'a.jpg'), Buffer.from('photo bytes')); const db = new DatabaseSync(path.join(data, 'mpl.sqlite')); db.exec('CREATE TABLE x(v); INSERT INTO x VALUES (1)');
  const keep = { d: process.env.BACKUP_DIR, k: process.env.BACKUP_KEY }; process.env.BACKUP_DIR = path.join(t, 'bk');
  delete process.env.BACKUP_KEY; let r = runBackup(data, db); assert.equal(r.error, null); assert.equal(r.encrypted, false); assert.equal(readBackupState(data).encrypted, false);
  process.env.BACKUP_KEY = k.toString('base64'); r = runBackup(data, db); assert.equal(r.error, null); assert.ok(r.file.endsWith('.sqlite.enc')); assert.ok(!fs.existsSync(r.file.replace(/\.enc$/, '')), "today's unlocked copy replaced");
  assert.ok(fs.existsSync(path.join(t, 'bk', 'files', 'media', 'a.jpg.enc'))); assert.equal(readBackupState(data).encrypted, true);
  assert.equal(new DatabaseSync(':memory:') && unlock(fs.readFileSync(r.file), k).subarray(0, 15).toString(), 'SQLite format 3', 'the copy opens with the key');
  assert.deepEqual(lockOld(k, path.join(t, 'bk')), { locked: 1, skipped: 0 }, 'the older unlocked photo copy is locked');
  assert.ok(!fs.existsSync(path.join(t, 'bk', 'files', 'media', 'a.jpg')));
  process.env.BACKUP_KEY = 'short'; r = runBackup(data, db); assert.match(r.error, /too short/, 'a bad key makes no backup rather than one nobody can open');
  db.close(); fs.rmSync(t, { recursive: true, force: true }); if (keep.d === undefined) delete process.env.BACKUP_DIR; else process.env.BACKUP_DIR = keep.d; if (keep.k === undefined) delete process.env.BACKUP_KEY; else process.env.BACKUP_KEY = keep.k;
  console.log('V0.21.7 encrypted backup checks passed');
}
