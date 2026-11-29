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
