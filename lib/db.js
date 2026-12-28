// SQLite storage (built into Node 22.13+, no native add-ons to install).
// Every record belongs to a workspace (one per organisation or co-op) and an owner (a user),
// and carries a client-generated id so a retried upload can never create a duplicate.
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_SETTINGS = {
  organisation: 'Matanataki Pte Ltd',
  planYear: new Date().getFullYear(), planStartMonth: 1, quarter: Math.floor(new Date().getMonth() / 3) + 1,
  vatRate: 0.125, maxAgeDays: 60, largeAmount: 200, maxEventHours: 10, dayStart: '05:00', dayEnd: '22:00',
  expenseCategories: ['Office & stationery', 'Postage & courier', 'Fuel & transport', 'Meals & refreshments', 'Repairs & maintenance', 'Cleaning & consumables', 'Small equipment', 'Other'],
  calendarCategories: ['Shift', 'Meeting', 'Project work', 'Admin & finance', 'Focus block', 'Travel', 'Hold – tentative', 'Personal'],
};

export function openDb(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, 'mpl.sqlite'));
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, name TEXT NOT NULL, settings TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL,
      profile TEXT NOT NULL DEFAULT 'full', lang TEXT NOT NULL DEFAULT 'en', title TEXT DEFAULT '', pin_salt TEXT, pin_hash TEXT,
      active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, UNIQUE(workspace_id, name));
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS invites (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL, used_at TEXT);
    CREATE TABLE IF NOT EXISTS entries (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, owner_id TEXT NOT NULL, client_id TEXT NOT NULL,
      kind TEXT NOT NULL, date TEXT, data TEXT NOT NULL, receipt_id TEXT, voice_id TEXT,
      needs_review INTEGER NOT NULL DEFAULT 0, reviewed TEXT, state TEXT NOT NULL DEFAULT 'submitted', created_at TEXT NOT NULL,
      UNIQUE(workspace_id, client_id));
    CREATE INDEX IF NOT EXISTS ix_entries_ws ON entries(workspace_id, owner_id, kind, date);
    CREATE TABLE IF NOT EXISTS receipts (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, owner_id TEXT NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS voice_notes (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, owner_id TEXT NOT NULL, file TEXT NOT NULL,
      lang TEXT, transcript TEXT, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS rocks (workspace_id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, text TEXT NOT NULL, kind TEXT, created_at TEXT NOT NULL, read_at TEXT);
    CREATE TABLE IF NOT EXISTS audit (seq INTEGER PRIMARY KEY AUTOINCREMENT, workspace_id TEXT NOT NULL, at TEXT NOT NULL, action TEXT NOT NULL,
      ref TEXT, detail TEXT, who TEXT, prev TEXT NOT NULL, hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS agent_sessions (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, messages TEXT NOT NULL DEFAULT '[]', state TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS agent_usage (user_id TEXT NOT NULL, day TEXT NOT NULL, turns INTEGER NOT NULL DEFAULT 0, steps INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, day));
    CREATE TABLE IF NOT EXISTS memories (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, source TEXT, created_at TEXT NOT NULL, UNIQUE(user_id, key));
    CREATE TABLE IF NOT EXISTS signoffs (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, month TEXT NOT NULL, by_user TEXT NOT NULL, at TEXT NOT NULL, summary TEXT NOT NULL, hash TEXT NOT NULL);
  `);
  // autonomy: 0 = fixed workflow only (default), 1 = asks follow-up questions and looks things up, 2 = also uses and keeps memory, 3 = also nudges proactively
  if (!db.prepare('PRAGMA table_info(users)').all().some(c => c.name === 'autonomy')) db.exec('ALTER TABLE users ADD COLUMN autonomy INTEGER NOT NULL DEFAULT 0');
  // V3: which organisation someone belongs to, for grouping the People list
  if (!db.prepare('PRAGMA table_info(users)').all().some(c => c.name === 'org')) db.exec("ALTER TABLE users ADD COLUMN org TEXT NOT NULL DEFAULT ''");
  // V4: email address, used to sign in and for Forgot PIN
  if (!db.prepare('PRAGMA table_info(users)').all().some(c => c.name === 'email')) db.exec("ALTER TABLE users ADD COLUMN email TEXT NOT NULL DEFAULT ''");
  // V1.0: clock in/out events, and the VAT replay data imported from Xero
  db.exec(`
    CREATE TABLE IF NOT EXISTS clock_events (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL, at TEXT NOT NULL, local TEXT NOT NULL, by_user TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS clock_by_day ON clock_events(workspace_id, day);
    CREATE TABLE IF NOT EXISTS vat_lines (workspace_id TEXT NOT NULL, day TEXT NOT NULL, dir TEXT NOT NULL, tax REAL NOT NULL, net REAL, gross REAL, ref TEXT);
    CREATE TABLE IF NOT EXISTS clock_notes (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, day TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL, voice_id TEXT);
    CREATE TABLE IF NOT EXISTS chat_messages (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, from_id TEXT NOT NULL, to_id TEXT, text TEXT NOT NULL, voice_id TEXT, at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS chat_ws_at ON chat_messages(workspace_id, at);
    CREATE TABLE IF NOT EXISTS chat_reads (user_id TEXT NOT NULL, thread TEXT NOT NULL, last_at TEXT NOT NULL, PRIMARY KEY (user_id, thread));
    CREATE TABLE IF NOT EXISTS vat_imports (workspace_id TEXT PRIMARY KEY, at TEXT NOT NULL, filename TEXT, lines INTEGER, skipped INTEGER, by_user TEXT, columns TEXT);
  `);
  // V0.12: first and last name, the role's display name, consent to use recordings to learn accents, when notes were last reviewed;
  // a chat group per organisation; notes and the to-do (action) list made from them; the roles list; manager edits to clock times.
  const ucols = db.prepare('PRAGMA table_info(users)').all().map(c => c.name);
  for (const [c, def] of [['first_name', "TEXT NOT NULL DEFAULT ''"], ['last_name', "TEXT NOT NULL DEFAULT ''"], ['role_label', "TEXT NOT NULL DEFAULT ''"], ['speech_consent', 'INTEGER NOT NULL DEFAULT 0'], ['notes_reviewed_at', "TEXT NOT NULL DEFAULT ''"]])
    if (!ucols.includes(c)) db.exec(`ALTER TABLE users ADD COLUMN ${c} ${def}`);
  if (!db.prepare('PRAGMA table_info(chat_messages)').all().some(c => c.name === 'org')) db.exec("ALTER TABLE chat_messages ADD COLUMN org TEXT NOT NULL DEFAULT ''");
  if (!db.prepare('PRAGMA table_info(clock_events)').all().some(c => c.name === 'note')) db.exec("ALTER TABLE clock_events ADD COLUMN note TEXT NOT NULL DEFAULT ''");
  // V0.20.2: each person's own settings for a chat, like WhatsApp: archived, pinned, muted, marked unread, cleared up to a time, deleted
  db.exec("CREATE TABLE IF NOT EXISTS chat_prefs (user_id TEXT NOT NULL, thread TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0, pinned INTEGER NOT NULL DEFAULT 0, muted INTEGER NOT NULL DEFAULT 0, marked INTEGER NOT NULL DEFAULT 0, cleared_at TEXT NOT NULL DEFAULT '', deleted INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, thread))");
  // V0.20.1: where the person worked, from "Tell me about your shift" (or their answer to "Where were you working?")
  if (!db.prepare('PRAGMA table_info(clock_notes)').all().some(c => c.name === 'place')) db.exec("ALTER TABLE clock_notes ADD COLUMN place TEXT NOT NULL DEFAULT ''");
  // V0.21.3: the type of work (Admin, Site visit, Meetings, Travel, Other, or one the manager added)
  if (!db.prepare('PRAGMA table_info(clock_notes)').all().some(c => c.name === 'work_type')) db.exec("ALTER TABLE clock_notes ADD COLUMN work_type TEXT NOT NULL DEFAULT ''");
  // V0.21.6: metrics for the admin: sign-ins (and failed tries) and time in the app (a check-in a minute while it is on screen)
  db.exec(`CREATE TABLE IF NOT EXISTS logins (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT, name_tried TEXT, at TEXT NOT NULL, ok INTEGER NOT NULL, country TEXT, ip TEXT, device TEXT, reason TEXT);
    CREATE INDEX IF NOT EXISTS logins_at ON logins(workspace_id, at);
    CREATE TABLE IF NOT EXISTS usage_sessions (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, started_at TEXT NOT NULL, last_seen_at TEXT NOT NULL, minutes REAL NOT NULL DEFAULT 0,
      country TEXT, ip TEXT, device TEXT, screens TEXT NOT NULL DEFAULT '{}');
    CREATE INDEX IF NOT EXISTS usage_by_user ON usage_sessions(user_id, last_seen_at);`);
  // V0.21.4: photos and videos in Chat and Notes. The file is kept in the media folder; a message or a to-do points at it.
  db.exec(`CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, owner_id TEXT NOT NULL, kind TEXT NOT NULL, file TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL)`);
  if (!db.prepare('PRAGMA table_info(chat_messages)').all().some(c => c.name === 'media_id')) db.exec('ALTER TABLE chat_messages ADD COLUMN media_id TEXT');
  // V0.21.3: phones that want an alert when a chat message comes in (web push)
  db.exec(`CREATE TABLE IF NOT EXISTS push_subs (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, endpoint TEXT NOT NULL UNIQUE, keys TEXT NOT NULL,
    device TEXT, created_at TEXT NOT NULL, last_sent_at TEXT, last_error TEXT)`);
  db.exec(`
    CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, text TEXT NOT NULL, voice_id TEXT, at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS todos (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, note_id TEXT, text TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'General',
      starred INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'open', group_id TEXT, source TEXT NOT NULL DEFAULT 'note', event_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS todos_user ON todos(workspace_id, user_id, status);
    CREATE TABLE IF NOT EXISTS roles (workspace_id TEXT NOT NULL, name TEXT NOT NULL, base TEXT NOT NULL, PRIMARY KEY (workspace_id, name));
  `);
  if (!db.prepare('PRAGMA table_info(todos)').all().some(c => c.name === 'media_id')) db.exec('ALTER TABLE todos ADD COLUMN media_id TEXT');   // V0.21.4
  // V0.13: a mobile number for each person (the invite link goes by text message and email); a person asks a manager to add or
  // change their hours (clock times still only change when a manager says yes).
  if (!db.prepare('PRAGMA table_info(users)').all().some(c => c.name === 'phone')) db.exec("ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT ''");
  db.exec(`
    CREATE TABLE IF NOT EXISTS time_requests (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, day TEXT NOT NULL, start TEXT, end TEXT,
      note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL, decided_by TEXT, decided_at TEXT, voice_id TEXT);
  `);
  // V0.13.1: "Use recordings to help SaDina learn" is on unless the person turns it off. Once, on upgrade: everyone who never chose
  // is switched on; anyone who turned it on or off themselves (a 'speech-consent' line in the audit log) keeps their choice.
  if (!db.prepare('PRAGMA table_info(users)').all().some(c => c.name === 'speech_chosen')) {
    db.exec("ALTER TABLE users ADD COLUMN speech_chosen INTEGER NOT NULL DEFAULT 0");
    db.exec("UPDATE users SET speech_chosen=1 WHERE id IN (SELECT DISTINCT ref FROM audit WHERE action='speech-consent' AND ref IS NOT NULL)");
    db.exec("UPDATE users SET speech_consent=1 WHERE speech_chosen=0");
  }
  // V0.14: passwords (password_set: chosen under the V0.14 rules, so no "choose a password" prompt), date of birth, a photo;
  // chat groups anyone can make (WhatsApp style); a message can carry what was said before it was translated.
  const u14 = db.prepare('PRAGMA table_info(users)').all().map(c => c.name);
  for (const [c, def] of [['password_set', 'INTEGER NOT NULL DEFAULT 0'], ['dob', "TEXT NOT NULL DEFAULT ''"], ['photo', "TEXT NOT NULL DEFAULT ''"], ['voice', "TEXT NOT NULL DEFAULT ''"], ['text_size', "TEXT NOT NULL DEFAULT ''"]])   // V0.21.7: SaDina's voice and the text size, kept with the person
    if (!u14.includes(c)) db.exec(`ALTER TABLE users ADD COLUMN ${c} ${def}`);
  const c14 = db.prepare('PRAGMA table_info(chat_messages)').all().map(c => c.name);
  for (const [c, def] of [['group_id', 'TEXT'], ['original', 'TEXT'], ['from_lang', 'TEXT'], ['kind', "TEXT NOT NULL DEFAULT ''"], ['reactions', "TEXT NOT NULL DEFAULT '{}'"], ['deleted_by', 'TEXT'], ['deleted_at', 'TEXT']])   // V0.20: reactions, deleting
    if (!c14.includes(c)) db.exec(`ALTER TABLE chat_messages ADD COLUMN ${c} ${def}`);
  db.exec(`
    CREATE TABLE IF NOT EXISTS chat_groups (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, name TEXT NOT NULL, created_by TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS chat_members (group_id TEXT NOT NULL, user_id TEXT NOT NULL, added_by TEXT, added_at TEXT NOT NULL, PRIMARY KEY (group_id, user_id));
    CREATE INDEX IF NOT EXISTS chat_group_at ON chat_messages(group_id, at);
    CREATE TABLE IF NOT EXISTS daily_logs (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, org TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL, data TEXT NOT NULL, by_user TEXT NOT NULL, at TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS daily_by_day ON daily_logs(workspace_id, org, day);
  `);
  // V0.21.2: problems people report from the app (with a screenshot), for the admin to fix
  db.exec(`CREATE TABLE IF NOT EXISTS problems (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, user_id TEXT NOT NULL, by_name TEXT NOT NULL, org TEXT, at TEXT NOT NULL,
    text TEXT NOT NULL, details TEXT NOT NULL, photo INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'open', fixed_at TEXT, fixed_by TEXT, reply TEXT)`);   // V0.15: the daily report's own rows (takings and cash-up, kitchen, expenses, complaints, accidents, sign-off)
  // V0.18 (review 6): which organisation a sign-off closes ('*' everyone, set by the admin), and reopening a signed-off month
  const so = db.prepare('PRAGMA table_info(signoffs)').all().map(c => c.name);
  for (const [c, def] of [['org', "TEXT NOT NULL DEFAULT ''"], ['reopened_at', 'TEXT'], ['reopened_by', 'TEXT'], ['reopen_reason', 'TEXT']])
    if (!so.includes(c)) db.exec(`ALTER TABLE signoffs ADD COLUMN ${c} ${def}`);
  // V0.21.8: FPIC (free, prior and informed consent) for the pilot: each person's answer, when, which version of the words they saw,
  // and when the admin was last told that they said no
  const u218 = db.prepare('PRAGMA table_info(users)').all().map(c => c.name);
  for (const [c, def] of [['fpic_status', "TEXT NOT NULL DEFAULT ''"], ['fpic_at', "TEXT NOT NULL DEFAULT ''"], ['fpic_version', "TEXT NOT NULL DEFAULT ''"], ['fpic_alerted_at', "TEXT NOT NULL DEFAULT ''"]])
    if (!u218.includes(c)) db.exec(`ALTER TABLE users ADD COLUMN ${c} ${def}`);
  // V0.22.2: a chat message in a reader's language, next to the words that were sent
  db.exec('CREATE TABLE IF NOT EXISTS chat_translations (message_id TEXT NOT NULL, lang TEXT NOT NULL, text TEXT NOT NULL, PRIMARY KEY (message_id, lang))');
  // V0.22.1: once Matanataki has started from zero, what is deleted there goes here instead, and can be put back
  db.exec(`CREATE TABLE IF NOT EXISTS archive (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, org TEXT NOT NULL, kind TEXT NOT NULL, label TEXT NOT NULL, rows TEXT NOT NULL, by_name TEXT NOT NULL, at TEXT NOT NULL, restored_at TEXT)`);
  // V0.22.1: a person the admin removed (Matanataki only). They are off every list and cannot sign in; their hours stay in past reports.
  if (!u218.includes('removed_at')) db.exec("ALTER TABLE users ADD COLUMN removed_at TEXT NOT NULL DEFAULT ''");
  const q = {
    run: (sql, ...a) => db.prepare(sql).run(...a),
    get: (sql, ...a) => db.prepare(sql).get(...a),
    all: (sql, ...a) => db.prepare(sql).all(...a),
  };

  // ---- audit: tamper-evident hash chain, one per workspace
  const hashRec = (r) => crypto.createHash('sha256').update(JSON.stringify([r.workspace_id, r.at, r.action, r.ref, r.detail, r.who, r.prev])).digest('hex');
  function audit(workspaceId, action, ref, detail, who) {
    const prev = q.get('SELECT hash FROM audit WHERE workspace_id=? ORDER BY seq DESC LIMIT 1', workspaceId)?.hash || '0';
    const rec = { workspace_id: workspaceId, at: new Date().toISOString(), action, ref: ref ?? null, detail: JSON.stringify(detail ?? {}), who: who ?? null, prev };
    q.run('INSERT INTO audit(workspace_id,at,action,ref,detail,who,prev,hash) VALUES(?,?,?,?,?,?,?,?)', rec.workspace_id, rec.at, rec.action, rec.ref, rec.detail, rec.who, rec.prev, hashRec(rec));
  }
  // V0.18 (review 9): opening the app checks only the lines added since the last good check. The full check runs on the admin's
  // Audit page and once a night (with the backup).
  const goodUpTo = new Map(), broken = new Set();
  function auditIntactQuick(workspaceId) {
    if (broken.has(workspaceId)) return false;
    const g = goodUpTo.get(workspaceId) || { seq: 0, hash: '0' };
    if (g.seq) { const r = q.get('SELECT hash FROM audit WHERE workspace_id=? AND seq=?', workspaceId, g.seq); if (!r || r.hash !== g.hash) { goodUpTo.delete(workspaceId); return false; } }
    let prev = g.hash, last = g;
    for (const r of q.all('SELECT * FROM audit WHERE workspace_id=? AND seq>? ORDER BY seq', workspaceId, g.seq)) {
      if (r.prev !== prev || hashRec(r) !== r.hash) return false;
      prev = r.hash; last = { seq: r.seq, hash: r.hash };
    }
    goodUpTo.set(workspaceId, last); return true;
  }
  function auditIntact(workspaceId) {
    let prev = '0';
    for (const r of q.all('SELECT * FROM audit WHERE workspace_id=? ORDER BY seq', workspaceId)) {
      if (r.prev !== prev || hashRec(r) !== r.hash) { broken.add(workspaceId); return false; }
      prev = r.hash;
    }
    broken.delete(workspaceId); return true;
  }

  // ---- workspace settings
  const getSettings = (wsId) => ({ ...DEFAULT_SETTINGS, ...JSON.parse(q.get('SELECT settings FROM workspaces WHERE id=?', wsId)?.settings || '{}') });
  const setSettings = (wsId, s) => q.run('UPDATE workspaces SET settings=? WHERE id=?', JSON.stringify(s), wsId);

  // ---- entries: indexed columns + a JSON blob for the type-specific fields
  const COLS = new Set(['id', 'workspace_id', 'owner_id', 'client_id', 'kind', 'date', 'receipt_id', 'voice_id', 'needs_review', 'reviewed', 'state', 'created_at']);
  function rowToEntry(r) {
    if (!r) return null;
    const d = JSON.parse(r.data);
    return { ...d, id: r.id, workspaceId: r.workspace_id, ownerId: r.owner_id, clientId: r.client_id, kind: r.kind, date: r.date, receiptId: r.receipt_id, voiceId: r.voice_id,
      needsReview: !!r.needs_review, reviewed: r.reviewed ? JSON.parse(r.reviewed) : null, state: r.state, createdAt: r.created_at };
  }
  function entryToRow(e) {
    const data = {}; for (const [k, v] of Object.entries(e)) if (!['id', 'ownerId', 'clientId', 'kind', 'date', 'receiptId', 'voiceId', 'needsReview', 'reviewed', 'state', 'createdAt', 'workspaceId'].includes(k)) data[k] = v;
    return data;
  }
  const getEntry = (wsId, id) => rowToEntry(q.get('SELECT * FROM entries WHERE workspace_id=? AND id=?', wsId, id));
  const getEntryByClientId = (wsId, cid) => rowToEntry(q.get('SELECT * FROM entries WHERE workspace_id=? AND client_id=?', wsId, cid));
  function listEntries(wsId, { ownerId, kind, needsReview } = {}) {
    let sql = 'SELECT * FROM entries WHERE workspace_id=?'; const a = [wsId];
    if (ownerId) { sql += ' AND owner_id=?'; a.push(ownerId); }
    if (kind) { sql += ' AND kind=?'; a.push(kind); }
    if (needsReview != null) { sql += ' AND needs_review=? AND reviewed IS NULL'; a.push(needsReview ? 1 : 0); }
    return q.all(sql + ' ORDER BY date DESC, created_at DESC', ...a).map(rowToEntry);
  }
  function insertEntry(e) {
    q.run('INSERT INTO entries(id,workspace_id,owner_id,client_id,kind,date,data,receipt_id,voice_id,needs_review,reviewed,state,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
      e.id, e.workspaceId, e.ownerId, e.clientId, e.kind, e.date, JSON.stringify(entryToRow(e)), e.receiptId || null, e.voiceId || null, e.needsReview ? 1 : 0, e.reviewed ? JSON.stringify(e.reviewed) : null, e.state || 'submitted', e.createdAt);
  }
  function saveEntry(e) {
    q.run('UPDATE entries SET kind=?,date=?,data=?,receipt_id=?,voice_id=?,needs_review=?,reviewed=?,state=? WHERE id=? AND workspace_id=?',
      e.kind, e.date, JSON.stringify(entryToRow(e)), e.receiptId || null, e.voiceId || null, e.needsReview ? 1 : 0, e.reviewed ? JSON.stringify(e.reviewed) : null, e.state, e.id, e.workspaceId);
  }
  const deleteEntry = (wsId, id) => q.run('DELETE FROM entries WHERE workspace_id=? AND id=?', wsId, id);

  // ---- receipts / voice
  const putReceipt = (r) => q.run('INSERT INTO receipts(id,workspace_id,owner_id,data) VALUES(?,?,?,?)', r.id, r.workspaceId, r.ownerId, JSON.stringify(r));
  const getReceipt = (wsId, id) => { const r = id && q.get('SELECT data FROM receipts WHERE workspace_id=? AND id=?', wsId, id); return r ? JSON.parse(r.data) : null; };
  const putVoice = (v) => q.run('INSERT INTO voice_notes(id,workspace_id,owner_id,file,lang,transcript,created_at) VALUES(?,?,?,?,?,?,?)', v.id, v.workspaceId, v.ownerId, v.file, v.lang, v.transcript, v.createdAt);
  const getVoice = (wsId, id) => q.get('SELECT * FROM voice_notes WHERE workspace_id=? AND id=?', wsId, id);

  // ---- notifications
  const notify = (userId, text, kind) => q.run('INSERT INTO notifications(id,user_id,text,kind,created_at) VALUES(?,?,?,?,?)', crypto.randomUUID(), userId, text, kind || null, new Date().toISOString());

  return { raw: db, ...q, audit, auditIntact, auditIntactQuick, getSettings, setSettings, getEntry, getEntryByClientId, listEntries, insertEntry, saveEntry, deleteEntry, putReceipt, getReceipt, putVoice, getVoice, notify, COLS };
}
