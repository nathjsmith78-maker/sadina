// The agent's tool registry. This is the single place that defines what the model is allowed to do.
//
// HARD RULES (enforced by what exists here, not by asking the model nicely):
//  - There is NO tool that saves, edits, deletes, approves or pays anything. The model can only PROPOSE a record.
//    Saving happens in /api/agent/confirm after the person's own yes, using the person's own sign-in.
//  - Every tool is scoped to the signed-in person's own records and workspace.
//  - Every tool has a minimum autonomy level; a person at level 1 never gets the memory tools, and so on.
//  - Memory can only hold a short allow-list of keys (habits and defaults), never free text about a person.
import crypto from 'node:crypto';
import { LANGS } from '../auth.js';

const MEMORY_KEY = /^(paid_with|category:[a-z0-9 &'-]{1,40}|vendor:[a-z0-9 &'-]{1,40}|hours:(mon|tue|wed|thu|fri|sat|sun)|language)$/;
const MAX_MEMORIES = 50;

export const RECORD_FIELDS = {
  kind: { type: 'string', enum: ['reimbursement', 'petty_cash_out', 'petty_cash_in', 'event'] },
  date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }, party: { type: 'string', maxLength: 80 }, description: { type: 'string', maxLength: 160 },
  category: { type: 'string', maxLength: 60 }, paid_with: { type: 'string', enum: ['Personal card', 'Personal cash', 'Personal bank transfer'] },
  amount: { type: 'number', minimum: 0, maximum: 100000 }, vat_charged: { type: 'string', enum: ['Y', 'N'] }, receipt_no: { type: 'string', maxLength: 40 }, notes: { type: 'string', maxLength: 200 },
  start: { type: 'string', pattern: '^\\d{1,2}:\\d{2}$' }, end: { type: 'string', pattern: '^\\d{1,2}:\\d{2}$' }, title: { type: 'string', maxLength: 100 },
  done: { type: 'string', enum: ['Y', 'N'] }, actual_start: { type: 'string', pattern: '^\\d{1,2}:\\d{2}$' }, actual_end: { type: 'string', pattern: '^\\d{1,2}:\\d{2}$' },
};

// deps: { db, clean, reverify, refreshFlags, todayStr, readbackEn }
export function makeTools(deps) {
  const { db, clean, reverify, refreshFlags, todayStr, readbackEn } = deps;
  const tools = [
    {
      name: 'get_options', minLevel: 1, kind: 'read',
      description: 'List the valid expense categories, calendar categories and ways of paying. Call this before choosing a category.',
      input_schema: { type: 'object', properties: {} },
      run: (ctx) => { const S = db.getSettings(ctx.user.workspace_id); return { expenseCategories: S.expenseCategories, calendarCategories: S.calendarCategories, paid_with: ['Personal card', 'Personal cash', 'Personal bank transfer'], today: todayStr() }; },
    },
    {
      name: 'find_past_entries', minLevel: 1, kind: 'read',
      description: "Look up this person's own recent records, optionally filtered by words in the shop name or description. Use it to spot repeats or to see what they usually do.",
      input_schema: { type: 'object', properties: { text: { type: 'string', maxLength: 60 }, kind: { type: 'string', enum: ['reimbursement', 'petty_cash_out', 'petty_cash_in', 'event'] }, days: { type: 'integer', minimum: 1, maximum: 90 } } },
      run: (ctx, a) => {
        const since = new Date(Date.now() - (a.days || 30) * 86400000).toISOString().slice(0, 10), t = (a.text || '').toLowerCase();
        return db.listEntries(ctx.user.workspace_id, { ownerId: ctx.user.id, kind: a.kind }).filter(e => e.date >= since && (!t || `${e.party || ''} ${e.description || ''} ${e.title || ''}`.toLowerCase().includes(t)))
          .slice(0, 12).map(e => ({ date: e.date, kind: e.kind, party: e.party, description: e.description, title: e.title, category: e.category, paid_with: e.paid_with, amount: e.amount, state: e.state }));
      },
    },
    {
      name: 'check_duplicates', minLevel: 1, kind: 'read',
      description: 'Check whether a claim with the same shop, date and amount already exists for this person.',
      input_schema: { type: 'object', required: ['amount'], properties: { party: { type: 'string', maxLength: 80 }, date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }, amount: { type: 'number', minimum: 0, maximum: 100000 } } },
      run: (ctx, a) => {
        const same = db.listEntries(ctx.user.workspace_id, { ownerId: ctx.user.id }).filter(e => e.amount === a.amount && (!a.date || e.date === a.date) && (!a.party || (e.party || '').toLowerCase().includes(a.party.toLowerCase())));
        return { possible_duplicates: same.slice(0, 5).map(e => ({ date: e.date, party: e.party, amount: e.amount, state: e.state })) };
      },
    },
    {
      name: 'week_summary', minLevel: 1, kind: 'read',
      description: "Summarise this person's calendar events for the week containing a date: planned hours, hours marked done, and days with nothing logged.",
      input_schema: { type: 'object', properties: { date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' } } },
      run: (ctx, a) => {
        const base = new Date((a.date || todayStr()) + 'T12:00:00'); base.setDate(base.getDate() - ((base.getDay() + 6) % 7));
        const days = [...Array(7)].map((_, i) => { const d = new Date(base); d.setDate(d.getDate() + i); return d.toISOString().slice(0, 10); });
        const ev = db.listEntries(ctx.user.workspace_id, { ownerId: ctx.user.id, kind: 'event' }).filter(e => days.includes(e.date));
        const h = (e) => (e.start && e.end ? Math.max(0, (+e.end.slice(0, 2) * 60 + +e.end.slice(3) - +e.start.slice(0, 2) * 60 - +e.start.slice(3)) / 60) : 0);
        return { week_starting: days[0], planned_hours: +ev.reduce((s, e) => s + h(e), 0).toFixed(2), done_hours: +ev.filter(e => e.done === 'Y').reduce((s, e) => s + h(e), 0).toFixed(2), weekdays_with_nothing_logged: days.slice(0, 5).filter(d => !ev.some(e => e.date === d)) };
      },
    },
    {
      name: 'recall_memory', minLevel: 2, kind: 'read',
      description: 'Read what has been remembered about this person (usual card or cash, usual category for a shop, usual hours). Say out loud when you use a remembered default.',
      input_schema: { type: 'object', properties: {} },
      run: (ctx) => db.all('SELECT key,value FROM memories WHERE user_id=? ORDER BY key', ctx.user.id),
    },
    {
      name: 'remember', minLevel: 2, kind: 'memory',
      description: 'Remember a simple habit so you can offer it as a default next time. Allowed keys: paid_with, category:<shop>, vendor:<short name>, hours:<mon..sun>, language. Only remember something the person has clearly done or said, never a guess.',
      input_schema: { type: 'object', required: ['key', 'value'], properties: { key: { type: 'string', maxLength: 60 }, value: { type: 'string', maxLength: 80 } } },
      run: (ctx, a) => {
        const key = a.key.toLowerCase();
        if (!MEMORY_KEY.test(key)) return { error: 'That key is not allowed. Use paid_with, category:<shop>, vendor:<name>, hours:<day> or language.' };
        const n = db.get('SELECT COUNT(*) n FROM memories WHERE user_id=?', ctx.user.id).n;
        if (n >= MAX_MEMORIES && !db.get('SELECT 1 x FROM memories WHERE user_id=? AND key=?', ctx.user.id, key)) return { error: 'Memory is full.' };
        db.run('INSERT INTO memories(id,workspace_id,user_id,key,value,source,created_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value, source=excluded.source',
          crypto.randomUUID(), ctx.user.workspace_id, ctx.user.id, key, a.value, 'agent session ' + ctx.sessionId, new Date().toISOString());
        return { remembered: key };
      },
    },
    {
      name: 'ask_user', minLevel: 1, kind: 'dialogue', ends: true,
      description: 'Ask the person ONE short question when something needed is missing or unclear (an amount, a shop, card or cash, a time). The turn ends and the question is spoken aloud; their answer arrives in the next turn. Never ask for something you can look up.',
      input_schema: { type: 'object', required: ['question'], properties: { question: { type: 'string', maxLength: 200 }, choices: { type: 'array', maxItems: 4 } } },
      run: (ctx, a) => { ctx.state.question = { text: a.question, choices: a.choices || [] }; return { asked: true }; },
    },
    {
      name: 'propose_record', minLevel: 1, kind: 'propose',
      description: 'Propose one record for the person to confirm. Nothing is saved by this call. Only call it when you have the amount (for money), the date and who or what it is for. Never invent an amount, receipt number or time.',
      input_schema: { type: 'object', required: ['kind'], properties: RECORD_FIELDS },
      run: (ctx, a) => {
        const ws = ctx.user.workspace_id, rec = clean(a.kind, a, todayStr());
        if ((a.kind === 'reimbursement' || a.kind === 'petty_cash_out' || a.kind === 'petty_cash_in') && rec.amount == null) return { error: 'An amount is required. Ask the person.' };
        if (a.kind === 'event' && (!rec.start || !rec.end)) return { error: 'Start and end times are required. Ask the person.' };
        const preview = { id: 'preview', workspaceId: ws, ownerId: ctx.user.id, ...rec, receiptId: ctx.state.receiptId || null };
        reverify(ws, preview); refreshFlags(ws, preview);
        const id = crypto.randomUUID();
        (ctx.state.proposals ||= []).push({ id, record: rec, receiptId: preview.receiptId, voiceId: ctx.state.voiceId || null, flags: preview.flags || [], verification: preview.verification || null, readbackEn: readbackEn(rec, todayStr()), status: 'pending' });
        return { proposal_id: id, flags: (preview.flags || []).map(f => f.msg), note: 'Proposed. The person must still confirm it. Now read it back to them and ask if it is right.' };
      },
    },
  ];
  const byName = Object.fromEntries(tools.map(t => [t.name, t]));
  return {
    all: tools, byName,
    // what the model is shown at a given autonomy level
    forLevel: (level) => tools.filter(t => level >= t.minLevel),
    allowed: (name, level) => !!byName[name] && level >= byName[name].minLevel,
  };
}
export const LANGUAGES = LANGS;
