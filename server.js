import compression from 'compression';
import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { placeFromModel } from './lib/providers.js';
import { readPlace, placeFromAnswer, withPlace } from './lib/place.js';
import { cleanWorkTypes, workTypesOf, pickWorkType, DEFAULT_WORK_TYPES } from './lib/worktypes.js';
import webpush from 'web-push';
import { RELEASES, releaseOf } from './lib/releases.js';
import geoip from 'geoip-country';
import { summarise as summariseUsage, deviceOf, maskIp, countryName, flagOf, SESSION_GAP_MIN } from './lib/metrics.js';
import { parseNote, readReceipt, describeProviders, transcribe, speak, replyIntent, langIntent, translate, readDaily, isSovereign, roleConfig, extractActions, similarTo } from './lib/providers.js';
import { verifyReceipt, noReceiptChecks } from './lib/verify.js';
import { openDb, DEFAULT_SETTINGS } from './lib/db.js';
import { authApi, can, ROLES, PROFILES, LANGS, normEmail, validEmail, normPhone, validPhone, DEFAULT_ROLES, roleLabelOf, splitName, checkPassword, levelOf } from './lib/auth.js';
import { readPlan, readSchedule, sayScheduleBack, readBreak, sayBreak } from './lib/when.js';
import { setupOf, cleanSetup, cleanLog, buildReport, vatSoFar, quickRead, LOG_KINDS, PAY_METHODS } from './lib/daily.js';
import { buildGeneral, buildMonthly, cleanGeneralLog, reportTypeOf, REPORT_TYPES, PAID_BY, linesOf } from './lib/general.js';
import { smsReady, sendSms } from './lib/sms.js';
import { mailReady, sendMail } from './lib/mail.js';
import { CLOCK_KINDS, LABEL as CLOCK_LABEL, allowedNext, summarise, fmtHours } from './lib/clock.js';
import * as vat from './lib/vat.js';
import { computeFlags } from './lib/flags.js';
import { readbackEn, readbackReceipt } from './lib/readback.js';
import { prepareImages, draftFromReceipt, missingFor, promptFor, mergeSpoken, dateSwap } from './lib/receipt.js';
import { currencyFor, okCurrency, currencyName, currencyFromWords, CUR_SHORT } from './lib/currency.js';
import { makeTools } from './lib/agent/tools.js';
import { runAgent, SYSTEM, LIMITS, claudeModel, openaiModel, mockModel } from './lib/agent/loop.js';
import { runNudges } from './lib/agent/nudges.js';
import { readWhen, readDays, readTimes } from './lib/when.js';
import { toPdf, toCsv } from './lib/pdf.js';
import { linkBase, lanAddress, startTunnel, stopTunnel, shareUrl, REACH_NOTE } from './lib/share.js';
import { runBackup, readBackupState } from './lib/backup.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
process.env.TZ = process.env.TZ || 'Pacific/Fiji';
// V0.15.3: one fixed home for the data, so a new version never starts empty. If a folder called SaDina-data is in the home folder,
// SaDina uses it (and its .env), whatever folder the new version was unzipped to. Make it once with: npm run keep-data
const HOME_DATA = path.join(os.homedir(), 'SaDina-data');
if (fs.existsSync(path.join(HOME_DATA, '.env'))) { try { process.loadEnvFile(path.join(HOME_DATA, '.env')); } catch (e) { console.error('Could not read SaDina-data/.env: ' + e.message); } }
const DATA = process.env.DATA_DIR || (fs.existsSync(path.join(HOME_DATA, 'mpl.sqlite')) ? HOME_DATA : path.join(__dirname, 'data'));
// Starting with no data while there is data in another SaDina folder is almost always a mistake (the data folder was not copied).
// Stop and say where it is, rather than make a new, empty one. FRESH_START=1 starts empty on purpose.
if (!process.env.DATA_DIR && !process.env.FRESH_START && !fs.existsSync(path.join(DATA, 'mpl.sqlite'))) {
  const parent = path.dirname(__dirname), found = [];
  try { for (const d of fs.readdirSync(parent)) { const f = path.join(parent, d, 'data', 'mpl.sqlite'); if (d !== path.basename(__dirname) && fs.existsSync(f)) { const db0 = new DatabaseSync(f, { readOnly: true }); let n = 0; try { n = db0.prepare('SELECT COUNT(*) n FROM users').get().n; } catch {} db0.close(); const at = Math.max(...['', '-wal'].map(x => { try { return fs.statSync(f + x).mtimeMs; } catch { return 0; } })); found.push({ dir: path.join(parent, d), at: new Date(at), n }); } } } catch {}
  if (found.length) {
    found.sort((a, b) => (b.n > 1) - (a.n > 1) || b.at - a.at);   // V0.16: a folder with people in it first (not one that started empty), then the newest
    console.error(`\n  SaDina did NOT start: there is no data in this folder, so it would start empty.\n\n  Your data is in another SaDina folder. The newest is:\n    ${found[0].dir}  (${found[0].n} people, last used ${found[0].at.toLocaleString('en-GB')})\n\n  Easiest, once and for all: go to that folder in Terminal and run   npm run keep-data\n  That puts your data in one place (SaDina-data in your home folder) that every new version uses by itself.\n  Or copy its "data" folder into this folder. To really start empty, run:  FRESH_START=1 npm start\n`);
    process.exit(1);
  }
}
const RECEIPTS = path.join(DATA, 'receipts'), VOICE = path.join(DATA, 'voice'), PHOTOS = path.join(DATA, 'photos'), LOGOS = path.join(DATA, 'logos'), PROBLEMS = path.join(DATA, 'problems'), MEDIA = path.join(DATA, 'media');
for (const d of [RECEIPTS, VOICE, PHOTOS, LOGOS, PROBLEMS, MEDIA]) fs.mkdirSync(d, { recursive: true });
// V0.14: the version shown in Account, General ("sadinaOS 0.14.0"). It comes from package.json, so it changes with every update.
const VERSION = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8')).version;
const db = openDb(DATA);
// V0.18 (review 10): the secret that signs file keys, kept next to the data so keys still work after a restart
const FILE_SECRET = (() => { const f = path.join(DATA, 'filekey.secret'); try { const b = fs.readFileSync(f); if (b.length >= 32) return b; } catch {} const b = crypto.randomBytes(32); fs.writeFileSync(f, b, { mode: 0o600 }); return b; })();
const auth = authApi(db, FILE_SECRET);
console.log(`Data: ${DATA}`);

// First start: create the workspace and the first administrator (the CEO) from ADMIN_NAME / ADMIN_PIN.
if (!db.get('SELECT id FROM workspaces LIMIT 1')) db.run('INSERT INTO workspaces(id,name,settings) VALUES(?,?,?)', 'default', process.env.ORGANISATION || 'Matanataki Pte Ltd', '{}');
const WS0 = db.get('SELECT id FROM workspaces LIMIT 1').id;
// V0.14: ADMIN_PASSWORD (or the older ADMIN_PIN). A short one still works for the first sign-in; the app then asks for a proper password.
const ADMIN_SECRET = process.env.ADMIN_PASSWORD || process.env.ADMIN_PIN;
if (!db.get('SELECT id FROM users LIMIT 1') && process.env.ADMIN_NAME && ADMIN_SECRET) {
  auth.createUser({ workspaceId: WS0, name: process.env.ADMIN_NAME, role: 'admin', profile: 'full', lang: 'en', pin: ADMIN_SECRET, legacyPin: String(ADMIN_SECRET).length < 8, title: process.env.ADMIN_TITLE || '', org: db.get('SELECT name FROM workspaces WHERE id=?', WS0).name });
  console.log(`Created first administrator: ${process.env.ADMIN_NAME}`);
}
// V3 upgrade: the person named in ADMIN_NAME was set up as CEO in V1/V2. Make them the admin, once, if there is no admin yet.
if (process.env.ADMIN_NAME && !db.get("SELECT id FROM users WHERE role='admin' LIMIT 1")) {
  const a = db.get("SELECT id FROM users WHERE workspace_id=? AND name=? AND role='ceo'", WS0, process.env.ADMIN_NAME.trim());
  if (a) { db.run("UPDATE users SET role='admin' WHERE id=?", a.id); console.log(`${process.env.ADMIN_NAME} is now the admin (was CEO).`); }
}
// V4: give the first administrator an email address from ADMIN_EMAIL, if set and they have none yet.
if (process.env.ADMIN_NAME && validEmail(process.env.ADMIN_EMAIL)) {
  const a = db.get("SELECT id,email FROM users WHERE workspace_id=? AND name=?", WS0, process.env.ADMIN_NAME.trim());
  if (a && !a.email && !db.get('SELECT id FROM users WHERE email=?', normEmail(process.env.ADMIN_EMAIL))) db.run('UPDATE users SET email=? WHERE id=?', normEmail(process.env.ADMIN_EMAIL), a.id);
}
// V1.0 upgrade: shifts are calendar events in the "Shift" category; make sure the category exists.
{ const S0 = db.getSettings(WS0); if (!S0.calendarCategories.includes('Shift')) db.setSettings(WS0, { ...S0, calendarCategories: ['Shift', ...S0.calendarCategories] }); }
// V3 upgrade: people from V1/V2 have no organisation yet. Put them all in this workspace's organisation once; change any with Edit.
if (!db.get("SELECT id FROM users WHERE org<>'' LIMIT 1")) db.run('UPDATE users SET org=? WHERE workspace_id=?', db.get('SELECT name FROM workspaces WHERE id=?', WS0).name, WS0);
// V0.12 upgrade, once each: split names into first and last; the roles list; anyone without an organisation joins the main one;
// chat "Whole team" messages become the sender's organisation group; the VAT replay belongs to the main organisation; a "To-do" calendar category.
const ORG0 = db.get('SELECT name FROM workspaces WHERE id=?', WS0).name;
for (const u of db.all("SELECT id,name FROM users WHERE first_name='' AND last_name=''")) { const n = splitName(u.name); db.run('UPDATE users SET first_name=?, last_name=? WHERE id=?', n.first, n.last, u.id); }
if (!db.get('SELECT 1 FROM roles WHERE workspace_id=?', WS0)) for (const [name, base] of DEFAULT_ROLES) db.run('INSERT INTO roles(workspace_id,name,base) VALUES(?,?,?)', WS0, name, base);
db.run("UPDATE users SET org=? WHERE workspace_id=? AND org=''", ORG0, WS0);
db.run("UPDATE chat_messages SET org=(SELECT org FROM users WHERE users.id=chat_messages.from_id) WHERE to_id IS NULL AND org=''");
db.run('UPDATE vat_lines SET workspace_id=? WHERE workspace_id=?', `${WS0}|${ORG0}`, WS0);
db.run('UPDATE vat_imports SET workspace_id=? WHERE workspace_id=?', `${WS0}|${ORG0}`, WS0);
// V0.22.1, once: the shared Rocks list belongs to the main organisation. When that is Matanataki, the list becomes Matanataki's own.
if (isMat(ORG0) && !db.get('SELECT 1 FROM rocks WHERE workspace_id=?', `${WS0}|matanataki`)) { db.run('UPDATE rocks SET workspace_id=? WHERE workspace_id=?', `${WS0}|matanataki`, WS0); db.run("INSERT OR IGNORE INTO rocks(workspace_id,data) VALUES(?,'[]')", `${WS0}|matanataki`); }
{ const S0 = db.getSettings(WS0); if (!S0.calendarCategories.includes('To-do')) db.setSettings(WS0, { ...S0, calendarCategories: [...S0.calendarCategories, 'To-do'] }); }
// V0.13 upgrade (review note 9): the role "CEO" is now called "C-suite". Same permissions; people who had it keep it under the new name.
if (!db.get("SELECT 1 FROM roles WHERE workspace_id=? AND name='C-suite'", WS0)) db.run("UPDATE roles SET name='C-suite' WHERE workspace_id=? AND name='CEO'", WS0);
db.run("UPDATE users SET role_label='C-suite' WHERE role_label='CEO'");

const app = express();
app.set('trust proxy', 'loopback');   // V0.18 (review 4): the secure link (cloudflared) runs on this Mac
app.disable('x-powered-by');
// V0.18 (review 10): the usual protective headers, as SaDina is on the open internet with "npm run share"
app.use((req, res, next) => { res.set({ 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'cross-origin-opener-policy': 'same-origin' });
  // V0.21.7: over https (Railway, the secure link), phones are told to use https only for this address from now on, so nothing is ever sent unencrypted
  if (req.secure || String(req.get('x-forwarded-proto') || '').split(',')[0].trim() === 'https') res.set('strict-transport-security', 'max-age=15552000');
  next(); });
// V0.22 (speed, as in 0.21.9): answers are compressed, and the app files are kept on the phone by the service worker (public/sw.js).
// Fonts and icons never change, so the phone keeps them for a month; the app's own files are checked each time (ETag), which is cheap.
app.use(compression({ filter: (req, res) => req.path !== '/api/events' && compression.filter(req, res) }));
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public'), { setHeaders: (res, f) => { if (/\/(fonts)\/|\.(png|woff2)$/.test(f)) res.set('cache-control', 'public, max-age=2592000, immutable'); else res.set('cache-control', 'no-cache'); } }));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 40 * 1024 * 1024 } });   // V0.19 (review 22): newer iPhones make photos over 15 MB
// V0.19 (review 22): a photo SaDina can read. iPhone photos may come as HEIC, which the picture library here cannot open: on the Mac,
// macOS's own "sips" turns them into JPEG first. Anything else that cannot be read gets a plain message instead of nothing happening.
async function readablePhoto(buf) {
  try { const m = await sharp(buf).metadata(); if (m.width && m.height) return buf; } catch {}
  const heic = buf.length > 12 && /^ftyp(heic|heix|hevc|hevx|mif1|msf1)/.test(buf.subarray(4, 12).toString('latin1'));
  if (heic && process.platform === 'darwin') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heic-')), a = path.join(dir, 'in.heic'), b = path.join(dir, 'out.jpg');
    try { fs.writeFileSync(a, buf); await new Promise((ok, no) => execFile('/usr/bin/sips', ['-s', 'format', 'jpeg', a, '--out', b], (e) => (e ? no(e) : ok()))); return fs.readFileSync(b); }
    catch {} finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  throw bad(400, heic ? 'This photo is in the iPhone HEIC format, which SaDina cannot open here. On the iPhone: Settings, Camera, Formats, Most Compatible. Or take a screenshot of the photo and use that.' : 'SaDina cannot open that file as a photo. Try a JPEG or PNG photo.');
}
const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch(e => { console.error(e.message); const { status, code, ...extra } = e; res.status(status || 500).json({ error: e.message, ...extra }); });
const bad = (status, message, extra) => Object.assign(new Error(message), { status, ...extra });

const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
// V0.20.6: the day a saved time (UTC) falls on in Fiji. Before noon on the 1st, the UTC date is still the month before.
const localDay = (iso) => { const d = new Date(iso || 0); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const snap15 = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); if (!m) return null; const mins = Math.round((+m[1] * 60 + +m[2]) / 15) * 15; return `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`; };
const num = (v) => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Math.round(Number(v) * 100) / 100 : null);
const yn = (v) => (v === 'Y' || v === 'N' ? v : null);
const MONEY = new Set(['petty_cash_out', 'reimbursement']);
const KINDS = ['event', 'petty_cash_in', 'petty_cash_out', 'reimbursement'];

function clean(kind, a, today) {
  const base = { kind, date: /^\d{4}-\d{2}-\d{2}$/.test(a.date || '') ? a.date : today, notes: a.notes || '' };
  if (kind === 'event') { const ev = { ...base, start: snap15(a.start), end: snap15(a.end), title: a.title || '', category: a.category || '', done: yn(a.done), actual_start: snap15(a.actual_start), actual_end: snap15(a.actual_end) };
    // V0.17.3: a shift can carry its break ("with a break at 12"): when it starts and how many minutes
    const bs = /^\d{2}:\d{2}$/.test(a.break_start || '') && ev.start && ev.end && a.break_start > ev.start && a.break_start < ev.end ? a.break_start : null;
    if (bs) { ev.break_start = bs; ev.break_min = Math.max(5, Math.min(180, Math.round(Number(a.break_min) || 30))); }
    return ev; }
  if (kind === 'petty_cash_in') return { ...base, party: a.party || 'MPL', description: a.description || 'Cash advanced', amount: num(a.amount) };
  const money = { ...base, party: a.party || '', description: a.description || '', category: a.category || '', amount: num(a.amount), currency: okCurrency(a.currency), vat_charged: yn(a.vat_charged), vat_amount: num(a.vat_amount), receipt_no: a.receipt_no || '', claim_ref: a.claim_ref || '' };
  if (kind === 'reimbursement') money.paid_with = a.paid_with || '';
  return money;
}

function reverify(ws, entry) {
  if (!MONEY.has(entry.kind)) return;
  const mat = isMat(orgOf(entry.ownerId));   // V0.22.1: Matanataki keeps no VAT on a record, and its receipts are never compared with another organisation's
  if (mat) { entry.vat_charged = null; entry.vat_amount = null; }
  const rc = entry.receiptId && db.getReceipt(ws, entry.receiptId);
  if (!rc) { entry.verification = noReceiptChecks(); return; }
  const S = db.getSettings(ws);
  const side = new Map(db.all('SELECT id, org FROM users WHERE workspace_id=?', ws).map(u => [u.id, isMat(u.org)]));
  const others = db.listEntries(ws).filter(e => e.receiptId && e.id !== entry.id && !!side.get(e.ownerId) === mat).map(e => ({ ...e, receipt: db.getReceipt(ws, e.receiptId) }));
  entry.verification = verifyReceipt({ entry, extracted: rc.extracted, file: rc, others, settings: { vatRate: S.vatRate, maxAgeDays: S.maxAgeDays, today: todayStr(), noVat: mat } });
}
function refreshFlags(ws, entry) {
  const settings = db.getSettings(ws);
  entry.flags = computeFlags(entry, { settings, sameOwnerEvents: entry.kind === 'event' ? db.listEntries(ws, { ownerId: entry.ownerId, kind: 'event' }) : [] });
  entry.needsReview = entry.flags.length > 0;
}
const userName = (id) => db.get('SELECT name FROM users WHERE id=?', id)?.name || 'unknown';
// V0.12: each organisation is kept separate. Managers, bookkeepers and the CEO see only their own organisation's people and records;
// the admin (who runs SaDina) sees everyone.
// V0.21.8: Chat too. Nobody sees or reaches anyone in another organisation: not in Chat, groups, contacts or spoken names. The one
// exception is the admin, who runs the pilot: everyone can see and message the admin, and the admin sees everyone.
const isAdmin = (u) => u.role === 'admin';
// V0.22.1: Matanataki launch. These changes are for Matanataki only; every other organisation works as before. Nothing is shared between
// Matanataki and anyone else: speech names, Rocks, custom roles, duplicate checks, settings. "Matanataki" and "Matanataki Pte Ltd" both count.
function isMat(org) { return /matanataki/i.test(org || ''); }
// V0.22.3: Matanataki starts in English only, because there is no speech model yet that knows Fijian and that a business may use.
// MATANATAKI_LANGUAGES=1 in .env (or Railway's Variables) turns the 0.22.2 languages back on. Everyone's saved language is kept.
function englishOnly(org) { return isMat(org) && process.env.MATANATAKI_LANGUAGES !== '1'; }
const matPeople = (ws) => db.all('SELECT * FROM users WHERE workspace_id=?', ws).filter(u => isMat(u.org));
// The settings hold a part per organisation. A person gets their own side's parts only (the admin gets them all).
function settingsFor(req) {
  const S = { ...db.getSettings(req.ws) }; if (isAdmin(req.user)) return S;
  const mat = isMat(req.user.org);
  for (const k of ['vatByOrg', 'workTypesByOrg', 'sheets', 'dailyByOrg']) if (S[k]) S[k] = Object.fromEntries(Object.entries(S[k]).filter(([org]) => isMat(org) === mat));
  if (isMat(ORG0) !== mat) { delete S.vatFiled; delete S.organisation; }
  if (!mat) delete S.matanatakiStartedAt;
  return S;
}
const orgOf = (id) => db.get('SELECT org FROM users WHERE id=?', id)?.org || '';
const sees = (viewer, other) => !!other && (isAdmin(viewer) || other.role === 'admin' || (other.org || '') === (viewer.org || ''));
const seenPeople = (req, cols = 'id,name,first_name,last_name') =>  db.all(`SELECT ${cols},role AS role_,org AS org_ FROM users WHERE workspace_id=? AND active=1`, req.ws)
  .filter(u => sees(req.user, { role: u.role_, org: u.org_ }) && (!matAdmin(req.user) || isMat(u.org_))).map(({ role_, org_, ...u }) => u);
// V0.21.8: managers and C-suite run their own organisation the way the admin runs SaDina: switching people off, the assistant,
// the audit log and the speech training set, for their own organisation only. Bookkeepers stay as they were.
const orgBoss = (u) => isAdmin(u) || (['manager', 'ceo'].includes(u.role) && !!(u.org || ''));
const inScope = (req, ownerId) => ownerId === req.user.id || (can.seeAll(req.user) && (isAdmin(req.user) || orgOf(ownerId) === (req.user.org || '')));
// V0.22.1: an admin who belongs to Matanataki sees Matanataki only in every list (Home, Receipts, hours, Chat, downloads). The other
// organisations are reached on purpose: Settings > Users, and the organisation picker on the Daily report.
const matAdmin = (u) => isAdmin(u) && isMat(u.org);
const scopeIds = (req, wide) => new Set(db.all('SELECT id, org FROM users WHERE workspace_id=?', req.ws).filter(u => isAdmin(req.user) ? wide || !matAdmin(req.user) || isMat(u.org) : u.org === (req.user.org || '')).map(u => u.id));
// ---- the archive: after Matanataki has started from zero, nothing of Matanataki's is deleted for good
const archives = (ws, org) => isMat(org) && !!db.getSettings(ws).matanatakiStartedAt;
const ARCHIVE_TABLES = new Set(['chat_translations', 'entries', 'chat_messages', 'chat_groups', 'chat_members', 'todos', 'daily_logs']);
function keepCopy(ws, org, kind, label, rows, by) {   // rows: [[table, row], ...]
  db.run('INSERT INTO archive(id,workspace_id,org,kind,label,rows,by_name,at) VALUES(?,?,?,?,?,?,?,?)', crypto.randomUUID(), ws, org, kind, String(label).slice(0, 160), JSON.stringify(rows), by, new Date().toISOString());
}
// Takes a record off the lists: archived for Matanataki, deleted for everyone else. True when it was archived.
function dropEntry(ws, e, by) {
  const org = orgOf(e.ownerId), keep = archives(ws, org);
  if (keep) keepCopy(ws, org, e.kind === 'event' ? 'shift' : 'receipt', `${userName(e.ownerId)}: ${e.kind === 'event' ? [e.date, [e.start, e.end].filter(Boolean).join('–'), e.title || e.category] .filter(Boolean).join(' ') : [e.party || e.description, sayMoney(e.amount, curOf(e)), e.date].filter(Boolean).join(', ')}`, [['entries', db.get('SELECT * FROM entries WHERE id=?', e.id)]], by);
  db.deleteEntry(ws, e.id); return keep;
}
const reviewers = (ws, org) => db.all("SELECT id FROM users WHERE workspace_id=? AND active=1 AND role IN ('bookkeeper','manager') AND org=?", ws, org || '');
const decorate = (e) => ({ ...e, ownerName: userName(e.ownerId) });
// V0.21.2: managers and C-suite delete any receipt of anyone in their own organisation (their own too), approved or paid as well.
// The admin deletes any. Everyone else: their own, while it is waiting. Every delete is in the audit log and the owner is told.
const orgOfUser = (id) => db.get('SELECT org FROM users WHERE id=?', id)?.org || '';
const canManageDelete = (u, ownerId) => isAdmin(u) || (['manager', 'ceo'].includes(u.role) && !!(u.org || '') && orgOfUser(ownerId) === u.org);
const decorateFor = (req) => { const memo = new Map(), boss = (id) => (memo.has(id) ? memo.get(id) : memo.set(id, canManageDelete(req.user, id)).get(id));
  return (e) => ({ ...decorate(e), canDelete: boss(e.ownerId) || (e.state === 'submitted' && e.ownerId === req.user.id) }); };
const visible = (req, e) => e && inScope(req, e.ownerId);
// V0.18 (review 1 and 2): the two roles tied to a job (C-suite signs off the month, Bookkeeper marks paid) are given and taken away by
// the admin only, and nobody but the admin changes their own role. A manager sets passwords and gets sign-in links only for people at
// user level; for another manager the link goes straight to that person's own email or phone, never to the manager's screen.
const JOB_ROLES = ['ceo', 'bookkeeper'], MANAGERS_LV = ['bookkeeper', 'manager', 'ceo', 'admin'];
const JOB_ROLE_MSG = 'Only the admin can make someone C-suite or Bookkeeper, or take it away.';
const guarded = (req, u) => !isAdmin(req.user) && u.id !== req.user.id && MANAGERS_LV.includes(u.role);
// V0.18 (review 5): money in different currencies is never added together. Totals are kept per currency ({ FJD: 1240.5, NZD: 47.18 })
// until SaDina converts with an exchange rate.
const curOf = (e) => okCurrency(e.currency) || 'FJD';
const byCurrency = (list) => { const t = {}; for (const e of list) { const c = curOf(e); t[c] = Math.round(((t[c] || 0) + (Number(e.amount) || 0)) * 100) / 100; } return t; };
const sayMoney = (n, cur) => `${CUR_SHORT[cur] && cur !== 'FJD' ? CUR_SHORT[cur] : '$'}${(Number(n) || 0).toFixed(2)}`;
const sayTotals = (t) => Object.keys(t).length ? Object.entries(t).sort(([a], [b]) => (a !== 'FJD') - (b !== 'FJD')).map(([c, n]) => sayMoney(n, c)).join(' and ') : '$0.00';
// V0.18 (review 6): a signed-off month is closed. Its money records cannot be added, changed, unapproved or deleted, and its clock times
// cannot be changed, until C-suite or the admin reopens it (with a reason, in the audit log). A sign-off by the admin closes the month
// for everyone; one by C-suite closes it for their own organisation. Sign-offs made before 0.18 close it for everyone.
const monthLocked = (ws, ownerId, date) => {
  if (!/^\d{4}-\d{2}/.test(date || '')) return null;
  const org = orgOf(ownerId);
  return db.get("SELECT * FROM signoffs WHERE workspace_id=? AND month=? AND reopened_at IS NULL AND (org IN ('', '*') OR org=?) ORDER BY at DESC LIMIT 1", ws, String(date).slice(0, 7), org) || null;
};
const MONTH_SHUT = (date) => `${new Date(String(date).slice(0, 7) + '-15T12:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })} is signed off. Ask C-suite or the admin to reopen it first.`;
const notLocked = (ws, ownerId, ...dates) => { for (const d of dates) if (monthLocked(ws, ownerId, d)) throw bad(409, MONTH_SHUT(d), { locked: String(d).slice(0, 7) }); };
// V0.12: everyone's names (and the organisations) help the speech recogniser spell them right.
// V0.22.1: Matanataki's names go only with Matanataki's recordings, and nobody else's names do.
const sttNames = (req) => { const all = isAdmin(req.user) && !matAdmin(req.user), mat = isMat(req.user.org);
  return [...new Set([...db.all('SELECT name, org, role FROM users WHERE workspace_id=? AND active=1', req.ws).flatMap(u => all || isMat(u.org) === mat ? [u.name, u.org] : u.role === 'admin' ? [u.name] : []), 'SaDina', ...(all || mat ? ['Matanataki'] : []), ...(all || !mat ? ['Naivuatolu'] : [])].filter(Boolean))]; };
const rolesOf = (ws) => db.all('SELECT name, base FROM roles WHERE workspace_id=? ORDER BY rowid', ws);
// V0.22.1: a role somebody added is not shown across the Matanataki line, and cannot be changed from the other side of it
const roleAcross = (req, name) => { if (isAdmin(req.user)) return { mine: true, theirs: false }; const mat = isMat(req.user.org), us = db.all("SELECT org FROM users WHERE workspace_id=? AND role<>'admin' AND lower(role_label)=lower(?)", req.ws, name); return { mine: us.some(u => isMat(u.org) === mat), theirs: us.some(u => isMat(u.org) !== mat) }; };
const rolesFor = (req) => rolesOf(req.ws).filter(r => { if (DEFAULT_ROLES.some(([n]) => n.toLowerCase() === r.name.toLowerCase())) return true; const x = roleAcross(req, r.name); return x.mine || !x.theirs; });
// V0.14: each organisation's logo, put at the top of its spreadsheets and PDFs. Kept as a JPEG on white (PDF needs that), at most 600 x 200.
const logoKey = (org) => crypto.createHash('sha1').update(String(org || '')).digest('hex').slice(0, 16);
function logoFor(org) {
  const f = path.join(LOGOS, logoKey(org) + '.jpg'); if (!fs.existsSync(f)) return null;
  try { const m = JSON.parse(fs.readFileSync(f.replace(/\.jpg$/, '.json'), 'utf8')); return { file: f, w: m.w, h: m.h, v: m.v }; } catch { return null; }
}

// ================= public =================
app.get('/api/health', (_q, res) => res.json({ ok: true }));
app.get('/api/public', (_q, res) => res.json({ sovereign: isSovereign(), needsSetup: !db.get('SELECT id FROM users LIMIT 1'), version: VERSION, released: releaseOf(VERSION)?.date || null }));
// V0.21.4: the version running now, its date and what's new, so an open app can offer "Update" and show what changed
app.get('/api/version', (_q, res) => { res.set('Cache-Control', 'no-store'); res.json({ version: VERSION, released: releaseOf(VERSION)?.date || null, notes: releaseOf(VERSION)?.notes || [], history: RELEASES.slice(0, 8) }); });
const loginLimiter = new Map(), nameLimiter = new Map();
// V0.18 (review 4): count wrong tries by the phone's own address (Cloudflare passes it on), not by the secure link's, so one stranger
// cannot lock everyone out; and by the name or email tried, so one account cannot be guessed at from many places.
const clientIp = (req) => (req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1') && req.get('cf-connecting-ip') ? String(req.get('cf-connecting-ip')) : req.ip;
const recent = (m, k, ms) => (m.get(k) || []).filter(t => Date.now() - t < ms);
app.post('/api/login', wrap(async (req, res) => {
  const login = req.body.login ?? req.body.email ?? req.body.name, k = clientIp(req), nk = String(login || '').trim().toLowerCase(), now = Date.now();
  const rec = recent(loginLimiter, k, 15 * 60000), nrec = recent(nameLimiter, nk, 15 * 60000);
  if (rec.length >= 10 || nrec.length >= 10) { recordLogin(req, null, false, login, 'too many tries'); throw bad(429, 'Too many attempts. Wait 15 minutes.'); }
  const r = auth.loginPin(WS0, login, req.body.password ?? req.body.pin);
  if (!r) { rec.push(now); loginLimiter.set(k, rec); nrec.push(now); nameLimiter.set(nk, nrec); recordLogin(req, auth.findLogin(WS0, login), false, login, 'wrong password'); throw bad(401, 'Email or password is wrong'); }
  recordLogin(req, r.user, true, login);   // V0.21.6
  res.json(r);
}));
// V4: Forgot PIN. Emails a one-time sign-in link (valid 1 hour) when email is set up; otherwise tells the admins in the app.
// The answer is the same whether or not the address exists, so it cannot be used to find out who has an account.
const forgotLimiter = new Map();
app.post('/api/login/forgot', wrap(async (req, res) => {
  const k = clientIp(req), now = Date.now(), rec = recent(forgotLimiter, k, 60 * 60000);
  if (rec.length >= 5) throw bad(429, 'Too many requests. Try again in an hour.');
  rec.push(now); forgotLimiter.set(k, rec);
  const u = auth.findLogin(WS0, req.body.login), answer = { message: 'If that email is set up in SaDina, a link to set a new password is on its way. If nothing arrives in a few minutes, ask your admin to set a new password for you.' };
  if (!u) return res.json(answer);
  let sent = false;
  if (u.email && (mailReady() || process.env.MOCK === '1')) {
    const link = `${linkBase(req, PORT).base}/?reset=${auth.createInvite(u.id, 1)}`;   // V0.17.1: never a localhost link
    try { await sendMail({ to: u.email, subject: 'Set a new SaDina password', text: `Bula ${u.name},\n\nOpen this link on your phone to sign in to SaDina and set a new password. It works once, for one hour:\n\n${link}\n\nIf you did not ask for this, you can ignore this email.` }); sent = true; }
    catch (e) { console.error('Forgot PIN email failed:', e.message); }
  }
  if (!sent) for (const a of db.all("SELECT id FROM users WHERE workspace_id=? AND role IN ('admin','ceo') AND active=1", WS0)) db.notify(a.id, `${u.name} forgot their password. Set a new one in Settings, Users, Edit.`, 'pin');
  db.audit(WS0, 'pin-forgot', u.id, { emailed: sent }, u.name);
  res.json(answer);
}));
app.post('/api/login/invite', wrap(async (req, res) => {
  const r = auth.redeemInvite(req.body.token);
  if (!r) throw bad(401, 'This setup link has expired or was already used. Ask for a new one.');
  recordLogin(req, r.user, true, r.user?.name, 'sign-in link');   // V0.21.6
  res.json(r);
}));

// ================= everything below needs a signed-in user =================
app.use('/api', auth.middleware);
app.get('/api/filekey', (req, res) => res.json({ fileKey: auth.fileKey(req.token) }));   // V0.18: a fresh file key, asked for every hour
app.post('/api/logout', (req, res) => { auth.logout(req.token); res.json({ ok: true }); });

// ================= V0.21.8: FPIC (free, prior and informed consent) for the pilot =================
// Before anyone uses SaDina, they are told plainly that the admin can see what is in their account, and they choose. Nothing else
// opens until they tap I agree (Voice only: SaDina reads it out, then they tap the tick). If they tap I don't agree, they cannot get in,
// and the admin gets a Chat message saying who said no and how to reach them, so the admin can talk to them. The question comes back
// each time they open SaDina until they agree. Every answer is in the audit log with the version of the words they saw.
// The admin is not asked. Change FPIC_VERSION whenever the words change: everyone is then asked again.
const FPIC_VERSION = '2026-12-pilot-1';
const adminNames = (ws) => db.all("SELECT name FROM users WHERE workspace_id=? AND role='admin' AND active=1 ORDER BY created_at", ws).map(u => u.name);
function fpicText(ws) {
  const names = adminNames(ws), who = names.length ? listNames(names) : 'The admin', many = names.length > 1;
  return ['Before you start.', 'SaDina is being tried out in a pilot.',
    `During the pilot, ${who} ${many ? 'are the administrators' : 'is the administrator'}. ${many ? 'They' : names.length ? names[0].split(' ')[0] : 'The admin'} can see what is in your SaDina account: your hours, receipts, notes, chats, voice recordings and photos. This is to check that SaDina works and to fix problems.`,
    'The managers in your organisation can see your records, as before.',
    `You can say no. If you say no, you cannot use SaDina yet, and ${who} will contact you to talk about it.`,
    'You can ask questions before you agree.'];
}
const fpicOk = (u) => isAdmin(u) || (u.fpic_status === 'agreed' && u.fpic_version === FPIC_VERSION);
const fpicStatusOf = (u) => isAdmin(u) ? 'admin' : fpicOk(u) ? 'agreed' : u.fpic_status === 'declined' && u.fpic_version === FPIC_VERSION ? 'declined' : 'waiting';
function fpicFor(req) { return fpicOk(req.user) ? null : { version: FPIC_VERSION, status: fpicStatusOf(req.user), text: fpicText(req.ws), admins: adminNames(req.ws) }; }
// Until they agree, only these answer: who am I (it carries the question), the answer itself, signing out, and SaDina's voice reading it out.
const FPIC_OPEN = new Set(['/me', '/fpic', '/logout', '/filekey', '/tts']);
app.use('/api', (req, res, next) => (fpicOk(req.user) || FPIC_OPEN.has(req.path) ? next() : res.status(428).json({ error: 'Please read the consent and answer it first.', fpic: true })));
app.post('/api/fpic', wrap(async (req, res) => {
  if (isAdmin(req.user)) return res.json({ ok: true, status: 'admin' });
  if (typeof req.body.agree !== 'boolean') throw bad(400, 'Say yes or no.');
  const agree = req.body.agree, u = req.user, before = fpicStatusOf(u), now = new Date().toISOString(), status = agree ? 'agreed' : 'declined';
  db.run('UPDATE users SET fpic_status=?, fpic_at=?, fpic_version=? WHERE id=?', status, now, FPIC_VERSION, u.id);
  db.audit(req.ws, agree ? 'fpic-agree' : 'fpic-decline', u.id, { version: FPIC_VERSION, org: u.org || '', profile: u.profile }, u.name);
  const reach = [u.phone, u.email].filter(Boolean).join(' · ') || 'no phone or email on their card';
  const tell = (text) => { for (const a of db.all("SELECT id FROM users WHERE workspace_id=? AND role='admin' AND active=1", req.ws)) postChat(req, a.id, { text }); };
  // Said no: the admin is told who and how to reach them (at most once in 12 hours for the same person, so a tap again is not a flood).
  if (!agree && (!u.fpic_alerted_at || Date.now() - Date.parse(u.fpic_alerted_at) > 12 * 3600000)) {
    tell(`⚠ ${u.name}${u.org ? ` (${u.org})` : ''} said NO to the SaDina consent (FPIC) and cannot use SaDina yet. Reach them: ${reach}. Please contact them and explain why it is needed. Next time they open SaDina, they are asked again.`);
    db.run('UPDATE users SET fpic_alerted_at=? WHERE id=?', now, u.id);
  }
  if (agree && before === 'declined') tell(`✓ ${u.name}${u.org ? ` (${u.org})` : ''} has now agreed to the SaDina consent (FPIC).`);
  res.json({ ok: true, status });
}));
app.get('/api/me', (req, res) => {
  const unread = db.get('SELECT COUNT(*) n FROM notifications WHERE user_id=? AND read_at IS NULL', req.user.id).n;
  const openTodos = db.get("SELECT COUNT(*) n FROM todos WHERE user_id=? AND status='open'", req.user.id).n, rv = req.user.notes_reviewed_at || '';
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  res.json({ user: auth.publicUser(req.user), fileKey: auth.fileKey(req.token), backup: isAdmin(req.user) ? backupState() : undefined, settings: settingsFor(req), noVat: isMat(req.user.org), englishOnly: englishOnly(req.user.org), started: isMat(req.user.org) || isAdmin(req.user) ? db.getSettings(req.ws).matanatakiStartedAt || null : null, providers: describeProviders(), today: todayStr(), auditIntact: db.auditIntactQuick(req.ws), unread, langs: LANGS, roles: ROLES, profiles: PROFILES,
    roleNames: rolesFor(req), orgs: isAdmin(req.user) ? [...new Set(db.all('SELECT org FROM users WHERE workspace_id=?', req.ws).map(u => u.org).filter(Boolean))].sort() : [req.user.org].filter(Boolean),   // V0.21.8: only the admin sees the other organisations' names
    fpic: fpicFor(req),
    notes: { open: openTodos, reviewDue: openTodos >= 15 || (openTodos >= 3 && rv < weekAgo && !!db.get("SELECT 1 FROM todos WHERE user_id=? AND status='open' AND created_at<?", req.user.id, weekAgo)) },
    version: VERSION, released: releaseOf(VERSION)?.date || null, level: levelOf(req.user), dailyType: dailyType(req.ws, req.user.org || ''), logo: logoFor(req.user.org) ? { v: logoFor(req.user.org).v } : null,
    perms: { editPeople: can.editPeople(req.user), overrideClock: can.overrideClock(req.user), personExport: can.personExport(req.user), admin: can.adminOnly(req.user), orgAdmin: orgBoss(req.user), markPaid: can.markPaid(req.user), signOff: can.signOff(req.user) } });
});
app.put('/api/settings', auth.require('manageUsers'), (req, res) => {
  const { matanatakiStartedAt, ...body } = req.body || {}, s = { ...db.getSettings(req.ws), ...body }; db.setSettings(req.ws, s); db.audit(req.ws, 'settings', 'settings', Object.keys(req.body), req.user.name); res.json(s);
});

// ---- users
// V1.1: each person picks how they use SaDina (voice only, text only, or voice and text) and their usual language.
app.post('/api/me/prefs', wrap(async (req, res) => {
  const profile = req.body.profile ?? req.user.profile, lang = req.user.savedLang ?? req.body.lang ?? req.user.lang;   // V0.22.3: English only leaves the saved language alone
  if (!PROFILES.includes(profile) || !LANGS[lang]) throw bad(400, 'Bad value');
  // V0.21.7: SaDina's voice and the text size go with the person (every phone they sign in on), not just this phone
  const voice = req.body.voice ?? req.user.voice ?? '', textSize = req.body.textSize ?? req.user.text_size ?? '';
  if ((voice && !VOICE_KEYS.includes(voice)) || (textSize && !TEXT_SIZES.includes(textSize))) throw bad(400, 'Bad value');
  db.run('UPDATE users SET profile=?, lang=?, voice=?, text_size=? WHERE id=?', profile, lang, voice, textSize, req.user.id);
  db.audit(req.ws, 'prefs', req.user.id, { profile, lang, ...(req.body.voice !== undefined ? { voice } : {}), ...(req.body.textSize !== undefined ? { textSize } : {}) }, req.user.name); res.json({ ok: true, profile, lang, voice, textSize });
}));
// V4: anyone can set their own PIN (after a Forgot PIN link, or any time from More).
// V0.14: a password, at least 8 characters (/me/pin is the old name and still works).
app.post(['/api/me/password', '/api/me/pin'], wrap(async (req, res) => {
  try { auth.setPin(req.user.id, req.body.password ?? req.body.pin, req.token); } catch (e) { throw bad(400, e.message); }
  db.audit(req.ws, 'password-change', req.user.id, {}, req.user.name); res.json({ ok: true });
}));
// V0.14: Account. Personal info (first and last name, date of birth, photo) and sign-in details (email, mobile) are the person's own to change.
app.post('/api/me/account', wrap(async (req, res) => {
  const u = req.user, b = req.body, out = {};
  if (b.firstName !== undefined || b.lastName !== undefined) {
    const nm = splitName('', b.firstName ?? u.first_name, b.lastName ?? u.last_name);
    if (!nm.name) throw bad(400, 'Your name cannot be empty.');
    if (nm.name.toLowerCase() !== u.name.toLowerCase() && db.get('SELECT id FROM users WHERE workspace_id=? AND lower(name)=lower(?) AND id<>?', req.ws, nm.name, u.id)) throw bad(409, 'Someone already has that name.');
    db.run('UPDATE users SET name=?, first_name=?, last_name=? WHERE id=?', nm.name, nm.first, nm.last, u.id); out.name = nm.name;
  }
  if (b.dob !== undefined) {
    const d = String(b.dob || '');
    if (d && (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > todayStr() || d < '1900-01-01')) throw bad(400, 'That date of birth does not look right.');
    db.run('UPDATE users SET dob=? WHERE id=?', d, u.id); out.dob = d;
  }
  if (b.email !== undefined) {
    const e = normEmail(b.email);
    if (e && !validEmail(e)) throw bad(400, 'That email address does not look right.');
    if (e && db.get('SELECT id FROM users WHERE workspace_id=? AND email=? AND id<>?', req.ws, e, u.id)) throw bad(409, 'Someone already has that email.');
    db.run('UPDATE users SET email=? WHERE id=?', e, u.id); out.email = e;
  }
  if (b.phone !== undefined) {
    if (!validPhone(b.phone)) throw bad(400, 'That mobile number does not look right. Use numbers only, for example +679 912 3456.');
    db.run('UPDATE users SET phone=? WHERE id=?', normPhone(b.phone), u.id); out.phone = normPhone(b.phone);
  }
  db.audit(req.ws, 'account-update', u.id, Object.keys(out), req.user.name);
  res.json({ ok: true, user: auth.publicUser(db.get('SELECT * FROM users WHERE id=?', u.id)) });
}));
// V0.14: a photo of yourself, shown in chat instead of your initials. Kept small and square; anyone signed in can see it.
app.post('/api/me/photo', upload.single('image'), wrap(async (req, res) => {
  if (!req.file) throw bad(400, 'No photo');
  const src = await readablePhoto(req.file.buffer);
  let buf; try { buf = await sharp(src).rotate().resize(320, 320, { fit: 'cover', position: 'attention' }).jpeg({ quality: 82 }).toBuffer(); } catch { throw bad(400, 'That does not look like a photo.'); }
  fs.writeFileSync(path.join(PHOTOS, `${req.user.id}.jpg`), buf);
  const v = Date.now().toString(36); db.run('UPDATE users SET photo=? WHERE id=?', v, req.user.id);
  db.audit(req.ws, 'photo', req.user.id, { bytes: buf.length }, req.user.name); res.json({ ok: true, photoV: v });
}));
app.delete('/api/me/photo', (req, res) => { fs.rmSync(path.join(PHOTOS, `${req.user.id}.jpg`), { force: true }); db.run("UPDATE users SET photo='' WHERE id=?", req.user.id); db.audit(req.ws, 'photo-remove', req.user.id, {}, req.user.name); res.json({ ok: true }); });
app.get('/api/users/:id/photo', (req, res) => {
  const u = db.get('SELECT id, photo, role, org FROM users WHERE workspace_id=? AND id=?', req.ws, req.params.id);
  if (!u || !u.photo || (u.id !== req.user.id && !sees(req.user, u))) return res.status(404).end();   // V0.21.8: not someone in another organisation
  res.set('cache-control', 'private, max-age=86400'); res.sendFile(path.join(PHOTOS, `${path.basename(u.id)}.jpg`));
});
// V0.21.7: SaDina's six voices (public/voices.js) and the three text sizes
const VOICE_KEYS = ['us_f', 'uk_f', 'us_m', 'uk_m', 'hi_f', 'hi_m'], VOICE_NAMES = { us_f: 'April', uk_f: 'Joanna', us_m: 'James', uk_m: 'David', hi_f: 'Priya', hi_m: 'Ravi' }, TEXT_SIZES = ['s', 'm', 'l'];
app.get('/api/users', auth.require('review'), (req, res) => { const ids = scopeIds(req, true);
  res.json(db.all('SELECT id,name,first_name AS firstName,last_name AS lastName,email,phone,role,role_label,profile,lang,title,active,autonomy,org,speech_consent AS speechConsent,(pin_hash IS NOT NULL) AS hasPin,photo AS photoV,voice,fpic_status,fpic_version,fpic_at AS fpicAt FROM users WHERE workspace_id=? AND removed_at=\'\' ORDER BY org,first_name,last_name', req.ws)
    .filter(u => ids.has(u.id)).map(({ role_label, fpic_status, fpic_version, ...u }) => ({ ...u, roleLabel: roleLabelOf({ ...u, role_label }), fpic: fpicStatusOf({ ...u, fpic_status, fpic_version }) }))); });   // V0.21.8: fpic = agreed, declined, waiting (or admin)
// V0.12: a role name picks the permission level it works like (Associate works like Worker, and so on).
function roleFrom(ws, body, cur) {
  if (body.roleName) { const r = db.get('SELECT name, base FROM roles WHERE workspace_id=? AND lower(name)=lower(?)', ws, String(body.roleName).trim()); if (!r) throw bad(400, 'Unknown role'); return { role: r.base, label: r.name }; }
  if (body.role) return { role: body.role, label: roleLabelOf({ role: body.role }) };
  return cur;
}
app.post('/api/users', auth.require('editPeople'), wrap(async (req, res) => {
  const { profile, lang, title, pin } = req.body, email = normEmail(req.body.email), name = splitName(req.body.name, req.body.firstName, req.body.lastName).name;
  const org = String(req.body.org || req.user.org || '').trim(), { role, label } = roleFrom(req.ws, req.body, { role: 'worker', label: 'Worker' });
  if (!name) throw bad(400, 'Name required');
  if (role === 'admin' && !isAdmin(req.user)) throw bad(403, 'Only the admin can make someone an admin.');
  if (JOB_ROLES.includes(role) && !isAdmin(req.user)) throw bad(403, JOB_ROLE_MSG);   // V0.18 (review 1)
  if (!isAdmin(req.user) && org !== (req.user.org || '')) throw bad(403, 'You can add users to your own organisation.');
  if (!isAdmin(req.user) && MANAGERS_LV.includes(role) && (req.body.password || pin)) throw bad(403, 'Only the admin can set a password for a manager. SaDina sends them a sign-in link instead.');
  if (email && !validEmail(email)) throw bad(400, 'That email address does not look right.');
  if (!validPhone(req.body.phone)) throw bad(400, 'That mobile number does not look right. Use numbers only, for example +679 912 3456.');
  if (email && db.get('SELECT id FROM users WHERE workspace_id=? AND email=?', req.ws, email)) throw bad(409, 'Someone already has that email.');
  if (db.get('SELECT id FROM users WHERE workspace_id=? AND lower(name)=lower(?)', req.ws, String(name).trim())) throw bad(409, 'Someone already has that name.');
  let u; try { u = auth.createUser({ workspaceId: req.ws, name, firstName: req.body.firstName, lastName: req.body.lastName, roleLabel: label, role, profile, lang, title, pin: req.body.password || pin || null, org, email, phone: req.body.phone }); } catch (e) { throw bad(400, e.message); }
  db.audit(req.ws, 'user-create', u.id, { name, role, profile }, req.user.name);
  res.json({ user: auth.publicUser(u), ...(await sendInvite(req, u)) });
}));
// V0.13 (review note 8): "Add user" sends the new person their sign-in link by text message and by email, with a line saying what it is.
// Email goes from the server when SMTP is set up; a text goes from the server when Twilio is set up. Whatever could not be sent
// comes back to the app, which opens Messages or Mail on the admin's phone with the words filled in.
// V0.17.1: the link uses an address a phone can reach (the secure share address, or this Mac's Wi-Fi address), never "localhost".
async function sendInvite(req, u) {
  const where = linkBase(req, PORT), invite = auth.createInvite(u.id), link = `${where.base}/?invite=${invite}`, first = u.first_name || splitName(u.name).first;
  const text = `Bula ${first}! ${req.user.name} has added you to SaDina, the app for your hours, receipts and notes. Tap this link on your phone to sign in. It works once, within 7 days: ${link}`;
  const out = { invite, link, text, subject: 'Your SaDina sign-in link', email: u.email || '', phone: u.phone || '', emailed: false, texted: false, problems: [], reach: where.reach, reachNote: REACH_NOTE[where.reach] || '' };
  const hide = guarded(req, u);   // V0.18 (review 2): a manager never sees another manager's sign-in link
  if (u.email && (mailReady() || process.env.MOCK === '1')) {
    try { await sendMail({ to: u.email, subject: out.subject, text: `${text}\n\nIf you were not expecting this, you can ignore it.` }); out.emailed = true; } catch (e) { out.problems.push('Email: ' + e.message); }
  }
  if (u.phone && (smsReady() || process.env.MOCK === '1')) {
    try { await sendSms({ to: u.phone, text }); out.texted = true; } catch (e) { out.problems.push('Text message: ' + e.message); }
  }
  db.audit(req.ws, 'invite', u.id, { emailed: out.emailed, texted: out.texted, withheld: hide }, req.user.name);
  if (hide) {
    const sent = out.emailed || out.texted;
    return { withheld: true, emailed: out.emailed, texted: out.texted, email: out.email, phone: out.phone, problems: out.problems,
      message: sent ? 'The link went to their own ' + [out.texted && 'phone', out.emailed && 'email'].filter(Boolean).join(' and ') + '.' : 'SaDina could not send it by itself (no email or text service set up, or no email or mobile number on their card). Ask the admin to send this invite.' };
  }
  return out;
}
// V0.18 (review 3): sign a person out on every phone (a lost phone, a leaked password). Setting a password does this by itself.
app.post('/api/users/:id/signout', auth.require('editPeople'), wrap(async (req, res) => {
  const u = db.get('SELECT * FROM users WHERE id=? AND workspace_id=?', req.params.id, req.ws);
  if (!u || !inScope(req, u.id)) throw bad(404, 'No such user');
  if (u.role === 'admin' && !isAdmin(req.user) ) throw bad(403, 'Only the admin can do that for an admin.');
  const n = auth.endSessions(u.id, u.id === req.user.id ? req.token : null);
  db.audit(req.ws, 'signout-everywhere', u.id, { sessions: n }, req.user.name); res.json({ ok: true, sessions: n });
}));
app.post('/api/me/signout-others', (req, res) => { const n = auth.endSessions(req.user.id, req.token); db.audit(req.ws, 'signout-everywhere', req.user.id, { sessions: n }, req.user.name); res.json({ ok: true, sessions: n }); });
app.post('/api/users/:id/invite', auth.require('editPeople'), wrap(async (req, res) => {
  const u = db.get('SELECT * FROM users WHERE id=? AND workspace_id=?', req.params.id, req.ws);
  if (!u || !inScope(req, u.id)) throw bad(404, 'No such user');
  if (u.role === 'admin' && !isAdmin(req.user)) throw bad(403, 'Only the admin can do that for an admin.');
  res.json(await sendInvite(req, u));
}));
app.patch('/api/users/:id', auth.require('editPeople'), wrap(async (req, res) => {
  const u = db.get('SELECT * FROM users WHERE id=? AND workspace_id=?', req.params.id, req.ws);
  if (!u || !inScope(req, u.id)) throw bad(404, 'No such user');
  if (u.removed_at) throw bad(404, 'No such user');   // V0.22.1
  // V0.14: managers edit users too. The admin alone edits admins, makes someone an admin, switches a user off and sets the assistant.
  if (!isAdmin(req.user)) {
    if (u.role === 'admin') throw bad(403, 'Only the admin can change an admin.');
    // V0.21.8: managers and C-suite also switch people off and the assistant on or off, in their own organisation (inScope, above)
    if (req.body.active !== undefined && !req.body.active !== !u.active) {
      if (!orgBoss(req.user)) throw bad(403, 'Only the admin, a manager or C-suite can switch a user off.');
      if (u.id === req.user.id) throw bad(403, 'You cannot switch yourself off. Ask the admin.');
    }
    if (req.body.autonomy !== undefined && Number(req.body.autonomy) !== Number(u.autonomy || 0) && !orgBoss(req.user)) throw bad(403, 'Only the admin, a manager or C-suite can switch the assistant on or off.');
    if (req.body.org !== undefined && String(req.body.org).trim() !== (req.user.org || '')) throw bad(403, 'You can keep users in your own organisation only.');
  }
  const email = req.body.email === undefined ? u.email : normEmail(req.body.email);
  if (email && !validEmail(email)) throw bad(400, 'That email address does not look right.');
  if (email && db.get('SELECT id FROM users WHERE workspace_id=? AND email=? AND id<>?', req.ws, email, u.id)) throw bad(409, 'Someone already has that email.');
  const phone = req.body.phone === undefined ? u.phone : normPhone(req.body.phone);
  if (!validPhone(phone)) throw bad(400, 'That mobile number does not look right. Use numbers only, for example +679 912 3456.');
  const nm = (req.body.firstName !== undefined || req.body.lastName !== undefined) ? splitName('', req.body.firstName ?? u.first_name, req.body.lastName ?? u.last_name) : req.body.name !== undefined ? splitName(req.body.name) : { name: u.name, first: u.first_name, last: u.last_name };
  const rl = roleFrom(req.ws, req.body, { role: u.role, label: u.role_label });
  const next = { name: nm.name, org: String(req.body.org ?? u.org ?? '').trim(), role: rl.role, profile: req.body.profile ?? u.profile, lang: req.body.lang ?? u.lang, active: req.body.active ?? u.active, title: req.body.title ?? u.title, autonomy: req.body.autonomy ?? u.autonomy };
  if (![0, 1, 2, 3].includes(Number(next.autonomy))) throw bad(400, 'Autonomy must be 0, 1, 2 or 3');
  if (!next.name) throw bad(400, 'Name required');
  if (!ROLES.includes(next.role) || !PROFILES.includes(next.profile) || !LANGS[next.lang]) throw bad(400, 'Bad value');
  if (next.role === 'admin' && u.role !== 'admin' && !isAdmin(req.user)) throw bad(403, 'Only the admin can make someone an admin.');
  if (!isAdmin(req.user) && next.role !== u.role) {   // V0.18 (review 1)
    if (u.id === req.user.id) throw bad(403, 'You cannot change your own role. Ask the admin.');
    if (JOB_ROLES.includes(next.role) || JOB_ROLES.includes(u.role)) throw bad(403, JOB_ROLE_MSG);
  }
  if ((req.body.password || req.body.pin) && guarded(req, u)) throw bad(403, 'Only the admin can set a password for a manager. Send them an invite instead: it goes to their own email or phone.');   // V0.18 (review 2)
  if (next.name.toLowerCase() !== u.name.toLowerCase() && db.get('SELECT id FROM users WHERE workspace_id=? AND lower(name)=lower(?) AND id<>?', req.ws, next.name, u.id)) throw bad(409, 'Someone already has that name.');
  // Never leave the app without someone who can manage people.
  if (u.role === 'admin' && (next.role !== 'admin' || !next.active) && !db.get("SELECT id FROM users WHERE workspace_id=? AND role='admin' AND active=1 AND id<>?", req.ws, u.id)) throw bad(409, 'Keep at least one admin.');
  if (req.body.password || req.body.pin) { try { auth.setPin(u.id, req.body.password || req.body.pin, u.id === req.user.id ? req.token : null); } catch (e) { throw bad(400, e.message); } }
  db.run('UPDATE users SET phone=? WHERE id=?', phone || '', u.id);
  if (req.body.voice !== undefined) { const v = String(req.body.voice || ''); if (v && !VOICE_KEYS.includes(v)) throw bad(400, 'Unknown voice'); db.run('UPDATE users SET voice=? WHERE id=?', v, u.id); }   // V0.21.7: the voice SaDina speaks to them with
  if (req.body.dob !== undefined) { const d = String(req.body.dob || ''); if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) throw bad(400, 'That date of birth does not look right.'); db.run('UPDATE users SET dob=? WHERE id=?', d, u.id); }
  db.run('UPDATE users SET email=?,name=?,org=?,role=?,profile=?,lang=?,active=?,title=?,autonomy=?,first_name=?,last_name=?,role_label=? WHERE id=?', email, next.name, next.org, next.role, next.profile, next.lang, next.active ? 1 : 0, next.title, Number(next.autonomy), nm.first, nm.last, rl.label || '', u.id);
  const { pin, password, ...logged } = req.body;
  db.audit(req.ws, 'user-update', u.id, { ...logged, ...(pin || password ? { password: 'reset' } : {}), ...(next.name !== u.name ? { renamedFrom: u.name } : {}) }, req.user.name); res.json({ ok: true });
}));

// ================= V0.22.1: Matanataki launch (4 January 2027) =================
// Remove a person: they cannot sign in and are off every list. The hours they worked stay in past timesheets and reports, under their name.
app.post('/api/users/:id/remove', auth.require('adminOnly'), wrap(async (req, res) => {
  const u = db.get("SELECT * FROM users WHERE id=? AND workspace_id=? AND removed_at=''", req.params.id, req.ws);
  if (!u || !isMat(u.org)) throw bad(404, 'No such person in Matanataki.');
  if (isAdmin(u)) throw bad(409, 'An admin cannot be removed. Change their role first.');
  const now = new Date().toISOString();
  auth.endSessions(u.id, null);
  db.run("UPDATE users SET active=0, autonomy=0, removed_at=?, email='', phone='', photo='', pin_hash=NULL, pin_salt=NULL WHERE id=?", now, u.id);
  for (const tb of ['invites', 'push_subs', 'chat_members', 'memories', 'notifications']) db.run(`DELETE FROM ${tb} WHERE user_id=?`, u.id);
  db.run("UPDATE time_requests SET status='declined', decided_by=?, decided_at=? WHERE user_id=? AND status='open'", req.user.name, now, u.id);
  fs.rmSync(path.join(PHOTOS, `${path.basename(u.id)}.jpg`), { force: true });
  db.audit(req.ws, 'user-remove', u.id, { name: u.name, org: u.org }, req.user.name); res.json({ ok: true });
}));
// Start from zero, for Matanataki only: receipts, chats, groups, notes, schedules, hours, daily reports, sign-offs and Rocks. Kept: people and
// their sign-ins, setup (logo, report type, roles), reported problems, sign-in records and the audit log.
// A chat with someone in another organisation is that organisation's too, so it stays.
function launchList(ws) {
  const people = matPeople(ws), ids = new Set(people.map(u => u.id)), admins = new Set(db.all("SELECT id FROM users WHERE workspace_id=? AND role='admin'", ws).map(u => u.id));
  const every = db.listEntries(ws).filter(e => ids.has(e.ownerId)), entries = every.filter(e => KIND_NAME[e.kind]), events = every.filter(e => !KIND_NAME[e.kind]);
  const memo = new Map(), groupMat = (g) => { if (!memo.has(g)) { const o = [...groupOrgs(g)], by = db.get('SELECT created_by FROM chat_groups WHERE id=?', g)?.created_by; memo.set(g, o.length ? o.every(isMat) : ids.has(by)); } return memo.get(g); };
  const chats = db.all('SELECT id, from_id, to_id, group_id, org, voice_id, media_id FROM chat_messages WHERE workspace_id=?', ws).filter(m => m.group_id ? groupMat(m.group_id) : !m.to_id ? isMat(m.org)
    : (ids.has(m.from_id) || ids.has(m.to_id)) && [m.from_id, m.to_id].every(x => ids.has(x) || admins.has(x)));
  const notes = db.all('SELECT id, user_id, voice_id FROM notes WHERE workspace_id=?', ws).filter(n => ids.has(n.user_id)), todos = db.all('SELECT id, user_id, media_id FROM todos WHERE workspace_id=?', ws).filter(n => ids.has(n.user_id));
  const own = (table) => db.all(`SELECT id, user_id FROM ${table} WHERE workspace_id=?`, ws).filter(r => ids.has(r.user_id));
  const org = (table) => db.all(`SELECT id, org FROM ${table} WHERE workspace_id=?`, ws).filter(r => isMat(r.org));
  return { people, ids, admins, entries, events, chats, notes, todos, groups: db.all('SELECT id FROM chat_groups WHERE workspace_id=?', ws).filter(g => groupMat(g.id)),
    clock: own('clock_events'), clockNotes: own('clock_notes'), asks: own('time_requests'), logs: org('daily_logs'), signoffs: org('signoffs') };
}
const launchCounts = (L) => ({ receipts: L.entries.length, chats: L.chats.length, groups: L.groups.length, notes: L.notes.length, todos: L.todos.length, events: L.events.length, clock: L.clock.length, reports: L.logs.length });
app.get('/api/launch', auth.require('adminOnly'), (req, res) => { const L = launchList(req.ws);
  res.json({ doneAt: db.getSettings(req.ws).matanatakiStartedAt || null, orgs: [...new Set(L.people.map(u => u.org))].sort(), ...launchCounts(L) }); });
app.post('/api/launch/clear', auth.require('adminOnly'), wrap(async (req, res) => {
  if (String(req.body.confirm || '').trim().toLowerCase() !== 'matanataki') throw bad(400, 'Type Matanataki to confirm.');
  if (db.getSettings(req.ws).matanatakiStartedAt) throw bad(409, 'Matanataki has already started from zero. It can only be done once.');
  // A backup first. No backup, no clearing. Then a second copy next to the live data (on Railway: on the volume), because the backup
  // folder there can be lost at the next deploy. The cleared photos and recordings are moved into it, not destroyed.
  const b = runBackup(DATA, db.raw); if (b.error) throw bad(500, `Nothing was cleared, because the backup did not work: ${b.error}`);
  const keepDir = path.join(DATA, `before-matanataki-launch-${new Date().toISOString().replace(/[:.]/g, '-')}`), keep = path.join(keepDir, 'mpl.sqlite'); fs.mkdirSync(keepDir, { recursive: true });
  db.raw.exec(`VACUUM INTO '${keep.replace(/'/g, "''")}'`);
  const ws = req.ws, L = launchList(ws), files = [], del = (table, list) => { for (const x of list) db.run(`DELETE FROM ${table} WHERE id=?`, x.id); };
  db.raw.exec('BEGIN');
  try {
    for (const e of L.entries) db.audit(ws, 'entry-delete', e.id, { owner: userName(e.ownerId), kind: e.kind, amount: e.amount ?? null, party: e.party || '', state: e.state, date: e.date, clear: true }, req.user.name);
    del('entries', L.events); del('clock_events', L.clock); del('clock_notes', L.clockNotes); del('time_requests', L.asks); del('daily_logs', L.logs); del('signoffs', L.signoffs);
    for (const g of L.groups) { db.run('DELETE FROM chat_members WHERE group_id=?', g.id); for (const tb of ['chat_reads', 'chat_prefs']) db.run(`DELETE FROM ${tb} WHERE thread=?`, 'g:' + g.id); } del('chat_groups', L.groups);
    putRocks(rockKey(ws, 'Matanataki'), []);
    for (const o of new Set(L.people.map(u => u.org))) for (const tb of ['vat_lines', 'vat_imports']) db.run(`DELETE FROM ${tb} WHERE workspace_id=?`, `${ws}|${o}`);
    del('entries', L.entries); for (const m of L.chats) db.run('DELETE FROM chat_translations WHERE message_id=?', m.id); del('chat_messages', L.chats); del('notes', L.notes); del('todos', L.todos);
    for (const id of L.ids) { db.run('DELETE FROM agent_sessions WHERE user_id=?', id); db.run('DELETE FROM memories WHERE user_id=?', id); if (!L.admins.has(id)) db.run('DELETE FROM notifications WHERE user_id=?', id); }
    // photos and recordings go too, unless something that stays still uses them
    const still = new Set(db.all('SELECT receipt_id FROM entries WHERE receipt_id IS NOT NULL').map(r => r.receipt_id)), shots = fs.readdirSync(RECEIPTS);
    for (const r of db.all('SELECT id, owner_id FROM receipts WHERE workspace_id=?', ws)) if (L.ids.has(r.owner_id) && !still.has(r.id)) { db.run('DELETE FROM receipts WHERE id=?', r.id); for (const f of shots) if (f === r.id + '.jpg' || f.startsWith(r.id + '-')) files.push(path.join(RECEIPTS, f)); }
    for (const id of new Set([...L.chats.map(m => m.voice_id), ...db.all('SELECT id, owner_id FROM voice_notes WHERE workspace_id=?', ws).filter(v => L.ids.has(v.owner_id)).map(v => v.id)].filter(Boolean))) {
      if (['entries', 'clock_notes', 'chat_messages', 'notes', 'time_requests'].some(tb => db.get(`SELECT 1 FROM ${tb} WHERE voice_id=?`, id))) continue;
      const v = db.get('SELECT file FROM voice_notes WHERE id=?', id); if (!v) continue; db.run('DELETE FROM voice_notes WHERE id=?', id); files.push(path.join(VOICE, path.basename(v.file))); }
    for (const id of new Set([...L.chats, ...L.todos].map(m => m.media_id).filter(Boolean))) {
      if (['chat_messages', 'todos'].some(tb => db.get(`SELECT 1 FROM ${tb} WHERE media_id=?`, id))) continue;
      const v = db.get('SELECT file FROM media WHERE id=?', id); if (!v) continue; db.run('DELETE FROM media WHERE id=?', id); files.push(path.join(MEDIA, path.basename(v.file))); }
    db.setSettings(ws, { ...db.getSettings(ws), matanatakiStartedAt: new Date().toISOString() });   // once only: from now on nobody can wipe Matanataki
    db.audit(ws, 'launch-clear', 'matanataki', { ...launchCounts(L), backup: path.basename(keepDir) }, req.user.name);
    db.raw.exec('COMMIT');
  } catch (e) { db.raw.exec('ROLLBACK'); throw e; }
  for (const f of files) try { const to = path.join(keepDir, path.basename(path.dirname(f))); fs.mkdirSync(to, { recursive: true }); fs.renameSync(f, path.join(to, path.basename(f))); } catch (e) { if (e.code !== 'ENOENT') console.error('launch clear:', e.message); }
  res.json({ ok: true, ...launchCounts(L), backup: keep });
}));

// The archive: the admin, and Matanataki's managers and C-suite, see what was taken off and put it back. Chat items are for the admin only.
const seesArchive = (u) => isMat(u.org) && orgBoss(u);
app.get('/api/archive', wrap(async (req, res) => {
  if (!seesArchive(req.user)) throw bad(403, 'Not allowed for your role');
  res.json(db.all('SELECT id,org,kind,label,by_name AS by,at FROM archive WHERE workspace_id=? AND restored_at IS NULL ORDER BY at DESC', req.ws).filter(a => isAdmin(req.user) || (a.org === req.user.org && !['message', 'group'].includes(a.kind))).slice(0, 300));
}));
app.post('/api/archive/:id/restore', wrap(async (req, res) => {
  const a = db.get('SELECT * FROM archive WHERE workspace_id=? AND id=? AND restored_at IS NULL', req.ws, req.params.id);
  if (!seesArchive(req.user) || !a || !(isAdmin(req.user) || (a.org === req.user.org && !['message', 'group'].includes(a.kind)))) throw bad(404, 'Not found');
  const rows = JSON.parse(a.rows).filter(([tb, r]) => ARCHIVE_TABLES.has(tb) && r);
  for (const [tb, r] of rows) if (tb === 'entries' && r.kind !== 'event') notLocked(req.ws, r.owner_id, r.date);
  db.raw.exec('BEGIN');
  try {
    for (const [tb, r] of rows) { const cols = Object.keys(r); db.run(`INSERT OR REPLACE INTO ${tb}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`, ...Object.values(r)); }
    db.run('UPDATE archive SET restored_at=? WHERE id=?', new Date().toISOString(), a.id); db.audit(req.ws, 'archive-restore', a.id, { kind: a.kind, label: a.label }, req.user.name); db.raw.exec('COMMIT');
  } catch (e) { db.raw.exec('ROLLBACK'); throw e; }
  res.json({ ok: true });
}));

// ================= capture =================
const langOf = (req) => (englishOnly(req.user.org) ? 'en' : LANGS[req.body.lang] ? req.body.lang : req.user.lang);
async function interpret(req, text, lang, extra) {
  const today = todayStr(), S = db.getSettings(req.ws);
  const ctx = { today, weekday: new Date(today + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long' }), employee: req.user.name, langName: LANGS[lang],
    expenseCategories: S.expenseCategories, calendarCategories: S.calendarCategories, rocks: getRocks(rockKey(req.ws, req.user.org)) };
  const out = await parseNote(extra ? `${text}\n(${String(extra).slice(0, 400)})` : text, ctx);
  const actions = out.actions.filter(a => ['event', 'petty_cash_in', 'petty_cash_out', 'reimbursement', 'rock_update'].includes(a.kind)).map(a => {
    const c = a.kind === 'rock_update' ? { kind: 'rock_update', rock: a.rock ?? '', status: a.status || null, notes: a.notes || '' } : clean(a.kind, a, today);
    const en = readbackEn(c, today);
    // English read-back is always built from the saved fields, so it cannot disagree with them.
    // For other languages the model writes it; the English version is kept alongside for the bookkeeper and as a fallback.
    const missing = missingFor(c);
    return { ...c, readback: lang === 'en' ? en : (typeof a.readback === 'string' && a.readback.trim() ? a.readback.trim() : en), readbackEn: en, missing, prompt: promptFor(missing) };
  });
  // V0.14: a sentence with several times in it is several schedule items, read back together (the voice screen asks once for all)
  if (!actions.some(a => MONEY.has(a.kind) || a.kind === 'petty_cash_in')) {
    const plan = readPlan(text, today);
    if (plan.length > 1 && plan.length > actions.filter(a => a.kind === 'event').length) {
      const evs = plan.map(p => { const c = clean('event', { ...p, category: 'To-do' }, today), en = readbackEn(c, today); return { ...c, readback: en, readbackEn: en, missing: [], prompt: null, plan: true }; });
      return { actions: [...actions.filter(a => a.kind !== 'event'), ...evs], questions: [], plan: true };
    }
  }
  return { actions, questions: out.questions };
}
// ================= V0.13: spoken commands =================
// Review note 20: "Message Jody that the house weeding is all complete" is a message to Jody, not a to-do. Review note 19: "Read my
// notes", "What are my shifts" asks for what is saved. These are recognised before a note or a voice record is made from the words.
// Nothing is sent here: the app reads the message back and asks "Send it?" first.
const nameKey = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/y/g, 'i').replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
function near(a, b) {   // equal, or one letter apart (Jody / Jodi / Jodie)
  if (a === b) return true; if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return d + (a.length - i) + (b.length - j) <= 1;
}
const MSG_VERB = /^\s*(?:please\s+)?(?:can you\s+)?(?:send\s+(?:a\s+)?(?:message|text|msg)\s+to|send\s+(?:a\s+)?(?:message|text|msg)|write\s+to|message|msg|text|tell|send)\s+(.+)$/i;
const MSG_JOIN = /^(?:that|to say|saying|and say|and tell (?:her|him|them)|say|:|,|-)\s*/i;
function messageIntent(req, text) {
  const m = MSG_VERB.exec(String(text || '').replace(/[“”"]/g, '')); if (!m) return null;
  const words = m[1].replace(/^(?:to|the)\s+/i, '').split(/\s+/);
  const people = seenPeople(req).filter(u => u.id !== req.user.id);   // V0.21.8: own organisation (and the admin) only
  const team = /^(?:the\s+)?(?:team|everyone|everybody|all|group|whole team)$/i;
  for (let n = Math.min(3, words.length - 1); n >= 1; n--) {
    const said = words.slice(0, n).join(' ').replace(/[,:.!?]+$/, ''), key = nameKey(said);
    let to = team.test(said) ? { id: 'team', name: `${req.user.org || 'Team'} group` } : null;
    if (!to) {
      const hits = people.filter(u => nameKey(u.name) === key || near(nameKey(u.first_name || splitName(u.name).first), key) || (n > 1 && near(nameKey(u.name), key)));
      if (hits.length === 1) to = { id: hits[0].id, name: hits[0].name };
      else if (hits.length > 1) to = { many: hits.map(h => h.name) };
    }
    if (!to) continue;
    if (to.many) return { type: 'message', ambiguous: to.many, said };
    const body = words.slice(n).join(' ').replace(/^[,:\s-]+/, '').replace(MSG_JOIN, '').trim();
    if (!body) return null;
    return { type: 'message', toId: to.id, toName: to.name, text: body.charAt(0).toUpperCase() + body.slice(1) };
  }
  return null;
}
const LIST_ASK = /^\s*(?:please\s+)?(?:read|what(?:'s| is| are)?|tell me|list|show|play|say|check|how many)\b/i;
function listIntent(text) {
  const t = String(text || '').trim(); if (!LIST_ASK.test(t) || t.split(/\s+/).length > 12) return null;
  const what = /\b(?:receipt|money|claim|petty|spent|reimburs)/i.test(t) ? 'receipts' : /\b(?:hour|timesheet|worked|clock)/i.test(t) ? 'hours'
    : /\b(?:shift|schedule|roster|week|working (?:on|tomorrow|today))/i.test(t) ? 'shifts' : /\b(?:message|chat)/i.test(t) ? 'messages' : /\b(?:note|to-?do|list|things to do|jobs|tasks)/i.test(t) ? 'todos' : null;
  return what ? { type: 'list', what } : null;
}
// intents=1: messages and "read my ..." (Voice only). intents=message: messages only (the Notes page on Voice and text).
const commandIn = (req, text) => { const k = String(req.body.intents ?? ''); return k === '1' || k === 'true' ? (messageIntent(req, text) || listIntent(text)) : k === 'message' ? messageIntent(req, text) : null; };

app.post('/api/capture/text', wrap(async (req, res) => {
  const text = String(req.body.text || '').trim(); if (!text) throw bad(400, 'Empty note');
  res.json({ transcript: text, ...(await interpret(req, text, langOf(req), req.body.context)) });
}));
const AUDIO_EXT = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/aac': 'aac' };
const audioExt = (mime) => AUDIO_EXT[String(mime).split(';')[0]] || 'webm';
app.post('/api/capture/voice', upload.single('audio'), wrap(async (req, res) => {
  if (!req.file) throw bad(400, 'No audio');
  const lang = langOf(req), id = crypto.randomUUID(), file = `${id}.${audioExt(req.file.mimetype)}`;
  fs.writeFileSync(path.join(VOICE, file), req.file.buffer);           // the original recording is kept so a bookkeeper can check a flagged record
  const t = await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype, filename: file }, lang, req.body.mockTranscript, { names: sttNames(req) });
  db.putVoice({ id, workspaceId: req.ws, ownerId: req.user.id, file, lang, transcript: t.text, createdAt: new Date().toISOString() });
  db.audit(req.ws, 'voice-note', id, { bytes: req.file.size, lang }, req.user.name);
  if (!t.text) return res.json({ voiceId: id, transcript: '', actions: [], questions: ['I could not hear anything. Please try again.'] });
  const cmd = commandIn(req, t.text); if (cmd) return res.json({ voiceId: id, transcript: t.text, actions: [], questions: [], command: { ...cmd, voiceId: id } });
  res.json({ voiceId: id, transcript: t.text, ...(await interpret(req, t.text, lang, req.body.context)) });
}));
// V0.12.2: write a recording down without saving anything else. preview=1: the words so far, while the person is still
// talking (not kept, quick). Otherwise the recording is kept (like any voice note) and its id comes back with the words.
app.post('/api/transcribe', upload.single('audio'), wrap(async (req, res) => {
  if (!req.file) throw bad(400, 'No audio');
  const lang = langOf(req), preview = req.body.preview === '1';
  const t = await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype }, lang, req.body.mockTranscript, { names: sttNames(req), quick: preview });
  if (preview || !t.text) return res.json({ text: t.text || '' });
  const id = crypto.randomUUID(), file = `${id}.${audioExt(req.file.mimetype)}`;
  fs.writeFileSync(path.join(VOICE, file), req.file.buffer);
  db.putVoice({ id, workspaceId: req.ws, ownerId: req.user.id, file, lang, transcript: t.text, createdAt: new Date().toISOString() });
  db.audit(req.ws, 'voice-note', id, { bytes: req.file.size, lang }, req.user.name);
  res.json({ text: t.text, voiceId: id });
}));
const REPLY_HINT = { en: 'Yes, it is correct. No, it is not correct.', fj: 'Io, sa dina. Io, e donu. Sega. Yes, it is correct. No.', hif: 'Haan, sahi hai. Nahi. Yes, it is correct. No.', rtm: 'Yes, it is correct. No.' };
app.post('/api/voice/reply', upload.single('audio'), wrap(async (req, res) => {
  if (!req.file) throw bad(400, 'No audio');                              // short yes/no answers are not stored
  const t = await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype }, langOf(req), req.body.mockTranscript, { names: sttNames(req), prompt: REPLY_HINT[langOf(req)] || REPLY_HINT.en });
  res.json({ transcript: t.text, intent: replyIntent(t.text), lang: langIntent(t.text) });
}));
// V0.13.2: the same words in the same voice are made once and kept for a while (SaDina says the same prompts again and again).
const ttsCache = new Map();
app.post('/api/tts', wrap(async (req, res) => {
  const text = String(req.body.text || '').slice(0, 600); if (!text) throw bad(400, 'No text');
  const lang = langOf(req), choice = String(req.body.voice || ''), k = `${choice}|${lang}|${text}`;
  let a = ttsCache.get(k);
  if (!a) {
    try { a = await speak(text, lang, choice); } catch (e) { console.error('voice:', e.message); a = null; }   // the Mac's voice is not running: the phone speaks
    if (a) { ttsCache.set(k, a); if (ttsCache.size > 300) ttsCache.delete(ttsCache.keys().next().value); }
  }
  if (!a) return res.status(501).json({ error: 'No speech service for this voice; use the phone voice.' });
  res.type(a.mime).send(a.buffer);
}));

// ---- receipt photo/scan
app.post('/api/receipt', upload.array('image', 8), wrap(async (req, res) => {
  const files = req.files || [];
  if (!files.length) throw bad(400, 'No image');
  const raws = await Promise.all(files.map(f => readablePhoto(f.buffer))), meta = await sharp(raws[0]).metadata();   // V0.19 (review 22)
  const { display, model, cut } = await prepareImages(raws);
  const tiny = await sharp(raws[0]).rotate().resize(8, 8, { fit: 'fill' }).grayscale().raw().toBuffer();
  const avg = tiny.reduce((a, b) => a + b, 0) / tiny.length;
  const ahash = [...tiny].map(v => (v > avg ? 1 : 0)).join('').match(/.{4}/g).map(b => parseInt(b, 2).toString(16)).join('');
  const id = crypto.randomUUID();
  display.forEach((buf, i) => fs.writeFileSync(path.join(RECEIPTS, id + (i ? `-${i + 1}` : '') + '.jpg'), buf));
  let hint = {}; try { hint = JSON.parse(req.body.hint || '{}'); } catch {}
  const S = db.getSettings(req.ws), today = todayStr();
  const extracted = await readReceipt(model.map(b => ({ mime: 'image/jpeg', base64: b.toString('base64') })), hint, S.expenseCategories, today);
  // V0.21.1: a day-first date read month first (12 March for 3 December) is turned round, and the person is asked to check it
  const swapped = extracted.error ? null : dateSwap(extracted.date, today); if (swapped) { extracted.date_as_read = extracted.date; extracted.date = swapped; }
  const sha = crypto.createHash('sha256'); for (const r of raws) sha.update(r);
  const rec = { id, workspaceId: req.ws, ownerId: req.user.id, sha256: sha.digest('hex'), ahash, hasExif: !!meta.exif, uploadedAt: new Date().toISOString(), pages: display.length, extracted };
  db.putReceipt(rec); db.audit(req.ws, 'receipt-upload', id, { sha256: rec.sha256, bytes: raws.reduce((n, r) => n + r.length, 0), photos: raws.length, parts: model.length }, req.user.name);
  if (extracted.error) return res.json({ receiptId: id, extracted, readback: 'That does not look like a receipt. Please take the photo again.' });
  // V0.17.3: the currency, from the shop's location. sure:false means the app asks "Fiji dollars or New Zealand dollars?"
  const cur = currencyFor(extracted);
  const draft = { ...draftFromReceipt(extracted, S, today, cur.currency), receiptId: id }, missing = missingFor(draft);
  const notes = [];
  if (swapped) notes.push(`The date was read as ${extracted.date_as_read}. It is now ${swapped} (receipts here put the day first). Check it.`);
  if (cut) notes.push('This receipt is very long, so only the first part was read. Check the total.');
  if (extracted.parts_missing) notes.push('Part of the receipt looks cut off. If it is long, add another photo of the rest.');
  if (extracted.legibility === 'poor') notes.push('The photo is hard to read. Retake it flat, in good light.');
  res.json({ receiptId: id, extracted, draft, missing, prompt: promptFor(missing), notes, pages: display.length, hasTotal: draft.amount != null,
    currency: { code: cur.currency, sure: cur.sure, why: cur.why, name: currencyName(cur.currency) },
    readback: readbackReceipt(extracted, today, cur.sure ? cur.currency : null), draftReadback: readbackEn(draft, today) });
}));
// A voice or typed note that adds to a draft (usually one started from a receipt): sets category, how it was paid, what it was for.
app.post('/api/capture/fill', upload.single('audio'), wrap(async (req, res) => {
  let draft = req.body.draft; if (typeof draft === 'string') { try { draft = JSON.parse(draft); } catch { draft = null; } }
  if (!draft || !MONEY.has(draft.kind)) throw bad(400, 'Nothing to add to');
  const lang = langOf(req); let text = String(req.body.text || '').trim(), voiceId = null;
  // V0.13: a note spoken into the Receipts box and checked there comes with the id of its kept recording
  if (!req.file && req.body.voiceId && db.get('SELECT 1 FROM voice_notes WHERE id=? AND owner_id=?', String(req.body.voiceId), req.user.id)) voiceId = String(req.body.voiceId);
  if (req.file) {
    voiceId = crypto.randomUUID(); const file = `${voiceId}.${audioExt(req.file.mimetype)}`;
    fs.writeFileSync(path.join(VOICE, file), req.file.buffer);
    text = (await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype, filename: file }, lang, req.body.mockTranscript, { names: sttNames(req) })).text;
    db.putVoice({ id: voiceId, workspaceId: req.ws, ownerId: req.user.id, file, lang, transcript: text, createdAt: new Date().toISOString() });
    db.audit(req.ws, 'voice-note', voiceId, { bytes: req.file.size, lang, via: 'fill' }, req.user.name);
  }
  if (!text) return res.json({ draft, transcript: '', missing: missingFor(draft), prompt: 'I could not hear anything. Please try again.', changed: [] });
  const known = ['kind', 'date', 'party', 'description', 'category', 'paid_with', 'amount', 'receipt_no'].map(k => `${k}: ${draft[k] ?? 'unknown'}`).join(', ');
  const out = await interpret(req, `${text}\n(This adds to an existing record: ${known}. Return ONE money action with the fields this note gives; null for anything it does not mention.)`, lang);
  const said = out.actions.find(a => MONEY.has(a.kind)) || {};
  const merged = mergeSpoken(draft, said), changed = Object.keys(merged).filter(k => merged[k] !== draft[k]);
  if (voiceId && !merged.voiceId) merged.voiceId = voiceId;
  const missing = missingFor(merged);
  res.json({ draft: merged, transcript: text, changed, missing, prompt: promptFor(missing), readback: readbackEn(merged, todayStr()) });
}));
const fileFor = (dir, id, ext) => path.join(dir, path.basename(id) + ext);
app.get('/api/receipts/:id/image', (req, res) => {
  const r = db.getReceipt(req.ws, req.params.id);
  if (!r || !inScope(req, r.ownerId)) return res.status(404).end();
  const n = Math.max(1, Math.min(Number(req.query.n) || 1, r.pages || 1));
  res.sendFile(fileFor(RECEIPTS, r.id, n > 1 ? `-${n}.jpg` : '.jpg'));
});
app.get('/api/receipts/:id', (req, res) => {   // V2: full details read from a receipt, for the "Receipt details" panel
  const r = db.getReceipt(req.ws, req.params.id);
  if (!r || !inScope(req, r.ownerId)) return res.status(404).json({ error: 'Not found' });
  res.json({ id: r.id, pages: r.pages || 1, extracted: r.extracted, uploadedAt: r.uploadedAt });
});
app.get('/api/voice/:id/audio', (req, res) => {
  const v = db.getVoice(req.ws, req.params.id);
  const inChat = v && db.get('SELECT 1 FROM chat_messages WHERE workspace_id=? AND voice_id=? AND ((to_id IS NULL AND group_id IS NULL AND org=?) OR to_id=? OR from_id=? OR group_id IN (SELECT group_id FROM chat_members WHERE user_id=?))', req.ws, v.id, req.user.org || '', req.user.id, req.user.id, req.user.id);   // team mates can play a voice message sent to them
  if (!v || !(inScope(req, v.owner_id) || inChat)) return res.status(404).end();
  res.sendFile(path.join(VOICE, path.basename(v.file)));
});
app.post('/api/preview-verify', (req, res) => {
  const { receiptId, ...rest } = req.body;
  const entry = { id: 'preview', ownerId: req.user.id, ...clean(rest.kind, rest, todayStr()), receiptId: receiptId || null };
  reverify(req.ws, entry); res.json(entry.verification || null);
});

// ================= entries =================
app.get('/api/entries', (req, res) => {
  const ownerId = can.seeAll(req.user) ? (req.query.owner || undefined) : req.user.id, ids = scopeIds(req);
  res.json(db.listEntries(req.ws, { ownerId, kind: req.query.kind || undefined }).filter(e => e.ownerId === req.user.id || ids.has(e.ownerId)).map(decorateFor(req)));
});
// Saving a record. Used by the person's own form (POST /entries) and by the agent's confirm step. Nothing else saves records.
function createEntry(ws, user, body) {
  const { kind, receiptId, voiceId, clientId, ...rest } = body;
  if (!KINDS.includes(kind)) throw bad(400, 'Bad kind');
  const cid = String(clientId || crypto.randomUUID());
  const existing = db.getEntryByClientId(ws, cid);
  if (existing) return { ...decorate(existing), duplicate: true };   // a retried upload: return the first copy, never make a second
  if (receiptId && db.getReceipt(ws, receiptId)?.ownerId !== user.id) throw bad(400, 'Unknown receipt');   // V0.18 (review 7): your own receipt only
  if (MONEY.has(kind) || kind === 'petty_cash_in') notLocked(ws, user.id, clean(kind, rest, todayStr()).date);   // V0.18 (review 6)
  const entry = { id: crypto.randomUUID(), workspaceId: ws, ownerId: user.id, clientId: cid, ...clean(kind, rest, todayStr()), receiptId: receiptId || null, voiceId: voiceId || null,
    state: 'submitted', approval: null, createdAt: new Date().toISOString(), language: englishOnly(user.org) ? 'en' : LANGS[rest.language] ? rest.language : user.lang };
  reverify(ws, entry); refreshFlags(ws, entry);
  db.insertEntry(entry);
  db.audit(ws, 'entry-create', entry.id, { kind, amount: entry.amount ?? null, flags: entry.flags.map(f => f.id), via: body.via || 'form' }, user.name);
  if (entry.needsReview) for (const r of reviewers(ws, user.org)) if (r.id !== user.id) db.notify(r.id, `${user.name} has a record to check`, 'review');
  return decorate(entry);
}
app.post('/api/entries', wrap(async (req, res) => { res.json(createEntry(req.ws, req.user, { ...req.body, via: 'form' })); }));
app.patch('/api/entries/:id', wrap(async (req, res) => {
  const e = db.getEntry(req.ws, req.params.id);
  if (!e || e.ownerId !== req.user.id) throw bad(404, 'Not found');
  if (e.state !== 'submitted') throw bad(409, 'Already approved. Ask an approver to unapprove it first.');
  const { clientId, ownerId, id, state, approval, ...fields } = req.body;
  const wasDate = e.date;
  Object.assign(e, clean(e.kind, { ...e, ...fields }, todayStr()));
  if (e.kind !== 'event') notLocked(req.ws, e.ownerId, wasDate, e.date);   // V0.18 (review 6)
  if ('receiptId' in req.body) { if (req.body.receiptId && db.getReceipt(req.ws, req.body.receiptId)?.ownerId !== req.user.id) throw bad(400, 'Unknown receipt'); e.receiptId = req.body.receiptId || null; }   // V0.18 (review 7)
  e.reviewed = null; reverify(req.ws, e); refreshFlags(req.ws, e);
  if (e.query?.open) { e.query = { ...e.query, open: false, answer: { text: 'Resubmitted (changed: ' + Object.keys(fields).join(', ') + ')', at: new Date().toISOString() } }; if (e.query.byId) db.notify(e.query.byId, `${req.user.name} resubmitted ${e.party || 'a receipt'} ${sayMoney(e.amount, curOf(e))}.`, 'review'); }
  db.saveEntry(e);
  db.audit(req.ws, 'entry-update', e.id, Object.keys(fields), req.user.name); res.json(decorate(e));
}));
// V0.13 (review note 14): the admin and C-suite can also delete someone else's record that is not approved yet (for example a
// wrong receipt waiting in "To check"). It is kept in the audit log and the owner is told.
const canDelete = (req, e) => e.ownerId === req.user.id || canManageDelete(req.user, e.ownerId);   // V0.21.2: and managers / C-suite in their organisation
// V0.20.6 (review 0.20.5): the admin deletes any record, approved or paid, and in a month that is shut, to clean up (old tests).
// Everyone else: only their own, and only while it is waiting. The receipt photo goes with it, unless another record uses it.
function purgeEntry(ws, e, by) {
  if (dropEntry(ws, e, by)) return true;   // V0.22.1: archived, photo and all
  if (e.receiptId && !db.listEntries(ws).some(x => x.receiptId === e.receiptId)) {
    for (const f of fs.readdirSync(RECEIPTS)) if (f === e.receiptId + '.jpg' || f.startsWith(e.receiptId + '-')) fs.rmSync(path.join(RECEIPTS, f), { force: true });
    db.run('DELETE FROM receipts WHERE workspace_id=? AND id=?', ws, e.receiptId);
  }
}
app.delete('/api/entries/:id', wrap(async (req, res) => {
  const e = db.getEntry(req.ws, req.params.id);
  if (!e || !visible(req, e) || !canDelete(req, e)) throw bad(404, 'Not found');
  const admin = isAdmin(req.user), boss = canManageDelete(req.user, e.ownerId);
  if (e.state !== 'submitted' && !boss) throw bad(409, 'Approved records can only be deleted by a manager, C-suite or the admin');
  if (e.kind !== 'event' && !admin) notLocked(req.ws, e.ownerId, e.date);   // V0.18 (review 6)
  db.audit(req.ws, 'entry-delete', e.id, { owner: userName(e.ownerId), kind: e.kind, amount: e.amount ?? null, party: e.party || '', state: e.state, date: e.date }, req.user.name); purgeEntry(req.ws, e, req.user.name);
  if (e.ownerId !== req.user.id) db.notify(e.ownerId, `${req.user.name} deleted your ${e.party ? e.party + ' ' : ''}record from ${e.date}.`, 'review');
  res.json({ ok: true });
}));

// V0.20.6: a clean slate for one person: the admin deletes all their receipts, reimbursements and petty cash, whatever their state.
// The admin types the person's first name to confirm. Each record is in the audit log, and the total too.
app.post('/api/people/:id/clear-receipts', wrap(async (req, res) => {
  const u = db.get('SELECT * FROM users WHERE workspace_id=? AND id=?', req.ws, String(req.params.id)); if (!u) throw bad(404, 'No such person');
  // V0.21.2: the admin, or a manager / C-suite for anyone in their organisation (themselves too: "Clear all my receipts")
  if (!canManageDelete(req.user, u.id)) throw bad(403, 'Only a manager, C-suite or the admin can clear receipts.');
  if (isMat(u.org) && db.getSettings(req.ws).matanatakiStartedAt) throw bad(403, 'Matanataki\'s receipts can no longer be cleared all at once.');   // V0.22.1: after the one start from zero
  const first = String(u.name).split(' ')[0].toLowerCase();
  if (String(req.body.confirm || '').trim().toLowerCase() !== first) throw bad(400, `Type ${String(u.name).split(' ')[0]} to confirm.`);
  const all = db.listEntries(req.ws).filter(e => e.ownerId === u.id && (MONEY.has(e.kind) || e.kind === 'petty_cash_in'));
  const list = isAdmin(req.user) ? all : all.filter(e => !monthLocked(req.ws, u.id, e.date)), skipped = all.length - list.length;   // V0.21.2: a closed month stays, except for the admin
  for (const e of list) { db.audit(req.ws, 'entry-delete', e.id, { owner: u.name, kind: e.kind, amount: e.amount ?? null, party: e.party || '', state: e.state, date: e.date, clear: true }, req.user.name); purgeEntry(req.ws, e, req.user.name); }
  db.audit(req.ws, 'receipts-clear', u.id, { name: u.name, records: list.length }, req.user.name);
  if (list.length && u.id !== req.user.id) db.notify(u.id, `${req.user.name} cleared your old receipts (${list.length}).`, 'review');
  res.json({ ok: true, deleted: list.length, skipped });
}));
// ================= V0.21.2: Report a problem =================
// Anyone can report a problem from Settings: what went wrong in their words, a screenshot from their phone if they have one, and the
// details SaDina adds by itself (which screen, the version, the phone and browser, the last error the app hit). It goes to the admin as
// a chat message from that person and into Settings > Problems with the screenshot. When the admin marks it fixed, the person gets a
// chat message back. Every step is in the audit log.
const PROBLEM_STATUS = { open: 'Open', fixed: 'Fixed' };
const problemOut = (r, admin) => ({ id: r.id, by: r.by_name, userId: r.user_id, org: r.org || '', at: r.at, text: r.text, status: r.status, statusLabel: PROBLEM_STATUS[r.status] || r.status,
  photo: !!r.photo, fixedAt: r.fixed_at, fixedBy: r.fixed_by, reply: r.reply || '', ...(admin ? { details: JSON.parse(r.details || '{}') } : {}) });
const problemLimiter = new Map();
app.post('/api/problems', upload.single('image'), wrap(async (req, res) => {
  const text = String(req.body.text || '').trim().slice(0, 2000); if (!text) throw bad(400, 'Say or type what went wrong.');
  const now = Date.now(), recent = (problemLimiter.get(req.user.id) || []).filter(t => now - t < 86400000); if (recent.length >= 20) throw bad(429, 'That is a lot of reports today. Please send the rest tomorrow, or message the admin in Chat.');
  const s = (v, n) => String(v ?? '').slice(0, n);
  const details = { screen: s(req.body.screen, 60), version: VERSION, appVersion: s(req.body.appVersion, 20), phone: s(req.body.ua, 300), lastError: s(req.body.lastError, 600), size: s(req.body.size, 30), role: req.user.role, profile: req.user.profile || '' };
  const id = crypto.randomUUID(); let photo = 0;
  if (req.file) { try { const src = await readablePhoto(req.file.buffer); const buf = await sharp(src).rotate().resize(1400, 2600, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer(); fs.writeFileSync(path.join(PROBLEMS, id + '.jpg'), buf); photo = 1; } catch { throw bad(400, 'That does not look like a photo or screenshot.'); } }
  db.run('INSERT INTO problems(id,workspace_id,user_id,by_name,org,at,text,details,photo) VALUES(?,?,?,?,?,?,?,?,?)', id, req.ws, req.user.id, req.user.name, req.user.org || '', new Date().toISOString(), text, JSON.stringify(details), photo);
  recent.push(now); problemLimiter.set(req.user.id, recent);
  db.audit(req.ws, 'problem-report', id, { text: text.slice(0, 200), screen: details.screen, photo: !!photo }, req.user.name);
  for (const a of db.all("SELECT id FROM users WHERE workspace_id=? AND role='admin' AND active=1", req.ws)) if (a.id !== req.user.id)
    postChat(req, a.id, { text: `🐞 Problem report: ${text}\n(${details.screen || 'app'} screen · SaDina ${VERSION}${photo ? ' · screenshot attached' : ''}. Settings > Problems has the details.)` });
  res.json({ ok: true, id });
}));
app.get('/api/problems', wrap(async (req, res) => {
  const admin = isAdmin(req.user);
  const rows = admin ? db.all('SELECT * FROM problems WHERE workspace_id=? ORDER BY (status=\'open\') DESC, at DESC LIMIT 200', req.ws) : db.all('SELECT * FROM problems WHERE workspace_id=? AND user_id=? ORDER BY at DESC LIMIT 50', req.ws, req.user.id);
  res.json({ admin, open: rows.filter(r => r.status === 'open').length, problems: rows.map(r => problemOut(r, admin)) });
}));
app.get('/api/problems/:id/image', (req, res) => {
  const r = db.get('SELECT * FROM problems WHERE workspace_id=? AND id=?', req.ws, req.params.id);
  if (!r || !r.photo || (!isAdmin(req.user) && r.user_id !== req.user.id)) return res.status(404).end();
  res.set('Cache-Control', 'private, max-age=3600'); res.type('jpg'); res.sendFile(path.join(PROBLEMS, r.id + '.jpg'));
});
app.post('/api/problems/:id/status', wrap(async (req, res) => {
  if (!isAdmin(req.user)) throw bad(403, 'Only the admin marks problems fixed.');
  const r = db.get('SELECT * FROM problems WHERE workspace_id=? AND id=?', req.ws, req.params.id); if (!r) throw bad(404, 'Not found');
  const status = req.body.status === 'open' ? 'open' : 'fixed', reply = String(req.body.reply || '').trim().slice(0, 1000);
  db.run('UPDATE problems SET status=?, fixed_at=?, fixed_by=?, reply=? WHERE id=?', status, status === 'fixed' ? new Date().toISOString() : null, status === 'fixed' ? req.user.name : null, reply || r.reply || null, r.id);
  db.audit(req.ws, 'problem-' + status, r.id, { reply }, req.user.name);
  if (status === 'fixed' && r.user_id !== req.user.id) postChat(req, r.user_id, { text: `✅ Fixed: the problem you reported ("${r.text.slice(0, 120)}${r.text.length > 120 ? '…' : ''}").${reply ? ' ' + reply : ''}` });
  res.json(problemOut(db.get('SELECT * FROM problems WHERE id=?', r.id), true));
}));
app.delete('/api/problems/:id', wrap(async (req, res) => {
  if (!isAdmin(req.user)) throw bad(403, 'Only the admin deletes problem reports.');
  const r = db.get('SELECT * FROM problems WHERE workspace_id=? AND id=?', req.ws, req.params.id); if (!r) throw bad(404, 'Not found');
  db.run('DELETE FROM problems WHERE id=?', r.id); fs.rmSync(path.join(PROBLEMS, r.id + '.jpg'), { force: true });
  db.audit(req.ws, 'problem-delete', r.id, { by: r.by_name, text: r.text.slice(0, 200) }, req.user.name); res.json({ ok: true });
}));
// ---- review queue: only records the agent was unsure about
app.get('/api/review-queue', auth.require('review'), (req, res) => {
  const ids = scopeIds(req);
  res.json(db.listEntries(req.ws, { needsReview: true }).filter(e => ids.has(e.ownerId)).map(e => {
    const v = e.voiceId && db.getVoice(req.ws, e.voiceId);
    return { ...decorateFor(req)(e), transcript: v?.transcript || null, hasAudio: !!v };
  }));
});
app.post('/api/entries/:id/review', auth.require('review'), wrap(async (req, res) => {
  const e = db.getEntry(req.ws, req.params.id); if (!e || !inScope(req, e.ownerId)) throw bad(404, 'Not found');
  e.reviewed = { by: req.user.name, at: new Date().toISOString(), note: String(req.body.note || '') };
  db.saveEntry(e); db.audit(req.ws, 'review', e.id, { note: e.reviewed.note }, req.user.name); res.json(decorate(e));
}));
app.post('/api/entries/:id/approve', auth.require('approve'), wrap(async (req, res) => {
  const e = db.getEntry(req.ws, req.params.id);
  if (!e || !MONEY.has(e.kind) || !inScope(req, e.ownerId)) throw bad(404, 'Not found');
  if (e.ownerId === req.user.id && !['ceo', 'admin'].includes(req.user.role)) throw bad(403, 'You cannot approve your own record.');
  if (e.verification?.status === 'rejected' && !req.body.override) throw bad(409, 'Receipt failed verification. Approve with an override and a reason.', { needsOverride: true, flags: e.flags || [] });
  if (e.needsReview && !e.reviewed) {
    // V2: the approver sees why it was flagged and confirms they checked it, in one step.
    if (!req.body.checked) throw bad(409, 'This record is flagged. Check the reasons, then approve.', { flagged: true, flags: e.flags || [] });
    e.reviewed = { by: req.user.name, at: new Date().toISOString(), note: String(req.body.note || 'Checked when approving') };
    db.audit(req.ws, 'review', e.id, { note: e.reviewed.note, flags: (e.flags || []).map(f => f.id) }, req.user.name);
  }
  e.approval = { by: req.user.name, at: new Date().toISOString(), override: req.body.override ? String(req.body.override) : null, receiptSha256: db.getReceipt(req.ws, e.receiptId)?.sha256 || null, self: e.ownerId === req.user.id };
  if (e.query?.open) e.query = { ...e.query, open: false };
  e.state = 'approved'; db.saveEntry(e); db.audit(req.ws, 'approve', e.id, { override: e.approval.override, self: e.approval.self }, req.user.name);
  if (e.ownerId !== req.user.id) db.notify(e.ownerId, `Your ${e.kind === 'reimbursement' ? 'reimbursement' : 'claim'} of ${sayMoney(e.amount, curOf(e))} was approved.`, 'approved');
  res.json(decorate(e));
}));
// V0.16: send a receipt back to the person: "resubmit" (a new photo or fixed details) or "explain" (a question to answer).
// It stays "submitted"; the request shows on their receipt, they are told, and the manager's words go to them in Chat too.
app.post('/api/entries/:id/return', auth.require('approve'), wrap(async (req, res) => {
  const e = db.getEntry(req.ws, req.params.id);
  if (!e || !MONEY.has(e.kind) || !inScope(req, e.ownerId)) throw bad(404, 'Not found');
  if (e.state !== 'submitted') throw bad(409, 'It is already approved. Unapprove it first.');
  const why = req.body.why === 'explain' ? 'explain' : 'resubmit', note = String(req.body.note || '').trim().slice(0, 500);
  if (!note) throw bad(400, why === 'explain' ? 'What do you want explained?' : 'Say what needs fixing.');
  e.query = { why, note, by: req.user.name, byId: req.user.id, at: new Date().toISOString(), open: true, answer: null };
  db.saveEntry(e); db.audit(req.ws, 'return-' + why, e.id, { note }, req.user.name);
  // V0.17.3: the question names the receipt ("your New World Newmarket receipt, NZ$47.18, Wednesday 25 November: is this New Zealand dollars?")
  const what = `${e.party || 'your'} receipt, ${CUR_SHORT[e.currency] && e.currency !== 'FJD' ? CUR_SHORT[e.currency] : '$'}${(e.amount ?? 0).toFixed(2)}, ${new Date(e.date + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`;
  const q = /[.?!]$/.test(note) ? note : note + (/^(is|are|was|were|did|do|does|can|could|why|what|when|where|who|how|which)\b/i.test(note) ? '?' : '.');
  const msg = why === 'explain' ? `A question about your ${what}: ${q} Tap the arrow on it to answer.` : `Please check your ${what}: ${q} Tap the arrow on it to answer, or take a new photo.`;
  db.notify(e.ownerId, `${req.user.name}: ${msg}`, 'review');
  if (e.ownerId !== req.user.id) postChat(req, e.ownerId, { text: msg });
  res.json(decorate(e));
}));
// The owner answers ("explain"), or says what they fixed. Fixing the receipt itself (PATCH) also closes a "resubmit".
app.post('/api/entries/:id/answer', wrap(async (req, res) => {
  const e = db.getEntry(req.ws, req.params.id);
  if (!e || e.ownerId !== req.user.id || !e.query?.open) throw bad(404, 'Nothing to answer');
  const text = String(req.body.text || '').trim().slice(0, 1000); if (!text) throw bad(400, 'Type or say your answer.');
  e.query = { ...e.query, open: false, answer: { text, at: new Date().toISOString() } };
  db.saveEntry(e); db.audit(req.ws, 'answer', e.id, { text }, req.user.name);
  if (e.query.byId) db.notify(e.query.byId, `${req.user.name} answered about ${e.party || 'a receipt'} ${sayMoney(e.amount, curOf(e))}: ${text}`, 'review');
  res.json(decorate(e));
}));
// V0.17.3: "correct" (the pencil) on a receipt still waiting. Say what is wrong ("the amount is 47 dollars 18", "it was New Zealand dollars");
// SaDina works out the changes and reads the receipt back. Nothing is changed here: after yes, the phone saves it with PATCH /entries/:id.
app.post('/api/entries/:id/correct', upload.single('audio'), wrap(async (req, res) => {
  const e = db.getEntry(req.ws, req.params.id);
  if (!e || e.ownerId !== req.user.id || !MONEY.has(e.kind)) throw bad(404, 'Not found');
  if (e.state !== 'submitted') throw bad(409, 'It is accepted already, so it cannot be changed.');
  const lang = langOf(req); let text = String(req.body.text || '').trim();
  if (req.file) {
    const voiceId = crypto.randomUUID(), file = `${voiceId}.${audioExt(req.file.mimetype)}`; fs.writeFileSync(path.join(VOICE, file), req.file.buffer);
    text = (await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype, filename: file }, lang, req.body.mockTranscript, { names: sttNames(req) })).text || '';
    db.putVoice({ id: voiceId, workspaceId: req.ws, ownerId: req.user.id, file, lang, transcript: text, createdAt: new Date().toISOString() });
  }
  if (!text) return res.json({ transcript: '', changes: {} });
  const F = ['amount', 'date', 'party', 'description', 'category', 'paid_with', 'vat_amount', 'receipt_no'], known = F.map(k => `${k}: ${e[k] ?? 'unknown'}`).join(', ');
  let said = {};
  try { said = (await interpret(req, `${text}\n(This CORRECTS an existing record: kind: ${e.kind}, ${known}. Return ONE money action with only the fields this sentence changes; null for everything else.)`, lang)).actions.find(a => MONEY.has(a.kind)) || {}; } catch {}
  const changes = {};
  for (const k of F) if (said[k] !== null && said[k] !== undefined && said[k] !== '' && String(said[k]) !== String(e[k] ?? '') && !(k === 'party' && said[k] === 'Mock vendor')) changes[k] = said[k];
  const cur = currencyFromWords(text); if (cur && cur !== (e.currency || 'FJD')) changes.currency = cur;
  res.json({ transcript: text, changes, readback: readbackEn({ ...e, ...changes }, todayStr()) });
}));
app.post('/api/entries/:id/unapprove', auth.require('approve'), wrap(async (req, res) => {
  const e = db.getEntry(req.ws, req.params.id); if (!e || !inScope(req, e.ownerId)) throw bad(404, 'Not found');
  if (e.state === 'paid') throw bad(409, 'Already paid');
  notLocked(req.ws, e.ownerId, e.date);   // V0.18 (review 6)
  db.audit(req.ws, 'unapprove', e.id, { was: e.approval }, req.user.name); e.approval = null; e.state = 'submitted'; db.saveEntry(e); res.json(decorate(e));
}));
app.post('/api/entries/:id/paid', auth.require('markPaid'), wrap(async (req, res) => {
  const e = db.getEntry(req.ws, req.params.id);
  if (!e || e.kind !== 'reimbursement' || !inScope(req, e.ownerId)) throw bad(404, 'Not found');
  if (e.state !== 'approved') throw bad(409, 'Approve it before marking it paid.');
  e.state = 'paid'; e.paidOn = /^\d{4}-\d{2}-\d{2}$/.test(req.body.date || '') ? req.body.date : todayStr();
  db.saveEntry(e); db.audit(req.ws, 'paid', e.id, { paidOn: e.paidOn }, req.user.name);
  db.notify(e.ownerId, `Your reimbursement of ${sayMoney(e.amount, curOf(e))} has been paid.`, 'paid');
  res.json(decorate(e));
}));

// ---- notifications (the voice profile speaks these when the app opens)
app.get('/api/notifications', (req, res) => res.json(db.all('SELECT id,text,kind,created_at FROM notifications WHERE user_id=? AND read_at IS NULL ORDER BY created_at', req.user.id)));
app.post('/api/notifications/read', (req, res) => {
  const now = new Date().toISOString();
  if (Array.isArray(req.body.ids)) for (const id of req.body.ids) db.run('UPDATE notifications SET read_at=? WHERE id=? AND user_id=?', now, id, req.user.id);
  else db.run('UPDATE notifications SET read_at=? WHERE user_id=? AND read_at IS NULL', now, req.user.id);
  res.json({ ok: true });
});

// ---- rocks. V0.22.1: Matanataki has its own list, apart from everyone else's
const rockKey = (ws, org) => (isMat(org) ? `${ws}|matanataki` : ws);
const getRocks = (ws) => JSON.parse(db.get('SELECT data FROM rocks WHERE workspace_id=?', ws)?.data || '[]');
const putRocks = (ws, r) => db.run('INSERT INTO rocks(workspace_id,data) VALUES(?,?) ON CONFLICT(workspace_id) DO UPDATE SET data=excluded.data', ws, JSON.stringify(r));
app.get('/api/rocks', (req, res) => res.json(getRocks(rockKey(req.ws, req.user.org))));
app.put('/api/rocks', wrap(async (req, res) => {
  if (!can.review(req.user)) throw bad(403, 'Only a manager or the admin can set Rocks.');
  const r = (req.body || []).slice(0, 7).map(k => ({ title: k.title || '', owner: k.owner || req.user.name, due: k.due || '', status: k.status || 'Not started', notes: k.notes || '' }));
  putRocks(rockKey(req.ws, req.user.org), r); db.audit(req.ws, 'rocks', 'rocks', { n: r.length }, req.user.name); res.json(r);
}));
app.post('/api/rocks/update', wrap(async (req, res) => {
  const rocks = getRocks(rockKey(req.ws, req.user.org)), { rock, status, notes } = req.body;
  const i = Number.isInteger(+rock) && +rock > 0 ? +rock - 1 : rocks.findIndex(r => r.title.toLowerCase().includes(String(rock).toLowerCase()));
  if (i < 0 || !rocks[i]) throw bad(404, 'Rock not found');
  if (status) rocks[i].status = status; if (notes) rocks[i].notes = notes;
  putRocks(rockKey(req.ws, req.user.org), rocks); db.audit(req.ws, 'rock-update', String(i + 1), { status, notes }, req.user.name); res.json(rocks[i]);
}));

// ---- month-end sign-off (CEO)
app.post('/api/signoff', auth.require('signOff'), wrap(async (req, res) => {
  const month = String(req.body.month || '');
  if (!/^\d{4}-\d{2}$/.test(month)) throw bad(400, 'Month must look like 2026-11');
  const ids = scopeIds(req), money = db.listEntries(req.ws).filter(e => MONEY.has(e.kind) && e.date.startsWith(month) && ids.has(e.ownerId));
  const open = money.filter(e => e.state === 'submitted'), unreviewed = money.filter(e => e.needsReview && !e.reviewed);
  if ((open.length || unreviewed.length) && !req.body.force) throw bad(409, `${open.length} record(s) not yet approved and ${unreviewed.length} flagged record(s) not yet reviewed.`, { open: open.length, unreviewed: unreviewed.length });
  const already = monthLocked(req.ws, req.user.id, month + '-01');   // V0.18: once is enough (the admin may still sign off for everyone)
  if (already && (!isAdmin(req.user) || matAdmin(req.user) || ['', '*'].includes(already.org))) throw bad(409, 'This month is already signed off. Reopen it first to sign it off again.', { signedOff: true });
  // V0.18 (review 5): one total per currency; "total" is the Fiji dollar total (all of it, when everything is in Fiji dollars)
  const totals = byCurrency(money), summary = { month, records: money.length, total: totals.FJD || 0, totals, totalText: sayTotals(totals), notApproved: open.length, forced: !!req.body.force };
  const at = new Date().toISOString(), id = crypto.randomUUID();
  const hash = crypto.createHash('sha256').update(JSON.stringify([id, month, req.user.id, at, summary, money.map(e => [e.id, e.amount, e.state])])).digest('hex');
  db.run('INSERT INTO signoffs(id,workspace_id,month,by_user,at,summary,hash,org) VALUES(?,?,?,?,?,?,?,?)', id, req.ws, month, req.user.name, at, JSON.stringify(summary), hash, isAdmin(req.user) && !matAdmin(req.user) ? '*' : (req.user.org || ''));   // V0.22.1: Matanataki's admin closes the month for Matanataki only
  db.audit(req.ws, 'signoff', id, summary, req.user.name); res.json({ id, at, summary, hash });
}));
// V0.18 (review 6): reopen a signed-off month, with a reason. It then needs signing off again.
app.post('/api/signoff/reopen', auth.require('signOff'), wrap(async (req, res) => {
  const month = String(req.body.month || ''), reason = String(req.body.reason || '').trim().slice(0, 300);
  if (!/^\d{4}-\d{2}$/.test(month)) throw bad(400, 'Month must look like 2026-11');
  if (!reason) throw bad(400, 'Say why the month is being reopened.');
  const rows = db.all("SELECT * FROM signoffs WHERE workspace_id=? AND month=? AND reopened_at IS NULL", req.ws, month).filter(s => (isAdmin(req.user) && !(matAdmin(req.user) && !['', '*'].includes(s.org) && !isMat(s.org))) || s.org === (req.user.org || '') || (s.org === '' ));
  if (!rows.length) throw bad(404, 'That month is not signed off.');
  // V0.21.8: a sign-off from before 0.18 ('') also closes the month for every organisation, so only the admin reopens it too
  if (!isAdmin(req.user) && rows.some(s => s.org === '*' || s.org === '')) throw bad(403, 'This month is signed off for every organisation, so only the admin can reopen it.');
  const at = new Date().toISOString();
  for (const s of rows) db.run('UPDATE signoffs SET reopened_at=?, reopened_by=?, reopen_reason=? WHERE id=?', at, req.user.name, reason, s.id);
  db.audit(req.ws, 'signoff-reopen', month, { reason, signoffs: rows.map(s => s.id) }, req.user.name);
  res.json({ ok: true, month, reopened: rows.length });
}));
// V0.21.8: each organisation sees its own sign-offs. One that closes the month for everyone ('*', or '' from before 0.18) shows that the
// month is closed and by whom, but its figures (which may count other organisations) only to the admin.
app.get('/api/signoffs', auth.require('review'), (req, res) => res.json(db.all('SELECT * FROM signoffs WHERE workspace_id=? ORDER BY at DESC', req.ws)
  .filter(s => isAdmin(req.user) || ['', '*', req.user.org || ''].includes(s.org))
  .map(s => isAdmin(req.user) || s.org === (req.user.org || '') ? { ...s, summary: JSON.parse(s.summary) } : { id: s.id, month: s.month, by_user: s.by_user, at: s.at, org: s.org, reopened_at: s.reopened_at, summary: { month: s.month, forEveryone: true } })));
// V0.21.8: managers and C-suite see the audit log for their own organisation: what its people did, and what was done to them
app.get('/api/audit', (req, res) => {
  if (!orgBoss(req.user)) return res.status(403).json({ error: 'Not allowed for your role' });
  if (isAdmin(req.user)) return res.json({ intact: db.auditIntact(req.ws), records: db.all('SELECT at,action,ref,detail,who FROM audit WHERE workspace_id=? ORDER BY seq DESC LIMIT 200', req.ws) });
  const mine = db.all('SELECT id,name FROM users WHERE workspace_id=? AND org=?', req.ws, req.user.org || ''), ids = new Set(mine.map(u => u.id)), names = new Set(mine.map(u => u.name));
  const records = db.all('SELECT at,action,ref,detail,who FROM audit WHERE workspace_id=? ORDER BY seq DESC LIMIT 5000', req.ws).filter(r => names.has(r.who) || ids.has(r.ref)).slice(0, 200);
  res.json({ intact: db.auditIntact(req.ws), org: req.user.org, records });
});

// ================= export: one workbook per person =================
app.get('/api/export', wrap(async (req, res) => {
  const ownerId = can.seeAll(req.user) && req.query.user ? req.query.user : req.user.id;
  const owner = db.get('SELECT * FROM users WHERE id=? AND workspace_id=?', ownerId, req.ws);
  if (!owner || !inScope(req, owner.id)) throw bad(404, 'No such user');
  const S = db.getSettings(req.ws), entries = db.listEntries(req.ws, { ownerId }), receipts = {};
  for (const e of entries) if (e.receiptId) receipts[e.receiptId] = db.getReceipt(req.ws, e.receiptId);
  if (isMat(owner.org)) for (const r of Object.values(receipts)) if (r?.extracted) { r.extracted.vat_charged = null; r.extracted.vat_amount = null; }   // V0.22.1: no VAT
  const tmp = path.join(DATA, `export-${Date.now()}`); fs.mkdirSync(tmp, { recursive: true });
  const payload = path.join(tmp, 'payload.json'), out = path.join(tmp, 'out.xlsx');
  const org0 = db.get('SELECT name FROM workspaces WHERE id=?', req.ws).name, org = isMat(org0) && !isMat(owner.org) ? owner.org : org0;   // V0.22.1: never Matanataki's name on someone else's file
  fs.writeFileSync(payload, JSON.stringify({ settings: { ...S, employee: owner.name, title: owner.title, organisation: org }, entries, rocks: getRocks(rockKey(req.ws, owner.org)), receipts }));
  const args = ['-I', path.join(__dirname, 'export', 'export_xlsx.py'), path.join(__dirname, 'template', 'MPL_template.xlsx'), payload, out];
  let lastErr = null;
  for (const py of [process.env.PYTHON, 'python3', 'python', 'py'].filter(Boolean)) {   // Windows calls it "python" or "py"
    try { await new Promise((ok, no) => execFile(py, args, (err, _so, se) => (err ? no(Object.assign(new Error(se || err.message), { code: err.code })) : ok()))); lastErr = null; break; }
    catch (e) { lastErr = e; if (e.code !== 'ENOENT') break; }
  }
  if (lastErr) throw bad(500, lastErr.code === 'ENOENT' ? 'Python was not found. Install Python 3 and run: pip install openpyxl' : lastErr.message);
  db.audit(req.ws, 'export', ownerId, {}, req.user.name);
  res.download(out, `MPL_Schedule_Timesheet_Reimbursement_${owner.name.replace(/\s+/g, '_')}.xlsx`, () => fs.rmSync(tmp, { recursive: true, force: true }));
}));

// ================= agent (off by default: every person starts at autonomy 0) =================
// Levels: 0 off | 1 asks questions and looks things up | 2 also remembers habits | 3 also sends reminders.
// The agent can only PROPOSE a record. It is saved by /agent/confirm after the person says yes.
const agentTools = makeTools({ db, clean, reverify, refreshFlags, todayStr, readbackEn });
function agentModel() {
  if (process.env.MOCK === '1') return mockModel();
  const c = roleConfig('parse');
  if (!c.apiKey) throw bad(503, 'The assistant is not configured (no model key).');
  return c.provider === 'claude' ? claudeModel(c) : openaiModel(c);
}
function loadSession(req) {
  if (req.body.sessionId) {
    const r = db.get('SELECT * FROM agent_sessions WHERE id=? AND user_id=?', String(req.body.sessionId), req.user.id);
    if (!r) throw bad(404, 'No such conversation');
    return { id: r.id, messages: JSON.parse(r.messages), state: JSON.parse(r.state), fresh: false };
  }
  return { id: crypto.randomUUID(), messages: [], state: {}, fresh: true };
}
const saveSession = (ws, user, s) => db.run('INSERT INTO agent_sessions(id,workspace_id,user_id,messages,state,created_at,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET messages=excluded.messages,state=excluded.state,updated_at=excluded.updated_at',
  s.id, ws, user.id, JSON.stringify(s.messages), JSON.stringify(s.state), new Date().toISOString(), new Date().toISOString());
const pending = (s) => (s.state.proposals || []).filter(p => p.status === 'pending');

async function agentTurn(req, text, extra = {}) {
  const level = Number(req.user.autonomy || 0);
  if (level < 1) throw bad(403, 'The assistant is switched off for you. Ask an administrator to turn it on.');
  const day = todayStr(), used = db.get('SELECT turns FROM agent_usage WHERE user_id=? AND day=?', req.user.id, day)?.turns || 0;
  if (used >= LIMITS.dailyTurns) throw bad(429, 'Daily limit for the assistant reached. You can still use the normal forms.');
  const model = agentModel();
  const s = loadSession(req);
  for (const p of s.state.proposals || []) if (p.status === 'pending') p.status = 'superseded';   // a new message replaces anything not yet confirmed
  s.state.question = null; if (extra.receiptId) s.state.receiptId = extra.receiptId; if (extra.voiceId) s.state.voiceId = extra.voiceId;
  s.messages.push({ role: 'user', text });
  const lang = langOf(req), today = todayStr(), S = db.getSettings(req.ws);
  const ctx = { user: req.user, sessionId: s.id, state: s.state };
  const out = await runAgent({ model, tools: agentTools, level, ctx, messages: s.messages, audit: (a, d) => db.audit(req.ws, a, s.id, d, req.user.name),
    system: SYSTEM({ name: req.user.name.split(' ')[0], org: isMat(req.user.org) === isMat(S.organisation || process.env.ORGANISATION) ? S.organisation || process.env.ORGANISATION || 'the company' : req.user.org || 'the company', langName: LANGS[lang], today, weekday: new Date(today + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long' }) }) });
  db.run('INSERT INTO agent_usage(user_id,day,turns,steps) VALUES(?,?,1,?) ON CONFLICT(user_id,day) DO UPDATE SET turns=turns+1, steps=steps+excluded.steps', req.user.id, day, out.steps);
  db.audit(req.ws, 'agent-turn', s.id, { steps: out.steps, calls: out.calls, log: out.log }, req.user.name);
  const props = pending(s), q = s.state.question;
  // What is spoken: a question wins; for English a proposal is always read back from the template (never from the model's own words).
  let say = out.text;
  if (q) say = q.text;
  else if (props.length && lang === 'en') say = props.map(p => p.readbackEn).join(' ').replace(/(\s*Is that right\?)+$/, '') + ' Is that right?';
  else if (!say) say = props.length ? 'Is that right?' : 'Sorry, I did not get that. Please try again.';
  saveSession(req.ws, req.user, s);
  return { sessionId: s.id, say, question: q || null, proposals: props.map(p => ({ id: p.id, record: p.record, readbackEn: p.readbackEn, flags: p.flags.map(f => f.msg || f) })), steps: out.steps, transcript: text };
}
app.post('/api/agent/turn', wrap(async (req, res) => {
  const text = String(req.body.text || '').trim(); if (!text) throw bad(400, 'Empty message');
  res.json(await agentTurn(req, text.slice(0, 1000), { receiptId: req.body.receiptId }));
}));
app.post('/api/agent/voice-turn', upload.single('audio'), wrap(async (req, res) => {
  if (!req.file) throw bad(400, 'No audio');
  if (Number(req.user.autonomy || 0) < 1) throw bad(403, 'The assistant is switched off for you. Ask an administrator to turn it on.');
  const lang = langOf(req), id = crypto.randomUUID(), file = `${id}.${audioExt(req.file.mimetype)}`;
  fs.writeFileSync(path.join(VOICE, file), req.file.buffer);
  const t = await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype, filename: file }, lang, req.body.mockTranscript, { names: sttNames(req) });
  db.putVoice({ id, workspaceId: req.ws, ownerId: req.user.id, file, lang, transcript: t.text, createdAt: new Date().toISOString() });
  db.audit(req.ws, 'voice-note', id, { bytes: req.file.size, lang, via: 'agent' }, req.user.name);
  if (!t.text) return res.json({ sessionId: req.body.sessionId || null, say: 'I could not hear anything. Please try again.', question: null, proposals: [], transcript: '' });
  res.json(await agentTurn(req, (t.text + (req.body.context ? ` (${String(req.body.context).slice(0, 400)})` : '')).slice(0, 1200), { voiceId: id, receiptId: req.body.receiptId }));
}));
// The only way an agent proposal becomes a record: the person's own yes, with their own sign-in.
app.post('/api/agent/confirm', wrap(async (req, res) => {
  const r = db.get('SELECT * FROM agent_sessions WHERE id=? AND user_id=?', String(req.body.sessionId || ''), req.user.id);
  if (!r) throw bad(404, 'No such conversation');
  const s = { id: r.id, messages: JSON.parse(r.messages), state: JSON.parse(r.state) };
  const p = (s.state.proposals || []).find(x => x.id === req.body.proposalId);
  if (!p) throw bad(404, 'No such proposal');
  if (p.status === 'saved') return res.json({ saved: true, entry: decorate(db.getEntryByClientId(req.ws, p.id)), duplicate: true });
  if (p.status !== 'pending') throw bad(409, 'That proposal is no longer open.');
  if (req.body.answer !== 'yes') { p.status = 'dismissed'; saveSession(req.ws, req.user, s); db.audit(req.ws, 'agent-proposal-dismissed', p.id, {}, req.user.name); return res.json({ saved: false }); }
  const entry = createEntry(req.ws, req.user, { ...p.record, kind: p.record.kind, receiptId: p.receiptId, voiceId: p.voiceId, clientId: p.id, via: 'agent' });
  p.status = 'saved'; saveSession(req.ws, req.user, s);
  res.json({ saved: true, entry });
}));
app.get('/api/agent/memory', (req, res) => res.json(db.all('SELECT id,key,value,created_at FROM memories WHERE user_id=? ORDER BY key', req.user.id)));
app.delete('/api/agent/memory/:id', (req, res) => { db.run('DELETE FROM memories WHERE id=? AND user_id=?', req.params.id, req.user.id); db.audit(req.ws, 'memory-forget', req.params.id, {}, req.user.name); res.json({ ok: true }); });
app.delete('/api/agent/memory', (req, res) => { db.run('DELETE FROM memories WHERE user_id=?', req.user.id); db.audit(req.ws, 'memory-forget-all', req.user.id, {}, req.user.name); res.json({ ok: true }); });
app.post('/api/agent/nudges/run', auth.require('manageUsers'), (req, res) => res.json({ made: runNudges(db, req.body.now ? new Date(req.body.now) : new Date()) }));
if (!process.env.NO_NUDGES) setInterval(() => { try { runNudges(db); } catch (e) { console.error('nudges:', e.message); } }, 15 * 60 * 1000).unref();

const PORT = process.env.PORT || 3000;
// ================= V1.0: clock in and out =================
const nowLocal = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const dayEvents = (ws, userId, day) => db.all('SELECT id, kind, local, at, by_user AS byUser, note FROM clock_events WHERE workspace_id=? AND user_id=? AND day=? ORDER BY at', ws, userId, day);
const shiftsFor = (ws, userId, day) => db.listEntries(ws, { ownerId: userId, kind: 'event' }).filter(e => e.date === day && e.category === 'Shift').map(e => ({ start: e.start, end: e.end, title: e.title, id: e.id, plan: e.plan || '' }));
// V0.22.4 (Matanataki): what a person is down to work on that day, from their shifts (each thing once, in shift order)
const planOf = (shifts) => [...new Set([...shifts].sort((a, b) => (a.start || '').localeCompare(b.start || '')).map(s => s.plan).filter(Boolean))].join('; ');
const cleanPlan = (x) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
function setPlan(ws, e, owner, text) {   // saved on the shift itself, and only for Matanataki
  if (!isMat(owner.org)) return e;
  const p = cleanPlan(text); if (!p && !e.plan) return e;
  const s = db.getEntry(ws, e.id); s.plan = p; db.saveEntry(s); e.plan = p; return e;
}
// V0.20.1: the place goes in front of the words ("Kitchen: made the bread") everywhere the note is shown or exported
const workNotes = (ws, userId, day) => db.all('SELECT id, text, at, place, work_type FROM clock_notes WHERE workspace_id=? AND user_id=? AND day=? ORDER BY at', ws, userId, day).map(n => ({ id: n.id, text: (n.work_type ? n.work_type + ' · ' : '') + withPlace(n.text, n.place), note: withPlace(n.text, n.place), at: n.at, place: n.place || null, type: n.work_type || '' }));
const clockSummary = (ws, userId, day) => { const shifts = shiftsFor(ws, userId, day), sm = summarise(dayEvents(ws, userId, day), shifts, day === todayStr() ? nowLocal() : null, db.getSettings(ws)), plan = planOf(shifts);
  if (plan && sm.shift) sm.shift.plan = plan; return { ...sm, notes: workNotes(ws, userId, day) }; };
// V0.22.4: what I was down to work on, asked when finishing for the day or after putting hours in
app.get('/api/clock/plan', (req, res) => { const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.day || '') ? req.query.day : todayStr(); res.json({ day, plan: isMat(req.user.org) ? planOf(shiftsFor(req.ws, req.user.id, day)) : '' }); });
app.get('/api/clock', (req, res) => {
  const day = todayStr(), sm = clockSummary(req.ws, req.user.id, day);
  res.json({ day, now: nowLocal(), ...sm, next: allowedNext(sm.events) });
});
app.post('/api/clock', wrap(async (req, res) => {
  const kind = String(req.body.kind || ''); if (!CLOCK_KINDS.includes(kind)) throw bad(400, 'Unknown clock action');
  const day = todayStr(), events = dayEvents(req.ws, req.user.id, day);
  if (!allowedNext(events).includes(kind)) throw bad(409, { in: 'You are already clocked in.', break_start: 'Clock in first.', break_end: 'You are not on a break.', out: 'You are not clocked in.' }[kind] || 'Not allowed now.');
  const local = nowLocal();
  db.run('INSERT INTO clock_events(id,workspace_id,user_id,day,kind,at,local,by_user) VALUES(?,?,?,?,?,?,?,?)', crypto.randomUUID(), req.ws, req.user.id, day, kind, new Date().toISOString(), local, req.user.name);
  db.audit(req.ws, 'clock-' + kind, req.user.id, { day, local }, req.user.name);
  const sm = clockSummary(req.ws, req.user.id, day);
  res.json({ day, now: local, ...sm, next: allowedNext(sm.events), said: `${CLOCK_LABEL[kind]} at ${local}.`, askWork: kind === 'out' || kind === 'break_start' });
}));
// Manager view: everyone's status today (or another day), hours against the schedule, and anything to look at.
app.get('/api/clock/team', auth.require('review'), (req, res) => {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.day || '') ? req.query.day : todayStr();
  const ids = scopeIds(req);
  const people = db.all('SELECT id,name,title,org,profile FROM users WHERE workspace_id=? AND active=1 ORDER BY name', req.ws).filter(u => ids.has(u.id)).map(u => {
    const sm = clockSummary(req.ws, u.id, day); return { id: u.id, name: u.name, title: u.title, org: u.org, ...sm, worked: fmtHours(sm.workedMinutes), openTodos: db.get("SELECT COUNT(*) n FROM todos WHERE user_id=? AND status='open'", u.id).n };
  }).filter(p => p.events.length || p.shift);
  res.json({ day, now: day === todayStr() ? nowLocal() : null, people });
});
// A manager puts a shift on someone's schedule (a "Shift" event owned by that person).
app.post('/api/shifts', wrap(async (req, res) => {
  const u = db.get('SELECT * FROM users WHERE workspace_id=? AND id=?', req.ws, req.body.userId || req.user.id); if (!u) throw bad(404, 'No such person');
  if (u.id !== req.user.id && !(can.review(req.user) && inScope(req, u.id))) throw bad(403, 'Only a manager can set someone else\'s shifts.');   // V1.1: anyone can set their own schedule
  if (!/^\d{4}-\d{2}-\d{2}$/.test(req.body.date || '') || !/^\d{2}:\d{2}$/.test(req.body.start || '') || !/^\d{2}:\d{2}$/.test(req.body.end || '')) throw bad(400, 'Give a date, a start and an end time.');
  if (req.body.end <= req.body.start) throw bad(400, 'The shift must end after it starts.');
  const e = createEntry(req.ws, u, { kind: 'event', clientId: crypto.randomUUID(), date: req.body.date, start: req.body.start, end: req.body.end, break_start: req.body.break_start, break_min: req.body.break_min, title: req.body.title || 'Shift', category: 'Shift', via: 'shift' });
  setPlan(req.ws, e, u, req.body.plan);
  if (u.id !== req.user.id) { const s2 = db.getEntry(req.ws, e.id); s2.confirmed = { by: req.user.name, at: new Date().toISOString() }; db.saveEntry(s2); e.confirmed = s2.confirmed; }   // V0.18: a manager's shift is confirmed, as a manager's change is
  db.audit(req.ws, 'shift-add', e.id, { for: u.name, date: req.body.date, start: req.body.start, end: req.body.end }, req.user.name);
  res.json(e);
}));
// V0.13.2: many shifts at once (the list from "every weekday in December, 9 to 2", checked by the person). A day that already has
// the same shift is skipped, so saving twice does not double up.
app.post('/api/shifts/bulk', wrap(async (req, res) => {
  const u = db.get('SELECT * FROM users WHERE workspace_id=? AND id=?', req.ws, req.body.userId || req.user.id); if (!u) throw bad(404, 'No such person');
  if (u.id !== req.user.id && !(can.review(req.user) && inScope(req, u.id))) throw bad(403, 'Only a manager can set someone else\'s shifts.');
  const { start, end } = req.body, days = [...new Set(Array.isArray(req.body.days) ? req.body.days : [])].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  if (!days.length || days.length > 62) throw bad(400, 'Pick between 1 and 62 days.');
  if (!/^\d{2}:\d{2}$/.test(start || '') || !/^\d{2}:\d{2}$/.test(end || '') || end <= start) throw bad(400, 'Give a start and an end time; the shift must end after it starts.');
  const have = new Set(db.listEntries(req.ws, { ownerId: u.id, kind: 'event' }).filter(e => e.category === 'Shift').map(e => `${e.date} ${e.start} ${e.end}`));
  let added = 0, skipped = 0;
  for (const d of days) {
    if (have.has(`${d} ${start} ${end}`)) { skipped++; continue; }
    setPlan(req.ws, createEntry(req.ws, u, { kind: 'event', clientId: crypto.randomUUID(), date: d, start, end, title: 'Shift', category: 'Shift', via: 'shift' }), u, req.body.plan); added++;
  }
  db.audit(req.ws, 'shift-add-many', null, { for: u.name, from: days[0], to: days[days.length - 1], start, end, added, skipped }, req.user.name);
  res.json({ added, skipped });
}));
// Timesheet as CSV: one row per person per day, for the wages and time record.
app.get('/api/clock/timesheet.csv', auth.require('review'), (req, res) => {
  const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '') ? req.query.from : todayStr().slice(0, 8) + '01', to = /^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '') ? req.query.to : todayStr();
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`, rows = [['Date', 'Name', 'Shift start', 'Shift end', 'First in', 'Last out', 'Break (min)', 'Worked (h:mm)', 'Worked (decimal h)', 'Work done', 'Flags']];
  const ids = scopeIds(req), days = db.all('SELECT DISTINCT user_id, day FROM clock_events WHERE workspace_id=? AND day BETWEEN ? AND ? ORDER BY day', req.ws, from, to).filter(d => ids.has(d.user_id));
  for (const { user_id, day } of days) {
    const u = db.get('SELECT name FROM users WHERE id=?', user_id), sm = clockSummary(req.ws, user_id, day);
    rows.push([day, u?.name, sm.shift?.start, sm.shift?.end, sm.firstIn, sm.lastOut, sm.breakMinutes, fmtHours(sm.workedMinutes), (sm.workedMinutes / 60).toFixed(2), sm.notes.map(n => n.text).join(' / '), sm.flags.map(f => f.msg).join(' ')]);
  }
  db.audit(req.ws, 'timesheet-export', null, { from, to }, req.user.name);
  res.setHeader('content-type', 'text/csv; charset=utf-8'); res.setHeader('content-disposition', `attachment; filename="SaDina_timesheet_${from}_to_${to}.csv"`);
  res.send('﻿' + rows.map(r => r.map(q).join(',')).join('\r\n'));
});

// V1.1: "What did you do with the time?" A short note on the day's work, typed or spoken, saved with the timesheet.
// V0.20.1 (review 0.20): the question is "Tell me about your shift." Where they worked is read from it; when it is not there,
// the answer says askPlace, and the app asks "Where were you working?" (answered with /clock/note/:id/place).
app.post('/api/clock/note', upload.single('audio'), wrap(async (req, res) => {
  let text = String(req.body.text || '').trim(), voiceId = null;
  // V0.12.2: a note spoken on the Notes page and checked in the box comes with the id of its kept recording
  if (!req.file && req.body.voiceId && db.get('SELECT 1 FROM voice_notes WHERE id=? AND owner_id=?', String(req.body.voiceId), req.user.id)) voiceId = String(req.body.voiceId);
  if (req.file) {
    const lang = langOf(req); voiceId = crypto.randomUUID(); const file = `${voiceId}.${audioExt(req.file.mimetype)}`;
    fs.writeFileSync(path.join(VOICE, file), req.file.buffer);
    text = (await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype, filename: file }, lang, req.body.mockTranscript, { names: sttNames(req) })).text;
    db.putVoice({ id: voiceId, workspaceId: req.ws, ownerId: req.user.id, file, lang, transcript: text, createdAt: new Date().toISOString() });
  }
  const day = /^\d{4}-\d{2}-\d{2}$/.test(req.body.day || '') ? req.body.day : todayStr();
  // V0.22.4 (Matanataki): "Yes, I worked on that". The words are the plan on the schedule; nothing more is asked. Tapped twice, saved once.
  const planned = req.body.planned === true && isMat(req.user.org);
  if (planned) {
    const plan = planOf(shiftsFor(req.ws, req.user.id, day)); if (!plan) throw bad(400, 'Nothing was written on the schedule for that day.');
    text = 'As planned: ' + plan;
    const had = db.get('SELECT id FROM clock_notes WHERE workspace_id=? AND user_id=? AND day=? AND text=?', req.ws, req.user.id, day, text);
    if (had) return res.json({ ok: true, id: had.id, text, day, place: null, askPlace: false, type: '', types: [], planned: true });
  }
  if (!text) throw bad(400, 'Say or type what you worked on.');
  const place = planned ? '' : String(req.body.place || '').trim().slice(0, 60) || readPlace(text) || await placeFromModel(text) || '', id = crypto.randomUUID();
  const types = workTypesOf(db.getSettings(req.ws), req.user.org), type = pickWorkType(req.body.type, text, types);   // V0.21.3
  db.run('INSERT INTO clock_notes(id,workspace_id,user_id,day,text,at,voice_id,place,work_type) VALUES(?,?,?,?,?,?,?,?,?)', id, req.ws, req.user.id, day, text.slice(0, 1000), new Date().toISOString(), voiceId, place, type);
  db.audit(req.ws, 'work-note', req.user.id, { day, chars: text.length, voice: !!voiceId, place: place || null, type: type || null }, req.user.name);
  res.json({ ok: true, id, text, day, place: place || null, askPlace: !place && !planned, type, types });
}));
// V0.20.1: the answer to "Where were you working?", said or typed. The person's own note only.
app.post('/api/clock/note/:id/place', upload.single('audio'), wrap(async (req, res) => {
  const n = db.get('SELECT * FROM clock_notes WHERE id=? AND workspace_id=? AND user_id=?', String(req.params.id), req.ws, req.user.id); if (!n) throw bad(404, 'No such note');
  let text = String(req.body.text || '').trim();
  if (req.file) text = (await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype }, langOf(req), req.body.mockTranscript, { names: sttNames(req) })).text || '';
  const place = (placeFromAnswer(text) || '').slice(0, 60);
  if (!place) return res.json({ ok: false, transcript: text, place: null });
  db.run('UPDATE clock_notes SET place=? WHERE id=?', place, n.id);
  db.audit(req.ws, 'work-note-place', req.user.id, { day: n.day, place }, req.user.name);
  res.json({ ok: true, transcript: text, place, text: withPlace(n.text, place) });
}));
// V0.21.3: the type of work. The list for my organisation (the admin can ask for another), changing a note's type (my own note),
// and the list itself (managers, C-suite and the admin of that organisation).
const wtOrg = (req) => (isAdmin(req.user) && typeof req.query.org === 'string' ? req.query.org : isAdmin(req.user) && typeof req.body?.org === 'string' ? req.body.org : req.user.org || '');
const canWorkTypes = (u, org) => isAdmin(u) || (['manager', 'ceo'].includes(u.role) && (u.org || '') === org);
app.get('/api/worktypes', (req, res) => { const org = wtOrg(req); res.json({ org, types: workTypesOf(db.getSettings(req.ws), org), defaults: DEFAULT_WORK_TYPES, canEdit: canWorkTypes(req.user, org), orgs: isAdmin(req.user) ? db.all("SELECT DISTINCT org FROM users WHERE workspace_id=? AND active=1 ORDER BY org", req.ws).map(r => r.org) : undefined }); });
app.put('/api/worktypes', wrap(async (req, res) => {
  const org = wtOrg(req); if (!canWorkTypes(req.user, org)) throw bad(403, 'A manager, C-suite or the admin changes the types of work.');
  let types; try { types = cleanWorkTypes(req.body.types); } catch (e) { throw bad(400, e.message); }
  const S = db.getSettings(req.ws); db.setSettings(req.ws, { ...S, workTypesByOrg: { ...(S.workTypesByOrg || {}), [org]: types } });
  db.audit(req.ws, 'work-types', org, { types }, req.user.name); res.json({ org, types });
}));
app.post('/api/clock/note/:id/type', wrap(async (req, res) => {
  const n = db.get('SELECT * FROM clock_notes WHERE id=? AND workspace_id=? AND user_id=?', String(req.params.id), req.ws, req.user.id); if (!n) throw bad(404, 'No such note');
  const type = req.body.type ? pickWorkType(req.body.type, '', workTypesOf(db.getSettings(req.ws), req.user.org)) : '';
  if (req.body.type && !type) throw bad(400, 'That type of work is not on the list.');
  db.run('UPDATE clock_notes SET work_type=? WHERE id=?', type, n.id); db.audit(req.ws, 'work-note-type', req.user.id, { day: n.day, type }, req.user.name);
  res.json({ ok: true, type });
}));
// V1.1: my own timesheet and schedule: the last 14 days and the next 14.
app.get('/api/clock/mine', (req, res) => {
  const today = todayStr(), days = [], ahead = [];
  // V0.13.1: the Week and Month views ask for their own days (from/to, at most 62 days, nothing after today). Otherwise the last 14 days.
  const okDay = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || ''), from = okDay(req.query.from) ? req.query.from : '', to = okDay(req.query.to) ? (req.query.to < today ? req.query.to : today) : '';
  if (from && to && from <= to) { for (let d = new Date(to + 'T12:00:00'), n = 0; n < 62; n++, d.setDate(d.getDate() - 1)) { const x = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; if (x < from) break; days.unshift(x); } }
  else if (!from) for (let i = 13; i >= 0; i--) { const d = new Date(today + 'T12:00:00'); d.setDate(d.getDate() - i); days.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`); }   // local dates, not UTC
  const past = days.map(day => ({ day, ...clockSummary(req.ws, req.user.id, day) })).filter(d => from || d.events.length || d.shift).reverse();   // V0.22: a chosen week or month shows every day, blank ones too
  const shifts = db.listEntries(req.ws, { ownerId: req.user.id, kind: 'event' }).filter(e => e.category === 'Shift' && e.date >= today).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).slice(0, 20).map(e => ({ id: e.id, date: e.date, start: e.start, end: e.end, ...(e.plan ? { plan: e.plan } : {}) }));
  // V0.13: hours asked for and waiting for a manager, and the total for the 14 days
  const asks = days.length ? db.all("SELECT * FROM time_requests WHERE workspace_id=? AND user_id=? AND status IN ('open','declined','accepted') AND day>=? ORDER BY created_at", req.ws, req.user.id, days[0]) : [];
  for (const r of asks) if (!past.some(d => d.day === r.day) && (!days.length || r.day <= days[days.length - 1])) past.push({ day: r.day, ...clockSummary(req.ws, req.user.id, r.day) });
  past.sort((a, b) => b.day.localeCompare(a.day));
  const total = past.reduce((n, d) => n + (d.workedMinutes || 0), 0);
  const waitMin = past.reduce((n, d) => { const r = asks.filter(x => x.day === d.day).pop(); return n + (r && r.status === 'open' ? Math.max(0, (+r.end.slice(0, 2) * 60 + +r.end.slice(3)) - (+r.start.slice(0, 2) * 60 + +r.start.slice(3))) : 0); }, 0);
  res.json({ today, totalWorked: fmtHours(total), totalHours: Math.round(total / 60 * 100) / 100, waiting: waitMin ? fmtHours(waitMin) : '',
    past: past.map(d => ({ day: d.day, firstIn: d.firstIn, lastOut: d.lastOut, worked: fmtHours(d.workedMinutes), minutes: d.workedMinutes || 0, shift: d.shift, notes: d.notes, flags: d.flags,
      changed: d.events.filter(e => e.note).map(e => `${CLOCK_LABEL[e.kind]} ${e.local}: ${e.note}`), ask: (() => { const r = asks.filter(x => x.day === d.day).pop(); return r ? reqOut(r) : null; })() })), shifts });
});

// ================= V1.1: team chat. One room for the whole team, plus one-to-one messages. =================
// A message is typed or spoken. Spoken ones are transcribed so readers see text, and the recording is kept so anyone can play it.
// V0.12: like WhatsApp. "team" is your organisation's group (Matanataki, Naivuatolu Cafe, ...).
// V0.14: groups, like WhatsApp. Anyone can make one, give it a name and add people; any member can add more people, rename it or
// leave. A group's thread id is "g:<id>". Groups have no read ticks (like the team group).
// V0.21.8: still like WhatsApp, but inside each organisation only. One-to-one chats and groups are with people in your own
// organisation (and the admin). A group holds one organisation's people (the admin can be in any). Chats made before 0.21.8 that
// cross organisations are hidden from the people in them; nothing is deleted, and the admin still sees them.
const isGroup = (t) => /^g:[\w-]+$/.test(String(t || ''));
const gid = (t) => String(t).slice(2);
const memberOf = (uid, groupId) => !!db.get('SELECT 1 FROM chat_members WHERE group_id=? AND user_id=?', groupId, uid);
const groupOrgs = (groupId, extra = []) => new Set([...db.all("SELECT u.org FROM chat_members m JOIN users u ON u.id=m.user_id WHERE m.group_id=? AND u.role<>'admin'", groupId).map(r => r.org || ''),
  ...extra.map(id => db.get('SELECT org, role FROM users WHERE id=?', id)).filter(u => u && u.role !== 'admin').map(u => u.org || '')]);
const groupSeen = (viewer, groupId) => { if (isAdmin(viewer)) return true; const o = groupOrgs(groupId); return o.size === 0 || (o.size === 1 && o.has(viewer.org || '')); };
const myGroups = (req) => db.all('SELECT g.* FROM chat_groups g JOIN chat_members m ON m.group_id=g.id WHERE g.workspace_id=? AND m.user_id=? ORDER BY g.created_at', req.ws, req.user.id).filter(g => groupSeen(req.user, g.id));
const groupMembers = (groupId) => db.all('SELECT u.id, u.name, u.first_name AS firstName, u.photo AS photoV, u.profile FROM chat_members m JOIN users u ON u.id=m.user_id WHERE m.group_id=? ORDER BY u.first_name, u.name', groupId);
const chatWhere = (me, thread, org) => thread === 'team' ? ['to_id IS NULL AND group_id IS NULL AND org=?', [org || '']] : isGroup(thread) ? ['group_id=?', [gid(thread)]] : ['((from_id=? AND to_id=?) OR (from_id=? AND to_id=?))', [me, thread, thread, me]];
const chatThreadOk = (req, thread) => thread === 'team' || (isGroup(thread) ? memberOf(req.user.id, gid(thread)) && groupSeen(req.user, gid(thread)) : (thread !== req.user.id && sees(req.user, db.get('SELECT role, org FROM users WHERE workspace_id=? AND id=? AND active=1', req.ws, thread))));
const lastRead = (uid, thread) => db.get('SELECT last_at FROM chat_reads WHERE user_id=? AND thread=?', uid, thread)?.last_at || '';
const markRead = (uid, thread, at) => db.run('INSERT INTO chat_reads(user_id,thread,last_at) VALUES(?,?,?) ON CONFLICT(user_id,thread) DO UPDATE SET last_at=MAX(last_at, excluded.last_at)', uid, thread, at || new Date().toISOString());
const LANG_NAME = { en: 'English', fj: 'Vakaviti', hif: 'Fiji Hindi', rtm: 'Rotuman' };
// V0.20.2: my own settings for a chat (the '...' menu). Clear and Delete hide messages for me only; nothing is erased from the records.
const NO_PREFS = { archived: 0, pinned: 0, muted: 0, marked: 0, cleared_at: '', deleted: 0 };
const prefsOf = (uid, thread) => db.get('SELECT * FROM chat_prefs WHERE user_id=? AND thread=?', uid, thread) || { ...NO_PREFS };
const allPrefs = (uid) => Object.fromEntries(db.all('SELECT * FROM chat_prefs WHERE user_id=?', uid).map(p => [p.thread, p]));
function setPrefs(uid, thread, ch) {
  const p = { ...prefsOf(uid, thread), ...ch };
  db.run('INSERT INTO chat_prefs(user_id,thread,archived,pinned,muted,marked,cleared_at,deleted) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(user_id,thread) DO UPDATE SET archived=excluded.archived,pinned=excluded.pinned,muted=excluded.muted,marked=excluded.marked,cleared_at=excluded.cleared_at,deleted=excluded.deleted',
    uid, thread, p.archived ? 1 : 0, p.pinned ? 1 : 0, p.muted ? 1 : 0, p.marked ? 1 : 0, p.cleared_at || '', p.deleted ? 1 : 0);
  return p;
}
// V0.20 (review 25): reactions like WhatsApp (one each: thumbs up, thumbs down, heart, laughing, smile), and a message a manager deleted
const REACTIONS = ['👍', '👎', '❤️', '😂', '🙂'];
const reactOut = (m, me) => { let r = {}; try { r = JSON.parse(m.reactions || '{}'); } catch {} return REACTIONS.filter(e => r[e]?.length).map(e => ({ e, n: r[e].length, mine: r[e].includes(me) })); };
// V0.22.2: Matanataki: each person gets a message in their own language (their usual language in SaDina), whatever it was sent in. The
// sender sees the words they sent. The words that were sent are always one tap away for everyone else.
function inMyLanguage(m, uid) {
  if (m.from_id === uid || m.kind === 'system' || m.deleted_at) return m;
  const who = db.get('SELECT lang, org FROM users WHERE id=?', uid), lang = who && englishOnly(who.org) ? 'en' : who?.lang;
  const t = db.get('SELECT text FROM chat_translations WHERE message_id=? AND lang=?', m.id, lang || '');
  if (t) return { ...m, text: t.text, original: m.original || m.text };
  if (m.original && m.from_lang === lang) return { ...m, text: m.original, original: null };   // sent in English on purpose, but this person speaks what was said
  return m;
}
const saveTranslations = (id, got) => { for (const [lang, text] of Object.entries(got)) db.run('INSERT OR REPLACE INTO chat_translations(message_id,lang,text) VALUES(?,?,?)', id, lang, text); };
// The languages of the people a message goes to, other than the one it is in, each translated at the same time.
function translateForReaders(req, thread, said, from, have = {}) {
  const got = {}, want = !said || !isMat(req.user.org) || englishOnly(req.user.org) ? [] : [...new Set(chatAudience(req, thread).filter(id => id !== req.user.id).map(id => db.get('SELECT lang FROM users WHERE id=? AND active=1', id)?.lang))].filter(l => LANG_NAME[l] && l !== from && !have[l]);
  const same = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const all = Promise.all(want.map(l => translate(said, LANG_NAME[from] || 'the language it is in', LANG_NAME[l]).then(t => { t = String(t || '').trim().slice(0, 2000); if (t && same(t) !== same(said)) got[l] = t; }).catch(e => console.error('chat translation:', e.message))));
  return { got, all, any: want.length > 0 };
}
const chatOut = (m0, me, names) => { const m = inMyLanguage(m0, me); return m.deleted_at
  ? { id: m.id, fromId: m.from_id, fromName: names[m.from_id] || 'Someone', text: '', deleted: true, deletedBy: m.deleted_by || 'a manager', at: m.at, mine: m.from_id === me, reactions: [] }
  : ({ id: m.id, fromId: m.from_id, fromName: names[m.from_id] || 'Someone', text: m.text, voiceId: m.voice_id, at: m.at, mine: m.from_id === me, reactions: reactOut(m, me), ...(m.media_id ? { media: mediaOut(m.media_id) } : {}),
  ...(m.kind ? { kind: m.kind } : {}), ...(m.original ? { original: m.original, translatedFrom: LANG_NAME[m.from_lang] || m.from_lang || '' } : {}) }); };
// V0.13 (review notes 17 and 20): like WhatsApp, a one-to-one message I sent shows "read" once the other person has opened it.
const withRead = (out, thread) => { if (thread === 'team' || isGroup(thread)) return out; const seen = lastRead(thread, out.find(m => m.mine)?.fromId || ''); return out.map(m => m.mine ? { ...m, read: !!seen && m.at <= seen } : m); };
const chatNames = (ws) => Object.fromEntries(db.all('SELECT id,name FROM users WHERE workspace_id=?', ws).map(u => [u.id, u.name]));
// V0.22 (speed, as in 0.21.9): only the messages that are unread come back from the database, not every message ever received.
function chatUnread(req) {
  const me = req.user.id, out = [], groups = myGroups(req).map(g => g.id), seen = new Map();
  const gq = groups.length ? ` OR m.group_id IN (${groups.map(() => '?').join(',')})` : '';
  const TH = "(CASE WHEN m.group_id IS NOT NULL THEN 'g:' || m.group_id WHEN m.to_id IS NOT NULL THEN m.from_id ELSE 'team' END)";
  for (const m of db.all(`SELECT m.*, ${TH} AS thread, COALESCE(p.muted,0) AS p_muted, COALESCE(p.archived,0) AS p_archived FROM chat_messages m
      LEFT JOIN chat_reads r ON r.user_id=? AND r.thread=${TH} LEFT JOIN chat_prefs p ON p.user_id=? AND p.thread=${TH}
      WHERE m.workspace_id=? AND m.from_id<>? AND m.kind<>'system' AND ((m.to_id IS NULL AND m.group_id IS NULL AND m.org=?) OR m.to_id=?${gq})
        AND m.at > COALESCE(r.last_at,'') AND m.at > COALESCE(p.cleared_at,'') ORDER BY m.at`, me, me, req.ws, me, req.user.org || '', me, ...groups)) {
    if (m.to_id) { if (!seen.has(m.from_id)) seen.set(m.from_id, sees(req.user, db.get('SELECT role, org FROM users WHERE id=?', m.from_id))); if (!seen.get(m.from_id)) continue; }   // V0.21.8: an old chat across organisations
    const { p_muted, p_archived, ...msg } = m; out.push({ ...msg, quiet: !!(p_muted || p_archived) });
  }
  return out;
}
// V0.22 (speed, as in 0.21.9): chat is live. Each open app keeps one connection (/api/events); when a message, reaction or read tick
// changes, the server tells the phones of the people in that chat straight away, and they fetch it. Polling stays, slower, as a fallback.
const live = new Map();   // user id -> Set of open connections
app.get('/api/events', (req, res) => {
  res.set({ 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no', connection: 'keep-alive' }); res.flushHeaders?.();
  const uid = req.user.id; if (!live.has(uid)) live.set(uid, new Set()); live.get(uid).add(res);
  res.write('event: hello\ndata: {}\n\n');
  const beat = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(beat); live.get(uid)?.delete(res); if (!live.get(uid)?.size) live.delete(uid); });
});
const pushLive = (uids, ev, data) => { for (const u of new Set(uids)) for (const r of live.get(u) || []) { try { r.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`); } catch {} } };
const chatAudience = (req, thread) => thread === 'team' ? db.all("SELECT id FROM users WHERE workspace_id=? AND active=1 AND org=?", req.ws, req.user.org || '').map(u => u.id)
  : isGroup(thread) ? db.all('SELECT user_id AS id FROM chat_members WHERE group_id=?', gid(thread)).map(u => u.id) : [req.user.id, thread];
// the thread as the other person sees it: a one-to-one chat is named after the other person
const liveChat = (req, thread) => { for (const u of chatAudience(req, thread)) pushLive([u], 'chat', { thread: thread === 'team' || isGroup(thread) ? thread : u === req.user.id ? thread : req.user.id }); };
function postChat(req, thread, { text, voiceId = null, original = null, fromLang = null, kind = '', mediaId = null, translations = null }) {
  const m = { id: crypto.randomUUID(), from_id: req.user.id, to_id: thread === 'team' || isGroup(thread) ? null : thread, group_id: isGroup(thread) ? gid(thread) : null, text: String(text).slice(0, 2000), voice_id: voiceId, at: new Date().toISOString(), original, from_lang: fromLang, kind, media_id: mediaId };
  db.run('INSERT INTO chat_messages(id,workspace_id,from_id,to_id,text,voice_id,at,org,group_id,original,from_lang,kind,media_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', m.id, req.ws, m.from_id, m.to_id, m.text, m.voice_id, m.at, thread === 'team' ? req.user.org || '' : '', m.group_id, original, fromLang, kind, mediaId);
  if (translations) saveTranslations(m.id, translations);
  markRead(req.user.id, thread, m.at);
  if (prefsOf(req.user.id, thread).deleted) setPrefs(req.user.id, thread, { deleted: 0 });
  setImmediate(() => liveChat(req, thread));
  if (kind !== 'system') chatAlert(req, thread, m);   // V0.21.3: a phone alert for everyone it went to
  return m;
}
// ================= V0.21.3: phone alerts for chat messages (web push) =================
// Each person turns on "Alert me when a chat message comes in" in Settings, on each phone. The alert shows who it is from and the first
// line; tapping it opens that chat. Muted and archived chats send nothing, and nobody is alerted about their own message.
// On iPhone this works only when SaDina is added to the Home Screen and opened from there (iOS 16.4 or later).
// The keys are made once and kept with the data (vapid.json on the volume), or set as VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY.
const VAPID = (() => {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  const f = path.join(DATA, 'vapid.json');
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { const k = webpush.generateVAPIDKeys(); fs.writeFileSync(f, JSON.stringify(k), { mode: 0o600 }); return k; }
})();
webpush.setVapidDetails('mailto:' + (process.env.PUSH_CONTACT || 'admin@sadina.app'), VAPID.publicKey, VAPID.privateKey);
function sendPush(ws, userId, payload) {
  const subs = db.all('SELECT * FROM push_subs WHERE workspace_id=? AND user_id=?', ws, userId), now = () => new Date().toISOString(), body = JSON.stringify(payload);
  for (const sub of subs) {
    if (process.env.MOCK === '1' || process.env.PUSH_DRY === '1') { db.run('UPDATE push_subs SET last_sent_at=?, last_error=NULL WHERE id=?', now(), sub.id); continue; }   // tests: nothing leaves the machine
    webpush.sendNotification({ endpoint: sub.endpoint, keys: JSON.parse(sub.keys) }, body, { TTL: 6 * 3600, urgency: 'high' })
      .then(() => db.run('UPDATE push_subs SET last_sent_at=?, last_error=NULL WHERE id=?', now(), sub.id))
      .catch(e => { if (e.statusCode === 404 || e.statusCode === 410) db.run('DELETE FROM push_subs WHERE id=?', sub.id); else db.run('UPDATE push_subs SET last_error=? WHERE id=?', String(e.statusCode || e.message).slice(0, 200), sub.id); });
  }
}
function chatAlert(req, thread, m) {
  try {
    let to, title, theirThread;
    if (thread === 'team') { to = db.all('SELECT id FROM users WHERE workspace_id=? AND active=1 AND org=?', req.ws, req.user.org || '').map(u => u.id); title = `${req.user.name} · ${req.user.org || 'Team'} group`; theirThread = 'team'; }
    else if (isGroup(thread)) { const g = db.get('SELECT name FROM chat_groups WHERE id=?', gid(thread)); to = groupMembers(gid(thread)).map(u => u.id); title = `${req.user.name} · ${g?.name || 'Group'}`; theirThread = thread; }
    else { to = [thread]; title = req.user.name; theirThread = req.user.id; }
    const md = m.media_id ? mediaOut(m.media_id) : null, bodyFor = (m) => { const text = m.voice_id ? `🎤 ${m.text || 'Voice message'}` : md ? `${md.kind === 'video' ? '🎥 Video' : '📷 Photo'}${m.text ? ': ' + m.text : ''}` : m.text, body = text.length > 140 ? text.slice(0, 139) + '…' : text; return body; };
    for (const uid of new Set(to)) {
      if (uid === req.user.id) continue;
      const p = prefsOf(uid, theirThread); if (p.muted || p.archived) continue;
      sendPush(req.ws, uid, { title, body: bodyFor(inMyLanguage(m, uid)), thread: theirThread, tag: 'chat-' + theirThread, url: '/?chat=' + encodeURIComponent(theirThread) });
    }
  } catch (e) { console.error('chat alert:', e.message); }
}
app.get('/api/push', (req, res) => {
  const mine = db.all('SELECT id, device, created_at, last_sent_at, last_error, endpoint FROM push_subs WHERE workspace_id=? AND user_id=?', req.ws, req.user.id);
  res.json({ publicKey: VAPID.publicKey, devices: mine.map(d => ({ id: d.id, device: d.device || '', since: d.created_at, lastAlert: d.last_sent_at, problem: d.last_error || null, endpoint: d.endpoint })) });
});
app.post('/api/push/subscribe', wrap(async (req, res) => {
  const sub = req.body?.subscription || {}, endpoint = String(sub.endpoint || ''), keys = sub.keys || {};
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !keys.p256dh || !keys.auth) throw bad(400, 'That phone did not give a usable alert address.');
  const device = String(req.body.device || '').slice(0, 80), have = db.get('SELECT * FROM push_subs WHERE endpoint=?', endpoint);
  if (have) db.run('UPDATE push_subs SET workspace_id=?, user_id=?, keys=?, device=?, last_error=NULL WHERE id=?', req.ws, req.user.id, JSON.stringify({ p256dh: String(keys.p256dh), auth: String(keys.auth) }), device, have.id);
  else db.run('INSERT INTO push_subs(id,workspace_id,user_id,endpoint,keys,device,created_at) VALUES(?,?,?,?,?,?,?)', crypto.randomUUID(), req.ws, req.user.id, endpoint, JSON.stringify({ p256dh: String(keys.p256dh), auth: String(keys.auth) }), device, new Date().toISOString());
  db.audit(req.ws, 'push-on', req.user.id, { device }, req.user.name); res.json({ ok: true });
}));
app.post('/api/push/unsubscribe', wrap(async (req, res) => {
  const endpoint = String(req.body?.endpoint || ''); db.run('DELETE FROM push_subs WHERE user_id=? AND endpoint=?', req.user.id, endpoint);
  db.audit(req.ws, 'push-off', req.user.id, {}, req.user.name); res.json({ ok: true });
}));
app.post('/api/push/test', wrap(async (req, res) => {
  if (!db.get('SELECT 1 FROM push_subs WHERE user_id=?', req.user.id)) throw bad(400, 'Turn on alerts on this phone first.');
  sendPush(req.ws, req.user.id, { title: 'SaDina', body: 'Alerts are working. Chat messages will show up like this.', tag: 'test', url: '/' }); res.json({ ok: true });
}));
app.get('/api/chat/threads', (req, res) => {
  const me = req.user.id, names = chatNames(req.ws), unread = chatUnread(req), P = allPrefs(me);
  const count = (t) => unread.filter(m => m.thread === t).length;
  const last = (t) => { const [w, a] = chatWhere(me, t, req.user.org); const m = db.get(`SELECT * FROM chat_messages WHERE workspace_id=? AND ${w} AND at>? ORDER BY at DESC LIMIT 1`, req.ws, ...a, P[t]?.cleared_at || ''); if (!m) return null; const o = chatOut(m, me, names); if (o.media && !o.deleted) o.text = `${o.media.kind === 'video' ? '🎥 Video' : '📷 Photo'}${o.text ? ': ' + o.text : ''}`; return o; };   // V0.21.4: a photo or video shows as such in the list
  const people = db.all('SELECT id,name,title,profile,org,role,photo,voice AS vk FROM users WHERE workspace_id=? AND active=1 AND id<>? ORDER BY name', req.ws, me)
    .filter(u => sees(req.user, u)).map(u => ({ id: u.id, name: u.name, title: u.title || '', org: u.role === 'admin' && u.org !== req.user.org && !isAdmin(req.user) ? 'SaDina admin' : u.org || '' /* V0.21.8: never another organisation's name */, voice: u.profile === 'voice', ...(u.profile === 'voice' ? { voiceName: VOICE_NAMES[u.vk] || 'April' } : {}), photoV: u.photo || '', last: last(u.id), unread: count(u.id) }));   // V0.21.7: voiceName, the voice their messages are read to them in
  const groups = myGroups(req).map(g => { const t = 'g:' + g.id, mem = groupMembers(g.id); return { id: t, group: true, name: g.name, members: mem.map(x => ({ id: x.id, name: x.name })), last: last(t), unread: count(t), at: g.created_at }; });
  // V0.20.2: my settings on each chat. Pinned first; archived ones in their own list; a deleted chat comes back with its next message;
  // muted and archived chats are left out of the total (no badge, not read out on the voice screens).
  const team = { id: 'team', name: `${req.user.org || 'Team'} group`, last: last('team'), unread: count('team') };
  const all = [team, ...[...groups, ...people].sort((a, b) => (b.last?.at || b.at || '').localeCompare(a.last?.at || a.at || '') || a.name.localeCompare(b.name))]
    .map(t => { const p = P[t.id] || NO_PREFS; return { ...t, pinned: !!p.pinned, muted: !!p.muted, archived: !!p.archived, markedUnread: !!p.marked, deleted: !!p.deleted && !t.last }; })
    .filter(t => !t.deleted && !(matAdmin(req.user) && !t.last && !t.group && t.id !== 'team' && !isMat(t.org)));   // V0.22.1: someone elsewhere shows only if they wrote to the admin
  const threads = [...all.filter(t => t.pinned && !t.archived), ...all.filter(t => !t.pinned && !t.archived)];
  res.json({ unread: unread.filter(m => !m.quiet).length, org: req.user.org || '', threads, archived: all.filter(t => t.archived),
    contacts: people.filter(p => !matAdmin(req.user) || isMat(p.org)).map(({ last, unread, ...p }) => p) });   // everyone, for New chat, even a chat I deleted or archived
});
app.get('/api/chat/unread', (req, res) => { const names = chatNames(req.ws); res.json(chatUnread(req).filter(m => !m.quiet).map(m => ({ ...chatOut(m, req.user.id, names), thread: m.thread }))); });
app.post('/api/chat/read', (req, res) => {
  const thread = String(req.body.thread || ''); if (!chatThreadOk(req, thread)) throw bad(404, 'No such conversation');
  markRead(req.user.id, thread, req.body.at); res.json({ ok: true }); if (!isGroup(thread) && thread !== 'team') liveChat(req, thread);
});
// V0.20.2: the '...' (More) menu on a chat, like WhatsApp. All of it is for me only.
//   pin / mute / archive / mark as unread: POST /chat/:thread/prefs { pinned, muted, archived, unread } (any of them)
//   Clear chat: POST /chat/:thread/clear      (the messages so far are hidden for me; new ones show)
//   Delete chat: DELETE /chat/:thread         (cleared and gone from my list until a new message; in a group I leave it too;
//                                              the team chat can be cleared, not deleted, as everyone in the organisation is in it)
const chatParam = (req) => { const t = String(req.params.thread || ''); if (!chatThreadOk(req, t)) throw bad(404, 'No such conversation'); return t; };
app.post('/api/chat/:thread/prefs', wrap(async (req, res) => {
  const t = chatParam(req), b = req.body || {}, ch = {};
  if ('pinned' in b) { if (b.pinned && !prefsOf(req.user.id, t).pinned && db.get('SELECT COUNT(*) n FROM chat_prefs WHERE user_id=? AND pinned=1', req.user.id).n >= 3) throw bad(400, 'You can pin up to 3 chats. Unpin one first.'); ch.pinned = !!b.pinned; }
  if ('muted' in b) ch.muted = !!b.muted;
  if ('archived' in b) { ch.archived = !!b.archived; if (ch.archived) ch.pinned = false; }
  if ('unread' in b) { ch.marked = !!b.unread; if (!b.unread) markRead(req.user.id, t); }
  const p = setPrefs(req.user.id, t, ch);
  res.json({ ok: true, pinned: !!p.pinned, muted: !!p.muted, archived: !!p.archived, markedUnread: !!p.marked });
}));
app.post('/api/chat/:thread/clear', wrap(async (req, res) => {
  const t = chatParam(req), now = new Date().toISOString(); setPrefs(req.user.id, t, { cleared_at: now, marked: 0 }); markRead(req.user.id, t, now);
  db.audit(req.ws, 'chat-clear', t, { for: 'self' }, req.user.name); res.json({ ok: true });
}));
app.delete('/api/chat/:thread', wrap(async (req, res) => {
  const t = chatParam(req); if (t === 'team') throw bad(400, 'The team chat cannot be deleted. You can clear it.');
  const now = new Date().toISOString();
  if (isGroup(t)) { postChat(req, t, { text: `${firstOf(req.user.id)} left.`, kind: 'system' }); db.run('DELETE FROM chat_members WHERE group_id=? AND user_id=?', gid(t), req.user.id); }
  setPrefs(req.user.id, t, { cleared_at: now, deleted: 1, pinned: 0, archived: 0, marked: 0 }); markRead(req.user.id, t, now);
  db.audit(req.ws, 'chat-remove', t, { for: 'self', left: isGroup(t) }, req.user.name); res.json({ ok: true });
}));
// ---- groups
const peopleIn = (req, ids) => [...new Set((Array.isArray(ids) ? ids : []).map(String))].filter(id => sees(req.user, db.get('SELECT role, org FROM users WHERE workspace_id=? AND id=? AND active=1', req.ws, id)));
// V0.21.8: a group is for one organisation's people (the admin can be in any group)
const ONE_ORG = 'A group is for people in one organisation. Make a separate group for each organisation.';
const oneOrg = (ids) => new Set(ids.map(id => db.get('SELECT org, role FROM users WHERE id=?', id)).filter(u => u && u.role !== 'admin').map(u => u.org || '')).size <= 1;
const firstOf = (id) => { const u = db.get('SELECT name, first_name FROM users WHERE id=?', id); return u ? u.first_name || splitName(u.name).first : 'Someone'; };
const listNames = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
app.post('/api/chat/groups', wrap(async (req, res) => {
  const name = String(req.body.name || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!name) throw bad(400, 'Give the group a name.');
  const add = peopleIn(req, req.body.members).filter(id => id !== req.user.id);
  if (!add.length) throw bad(400, 'Pick at least one person for the group.');
  if (!oneOrg([req.user.id, ...add])) throw bad(400, ONE_ORG);
  const id = crypto.randomUUID(), now = new Date().toISOString();
  db.run('INSERT INTO chat_groups(id,workspace_id,name,created_by,created_at) VALUES(?,?,?,?,?)', id, req.ws, name, req.user.id, now);
  for (const u of [req.user.id, ...add]) db.run('INSERT OR IGNORE INTO chat_members(group_id,user_id,added_by,added_at) VALUES(?,?,?,?)', id, u, req.user.id, now);
  postChat(req, 'g:' + id, { text: `${firstOf(req.user.id)} made the group "${name}" with ${listNames(add.map(firstOf))}.`, kind: 'system' });
  db.audit(req.ws, 'group-create', id, { name, members: add.length + 1 }, req.user.name);
  res.json({ id: 'g:' + id, name, members: groupMembers(id).map(x => ({ id: x.id, name: x.name })) });
}));
const groupOf = (req) => { const g = db.get('SELECT * FROM chat_groups WHERE workspace_id=? AND id=?', req.ws, String(req.params.id).replace(/^g:/, '')); if (!g || !memberOf(req.user.id, g.id) || !groupSeen(req.user, g.id)) throw bad(404, 'No such group'); return g; };
app.get('/api/chat/groups/:id', wrap(async (req, res) => { const g = groupOf(req); res.json({ id: 'g:' + g.id, name: g.name, createdBy: userName(g.created_by), members: groupMembers(g.id).map(x => ({ id: x.id, name: x.name, photoV: x.photoV || '', voice: x.profile === 'voice' })) }); }));
app.patch('/api/chat/groups/:id', wrap(async (req, res) => {
  const g = groupOf(req), name = String(req.body.name || '').trim().replace(/\s+/g, ' ').slice(0, 60); if (!name) throw bad(400, 'Give the group a name.');
  db.run('UPDATE chat_groups SET name=? WHERE id=?', name, g.id); postChat(req, 'g:' + g.id, { text: `${firstOf(req.user.id)} renamed the group "${name}".`, kind: 'system' });
  db.audit(req.ws, 'group-rename', g.id, { from: g.name, to: name }, req.user.name); res.json({ ok: true, name });
}));
app.post('/api/chat/groups/:id/members', wrap(async (req, res) => {
  const g = groupOf(req), add = peopleIn(req, req.body.add).filter(id => !memberOf(id, g.id)); if (!add.length) throw bad(400, 'Those people are already in the group.');
  if (groupOrgs(g.id, add).size > 1) throw bad(400, ONE_ORG);
  const now = new Date().toISOString(); for (const u of add) db.run('INSERT OR IGNORE INTO chat_members(group_id,user_id,added_by,added_at) VALUES(?,?,?,?)', g.id, u, req.user.id, now);
  postChat(req, 'g:' + g.id, { text: `${firstOf(req.user.id)} added ${listNames(add.map(firstOf))}.`, kind: 'system' });
  db.audit(req.ws, 'group-add', g.id, { added: add.length }, req.user.name); res.json({ ok: true, members: groupMembers(g.id).map(x => ({ id: x.id, name: x.name })) });
}));
app.post('/api/chat/groups/:id/leave', wrap(async (req, res) => {
  const g = groupOf(req); postChat(req, 'g:' + g.id, { text: `${firstOf(req.user.id)} left.`, kind: 'system' });
  db.run('DELETE FROM chat_members WHERE group_id=? AND user_id=?', g.id, req.user.id); db.audit(req.ws, 'group-leave', g.id, {}, req.user.name); res.json({ ok: true });
}));
// V0.20.1 (review 0.20): the admin deletes a whole group chat: every message and kept recording in it, then the group itself.
// The admin need not be in the group (GET /chat/groups/all lists every group). The members are told, and it is in the audit log.
app.get('/api/chat/groups-all', wrap(async (req, res) => {
  if (req.user.role !== 'admin') throw bad(403, 'Only the admin can see every group.');
  res.json(db.all('SELECT * FROM chat_groups WHERE workspace_id=? ORDER BY created_at DESC', req.ws).map(g => ({ id: 'g:' + g.id, name: g.name, createdBy: userName(g.created_by), createdAt: g.created_at,
    archives: [...groupOrgs(g.id)].every(isMat) && archives(req.ws, orgOf(g.created_by)), members: groupMembers(g.id).map(x => x.name), messages: db.get("SELECT COUNT(*) n FROM chat_messages WHERE group_id=? AND COALESCE(kind,'')<>'system'", g.id)?.n || 0 })));
}));
app.delete('/api/chat/groups/:id', wrap(async (req, res) => {
  if (req.user.role !== 'admin') throw bad(403, 'Only the admin can delete a group.');
  const g = db.get('SELECT * FROM chat_groups WHERE workspace_id=? AND id=?', req.ws, String(req.params.id).replace(/^g:/, '')); if (!g) throw bad(404, 'No such group');
  const members = groupMembers(g.id), msgs = db.all('SELECT id, voice_id FROM chat_messages WHERE group_id=?', g.id);
  const o = [...groupOrgs(g.id)], keep = (o.length ? o.every(isMat) : isMat(orgOf(g.created_by))) && archives(req.ws, o[0] || orgOf(g.created_by));   // V0.22.1
  if (keep) keepCopy(req.ws, o[0] || orgOf(g.created_by), 'group', `${g.name} (${msgs.length} messages)`, [['chat_groups', g], ...['chat_members', 'chat_messages'].flatMap(tb => db.all(`SELECT * FROM ${tb} WHERE group_id=?`, g.id).map(r => [tb, r])), ...db.all('SELECT * FROM chat_translations WHERE message_id IN (SELECT id FROM chat_messages WHERE group_id=?)', g.id).map(t => ['chat_translations', t])], req.user.name);
  if (!keep) for (const m of msgs) if (m.voice_id) try { const v = db.get('SELECT * FROM voice_notes WHERE id=?', m.voice_id); if (v?.file) fs.rmSync(path.join(VOICE, path.basename(v.file)), { force: true }); } catch {}
  if (!keep) for (const r of db.all('SELECT media_id FROM chat_messages WHERE group_id=? AND media_id IS NOT NULL', g.id)) dropMedia(r.media_id);   // V0.21.4: its photos and videos go too
  db.run('DELETE FROM chat_translations WHERE message_id IN (SELECT id FROM chat_messages WHERE group_id=?)', g.id);
  db.run('DELETE FROM chat_messages WHERE group_id=?', g.id); db.run('DELETE FROM chat_members WHERE group_id=?', g.id);
  db.run('DELETE FROM chat_reads WHERE thread=?', 'g:' + g.id); db.run('DELETE FROM chat_groups WHERE id=?', g.id);
  for (const u of members) if (u.id !== req.user.id) db.notify(u.id, `${req.user.name} deleted the group "${g.name}".`, 'chat');
  db.audit(req.ws, 'group-delete', g.id, { name: g.name, members: members.length, messages: msgs.length }, req.user.name);
  res.json({ ok: true, deleted: msgs.length });
}));
// V0.14: names said out loud ("Vakasa and Jodi") matched to people in SaDina, and nobody else. Speech recognition often gets
// a name a little wrong ("Akasa" for "Vakasa"), so a close match counts, but only if it is clearly closer to one person than to anyone
// else. The app reads the names back and nothing is saved until the person says yes.
function lev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
// V0.17: names that sound alike count as close ("Izak", "Eisak", "Isack" are all Isaac)
const soundKey = (k) => String(k || '').replace(/ph/g, 'f').replace(/ck|q|c/g, 'k').replace(/z/g, 's').replace(/(ee|ea|ie|ei|ey)/g, 'i').replace(/(ai|ay)/g, 'e').replace(/ou|oo/g, 'u').replace(/h(?=[^aeiou]|$)/g, '').replace(/^e(?=[^aeiou])/, 'i').replace(/(.)\1+/g, '$1');
const nameDist = (a, b) => (a && b ? Math.min(lev(a, b), lev(soundKey(a), soundKey(b))) : 9);
function matchPeople(text, people) {
  const words = String(text || '').toLowerCase().replace(/[^\p{L}\s'-]/gu, ' ').split(/\s+/).filter(w => w && !/^(and|with|add|the|also|plus|me|myself|please|group|to|in|of|a|an|called|named|people|i|want|is|are|na|kei|vata|aur)$/.test(w));
  const found = new Map(), unknown = [];
  const keys = people.map(u => ({ u, first: nameKey(u.first_name || splitName(u.name).first), last: nameKey(u.last_name || splitName(u.name).last), full: nameKey(u.name) }));
  for (let i = 0; i < words.length; i++) {
    const w = nameKey(words[i]), w2 = i + 1 < words.length ? nameKey(words[i] + words[i + 1]) : null; if (w.length < 2) continue;
    const score = (k) => Math.min(nameDist(w, k.first), nameDist(w, k.full), w2 ? nameDist(w2, k.full) : 9, k.last && w.length >= 4 ? nameDist(w, k.last) + 1 : 9);
    const ranked = keys.map(k => ({ k, d: score(k) })).sort((a, b) => a.d - b.d);
    const best = ranked[0], second = ranked[1], allow = w.length <= 4 ? 1 : 2;
    if (best && best.d <= allow && (!second || second.d > best.d)) { found.set(best.k.u.id, best.k.u); if (w2 && best.k.full && lev(w2, best.k.full) <= allow && lev(w2, best.k.full) < lev(w, best.k.first)) i++; }
    else if (best && best.d <= allow) unknown.push({ said: words[i], maybe: ranked.filter(r => r.d === best.d).map(r => r.k.u.name) });
    else if (w.length >= 3) unknown.push({ said: words[i] });
  }
  return { people: [...found.values()].map(u => ({ id: u.id, name: u.name })), unclear: unknown };
}
app.post('/api/chat/match', upload.single('audio'), wrap(async (req, res) => {
  let text = String(req.body.text || '').trim();
  if (req.file) text = (await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype }, langOf(req), req.body.mockTranscript, { names: sttNames(req) })).text || '';
  // the person themself is in the list too ("me and Jodi", or their own name), so their name is not mistaken for someone else's; they are then left out
  const people = seenPeople(req), m = matchPeople(text, people);   // V0.21.8: own organisation (and the admin) only
  res.json({ transcript: text, people: m.people.filter(p => p.id !== req.user.id), unclear: m.unclear });
}));
// V0.17: a spoken group name, with any team member's name in it spelled the way SaDina has it ("Isack" -> "Isaac")
function fixNames(text, people) {
  const firsts = people.map(u => ({ key: nameKey(u.first_name || splitName(u.name).first), word: u.first_name || splitName(u.name).first })).filter(x => x.key.length >= 2);
  return String(text || '').replace(/[\p{L}'-]+/gu, (w) => {
    const k = nameKey(w); if (k.length < 3 || /^(the|and|team|group|crew|club|for|with|our|my|new)$/i.test(w)) return w;
    const r = firsts.map(x => ({ ...x, d: nameDist(k, x.key) })).sort((a, b) => a.d - b.d), allow = k.length <= 4 ? 1 : 2;
    return r[0] && r[0].d <= allow && (!r[1] || r[1].d > r[0].d || r[1].word === r[0].word) ? r[0].word : w;
  });
}
app.post('/api/names/fix', upload.single('audio'), wrap(async (req, res) => {
  let text = String(req.body.text || '').trim();
  if (req.file) text = (await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype }, langOf(req), req.body.mockTranscript, { names: sttNames(req) })).text || '';
  text = text.replace(/^(?:it'?s|it is|call it|the group is|the group'?s|group is|called|name it)\s+/i, '').replace(/[.!?]+$/, '').trim();
  const fixed = fixNames(text, seenPeople(req));
  res.json({ heard: text, text: fixed ? fixed.charAt(0).toUpperCase() + fixed.slice(1) : '' });
}));
// V0.17: Schedule on Voice only. "Monday to Friday 8 to 4, and Saturday 9 to 12" becomes shifts for the next four weeks, read back
// first ("Monday to Friday, 8 am to 4 pm ... That is 24 shifts."). Nothing is saved here: the person says yes, then /shifts/bulk saves.
app.post('/api/schedule/say', upload.single('audio'), wrap(async (req, res) => {
  let text = String(req.body.text || '').trim(), voiceId = null;
  if (req.file) {
    const lang = langOf(req); voiceId = crypto.randomUUID(); const file = `${voiceId}.${audioExt(req.file.mimetype)}`;
    fs.writeFileSync(path.join(VOICE, file), req.file.buffer);
    text = (await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype, filename: file }, lang, req.body.mockTranscript, { names: sttNames(req) })).text || '';
    db.putVoice({ id: voiceId, workspaceId: req.ws, ownerId: req.user.id, file, lang, transcript: text, createdAt: new Date().toISOString() });
  }
  if (!text) return res.json({ transcript: '', voiceId, groups: [], found: false });
  // V0.17.3: one day changed from its pencil ("8 to 4, with a break at 12", or "day off")
  const oneDay = /^\d{4}-\d{2}-\d{2}$/.test(req.body.day || '') ? req.body.day : null;
  if (oneDay) {
    const long = new Date(oneDay + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), old = shiftsOn(req.ws, req.user.id, oneDay);
    if (/\b(day off|off|no work|not working|nothing|clear|free|holiday|rest day)\b/i.test(text) && !/\d/.test(text)) return res.json({ transcript: text, voiceId, groups: [], found: true, clear: true, day: oneDay, readback: `${long}: day off. ${old.length ? 'The shift on that day is taken off.' : ''}`.trim() });
    const { brk, rest } = readBreak(text), tm = readTimes(rest) || readTimes(text);
    if (!tm) return res.json({ transcript: text, voiceId, groups: [], found: false });
    const g = { days: [oneDay], start: tm.start, end: tm.end, weekdays: [new Date(oneDay + 'T12:00:00').getDay()], ...(brk && brk.start > tm.start && brk.start < tm.end ? { breakStart: brk.start, breakMin: brk.min, breakSaid: brk.said } : {}) };
    const sp = (x) => { let [h, m] = x.split(':').map(Number); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return m ? `${h} ${pad(m)} ${ap}` : `${h} ${ap}`; };
    return res.json({ transcript: text, voiceId, groups: [g], found: true, day: oneDay, replaces: old.length, readback: `${long}, ${sp(g.start)} to ${sp(g.end)}${sayBreak(g)}.` });
  }
  // V0.17.3: said while looking at another week ("next week"), a plain "Monday to Friday 8 to 4" fills that week
  const weekOf = /^\d{4}-\d{2}-\d{2}$/.test(req.body.weekOf || '') && req.body.weekOf > todayStr() ? req.body.weekOf : null;
  let groups = readSchedule(text, weekOf || todayStr());
  if (weekOf && groups.length && !/\b(month|weeks|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b|\d{1,2}(st|nd|rd|th)?\s*(to|-|till)\s*\d{1,2}(st|nd|rd|th)?\s+[a-z]/i.test(text)) {
    const last = isoAddDays(weekOf, 6); groups = groups.map(g => ({ ...g, days: g.days.filter(d => d >= weekOf && d <= last) })).filter(g => g.days.length);
  }
  if (!groups.length) {   // the quick reader missed: the model knows more ways of saying it
    try {
      const evs = (await interpret(req, text, langOf(req))).actions.filter(a => a.kind === 'event' && /^\d{4}-\d{2}-\d{2}$/.test(a.date || '') && a.start && a.end && a.end > a.start);
      const by = new Map(); for (const e of evs) { const k = `${e.start}-${e.end}`; if (!by.has(k)) by.set(k, { days: [], start: e.start, end: e.end }); by.get(k).days.push(e.date); }
      groups = [...by.values()].map(g => ({ ...g, days: [...new Set(g.days)].sort(), weekdays: [...new Set(g.days.map(d => new Date(d + 'T12:00:00').getDay()))] }));
    } catch {}
  }
  if (!groups.length) return res.json({ transcript: text, voiceId, groups: [], found: false });
  // V0.19: looking at this week, the days already gone this week (Monday, said on a Thursday) are filled in too when they are free,
  // and the read-back says every one of them (this used to be done on the phone, after the read-back was made)
  if (req.body.fillWeek === '1' && !weekOf) {
    const t = todayStr(), mon = isoAddDays(t, -((new Date(t + 'T12:00:00').getDay() + 6) % 7)), taken = new Set(groups.flatMap(g => g.days));
    for (const g of groups) { const add = []; for (let d = mon; d < t; d = isoAddDays(d, 1)) if (g.weekdays.includes(new Date(d + 'T12:00:00').getDay()) && !taken.has(d) && !shiftsOn(req.ws, req.user.id, d).length) { add.push(d); taken.add(d); } g.days = [...add, ...g.days].sort(); }
  }
  const old = shiftsInRange(req.ws, req.user.id, groups);
  res.json({ transcript: text, voiceId, groups, found: true, replaces: old.length, readback: sayScheduleBack(groups) + (old.length ? ` It replaces the ${old.length} shift${old.length === 1 ? '' : 's'} already on those days.` : '') });
}));
const shiftsOn = (ws, uid, day) => db.listEntries(ws, { ownerId: uid, kind: 'event' }).filter(e => e.category === 'Shift' && e.date === day);
const isoAddDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
// A new schedule replaces the person's own shifts from its first day to its last (from today on), so saying it twice does not stack.
// V0.19 (review 21): copy shifts. A whole week (Monday to Sunday) to other weeks, or one day to other days. On each day a shift is copied
// to, the shifts already there are replaced; days with nothing to copy are left alone. A manager's copies are confirmed; your own wait for a
// manager, as a schedule you say does.
app.post('/api/shifts/copy', wrap(async (req, res) => {
  const u = req.body.userId ? db.get('SELECT * FROM users WHERE id=? AND workspace_id=?', req.body.userId, req.ws) : req.user;
  if (!u || !inScope(req, u.id)) throw bad(404, 'No such person');
  if (u.id !== req.user.id && !can.review(req.user)) throw bad(403, 'You can copy your own shifts.');
  const isDay = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || ''), week = req.body.source === 'week', src = String(req.body.date || '');
  if (!isDay(src)) throw bad(400, 'Which day or week?');
  const targets = [...new Set((Array.isArray(req.body.targets) ? req.body.targets : []).filter(isDay))].filter(t => t !== src).slice(0, 12);
  if (!targets.length) throw bad(400, 'Choose where to copy to.');
  const mine = db.listEntries(req.ws, { ownerId: u.id, kind: 'event' }).filter(e => e.category === 'Shift');
  const srcDays = week ? [...Array(7)].map((_, i) => isoAddDays(src, i)) : [src];
  const source = mine.filter(e => srcDays.includes(e.date));
  if (!source.length) throw bad(400, week ? 'There are no shifts that week to copy.' : 'There is no shift that day to copy.');
  const offs = targets.map(t => Math.round((new Date(t + 'T12:00:00') - new Date(src + 'T12:00:00')) / 86400000));
  let added = 0, replaced = 0; const touched = new Set();
  for (const off of offs) for (const e of source) {
    const day = isoAddDays(e.date, off);
    if (!touched.has(day)) { touched.add(day); for (const old of mine.filter(x => x.date === day)) { dropEntry(req.ws, old, req.user.name); replaced++; } }
    const c = createEntry(req.ws, u, { kind: 'event', clientId: crypto.randomUUID(), date: day, start: e.start, end: e.end, break_start: e.break_start, break_min: e.break_min, title: e.title || 'Shift', category: 'Shift', via: 'copy' });
    setPlan(req.ws, c, u, e.plan);
    if (u.id !== req.user.id) { const s2 = db.getEntry(req.ws, c.id); s2.confirmed = { by: req.user.name, at: new Date().toISOString() }; db.saveEntry(s2); }
    added++;
  }
  if (u.id === req.user.id) { for (const r of reviewers(req.ws, req.user.org)) if (r.id !== req.user.id) db.notify(r.id, `${req.user.name}'s schedule is waiting for you to confirm it.`, 'clock'); }
  else db.notify(u.id, `${req.user.name} added ${added} shift${added === 1 ? '' : 's'} to your schedule.`, 'clock');
  db.audit(req.ws, 'shifts-copy', u.id, { from: src, week, targets, added, replaced }, req.user.name);
  res.json({ added, replaced });
}));
// V0.19: a day already gone is replaced only when the new schedule has that day in it ("this week, Monday to Friday" said on a Thursday)
const shiftsInRange = (ws, uid, groups) => { const all = groups.flatMap(g => g.days).sort(), set = new Set(all), t = todayStr(), from = all[0] > t ? all[0] : t, to = all[all.length - 1];
  return db.listEntries(ws, { ownerId: uid, kind: 'event' }).filter(e => e.category === 'Shift' && ((e.date >= from && e.date <= to) || (e.date < t && set.has(e.date)))); };
app.post('/api/schedule/save', wrap(async (req, res) => {
  const groups = (Array.isArray(req.body.groups) ? req.body.groups : []).slice(0, 7).map(g => ({ start: String(g.start || ''), end: String(g.end || ''), breakStart: String(g.breakStart || ''), breakMin: Number(g.breakMin) || 0, days: [...new Set(Array.isArray(g.days) ? g.days : [])].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(0, 62) }));
  if (!groups.length || groups.some(g => !g.days.length || !/^\d{2}:\d{2}$/.test(g.start) || !/^\d{2}:\d{2}$/.test(g.end) || g.end <= g.start)) throw bad(400, 'Each part needs days, a start and an end time.');
  const voiceId = req.body.voiceId && db.get('SELECT 1 FROM voice_notes WHERE id=? AND owner_id=?', String(req.body.voiceId), req.user.id) ? String(req.body.voiceId) : null;
  // V0.17.3: one day changed from its pencil replaces that day only, even a day already gone
  const oneDay = /^\d{4}-\d{2}-\d{2}$/.test(req.body.day || '') && groups.length === 1 && groups[0].days.length === 1 && groups[0].days[0] === req.body.day ? req.body.day : null;
  const old = oneDay ? shiftsOn(req.ws, req.user.id, oneDay) : shiftsInRange(req.ws, req.user.id, groups);
  const plans = {}; for (const d of new Set(old.map(e => e.date))) plans[d] = planOf(old.filter(e => e.date === d));   // V0.22.4: new times keep what was planned for the day
  for (const e of old) dropEntry(req.ws, e, req.user.name);
  let added = 0;
  for (const g of groups) for (const d of g.days) { setPlan(req.ws, createEntry(req.ws, req.user, { kind: 'event', clientId: crypto.randomUUID(), date: d, start: g.start, end: g.end, break_start: g.breakStart, break_min: g.breakMin, title: 'Shift', category: 'Shift', voiceId, via: oneDay ? 'schedule-day' : 'schedule' }), req.user, plans[d]); added++; }
  // V0.17.3: a new schedule waits (⏳) until a manager confirms it (✓); the managers are told
  for (const r of reviewers(req.ws, req.user.org)) if (r.id !== req.user.id) db.notify(r.id, `${req.user.name}'s schedule is waiting for you to confirm it.`, 'clock');
  db.audit(req.ws, 'schedule-set', req.user.id, { added, replaced: old.length, parts: groups.map(g => `${g.days[0]}..${g.days[g.days.length - 1]} ${g.start}-${g.end}`) }, req.user.name);
  res.json({ added, replaced: old.length });
}));
// V0.14: translation, for a voice-only message ("Send in Vakaviti or English?"). Done by the text model; Vakaviti is the least
// reliable, so translated messages are labelled and keep what was said.
app.post('/api/translate', wrap(async (req, res) => {
  const text = String(req.body.text || '').trim().slice(0, 2000), from = String(req.body.from || req.user.lang || ''), to = String(req.body.to || 'en');
  if (!text) throw bad(400, 'Nothing to translate');
  if (!LANG_NAME[to]) throw bad(400, 'Unknown language');
  try { res.json({ text: await translate(text, LANG_NAME[from] || 'the language it is in', LANG_NAME[to]), from, to, unsure: from === 'fj' || from === 'rtm' || from === 'all' }); }
  catch (e) { throw bad(502, 'Translation is not working right now: ' + e.message); }
}));
// a message in a conversation this person can see
const chatMsg = (req) => {
  const thread = req.params.thread; if (!chatThreadOk(req, thread)) throw bad(404, 'No such conversation');
  const [w, a] = chatWhere(req.user.id, thread, req.user.org);
  const m = db.get(`SELECT * FROM chat_messages WHERE workspace_id=? AND id=? AND ${w}`, req.ws, req.params.id, ...a);
  if (!m) throw bad(404, 'No such message'); return m;
};
app.post('/api/chat/:thread/:id/react', wrap(async (req, res) => {
  const m = chatMsg(req), e = String(req.body.emoji || '');
  if (m.deleted_at || m.kind === 'system') throw bad(400, 'You cannot react to that.');
  if (e && !REACTIONS.includes(e)) throw bad(400, 'Choose 👍 👎 ❤️ 😂 or 🙂');
  let r = {}; try { r = JSON.parse(m.reactions || '{}'); } catch {}
  const had = REACTIONS.find(x => r[x]?.includes(req.user.id));
  for (const x of Object.keys(r)) { r[x] = r[x].filter(id => id !== req.user.id); if (!r[x].length) delete r[x]; }
  if (e && e !== had) (r[e] = r[e] || []).push(req.user.id);   // tapping the same one again takes it off
  db.run('UPDATE chat_messages SET reactions=? WHERE id=?', JSON.stringify(r), m.id); liveChat(req, req.params.thread);
  res.json({ ok: true, reactions: reactOut({ reactions: JSON.stringify(r) }, req.user.id) });
}));
// Only managers delete messages, anyone's, in a conversation they can see. The words are gone for everyone; "deleted by" shows in its place.
app.delete('/api/chat/:thread/:id', wrap(async (req, res) => {
  if (!can.review(req.user)) throw bad(403, 'Only managers can delete messages.');
  const m = chatMsg(req);
  if (m.deleted_at) return res.json({ ok: true });
  const mOrg = m.group_id || m.to_id ? [m.from_id, ...(m.to_id ? [m.to_id] : [])].map(orgOf) : [m.org], keep = mOrg.every(isMat) && archives(req.ws, mOrg[0]);   // V0.22.1
  if (keep) keepCopy(req.ws, mOrg[0], 'message', `${userName(m.from_id)}: ${m.text || (m.media_id ? 'Photo or video' : 'Voice message')}`, [['chat_messages', db.get('SELECT * FROM chat_messages WHERE id=?', m.id)], ...db.all('SELECT * FROM chat_translations WHERE message_id=?', m.id).map(t => ['chat_translations', t])], req.user.name);
  db.run('DELETE FROM chat_translations WHERE message_id=?', m.id);
  db.run("UPDATE chat_messages SET text='', original=NULL, voice_id=NULL, reactions='{}', deleted_by=?, deleted_at=?, media_id=NULL WHERE id=?", req.user.name, new Date().toISOString(), m.id);
  if (m.media_id && !keep) dropMedia(m.media_id);   // V0.21.4: the photo or video goes too
  if (m.voice_id && !keep) try { const v = db.get('SELECT * FROM voice_notes WHERE id=?', m.voice_id); if (v?.file) fs.rmSync(path.join(VOICE, path.basename(v.file)), { force: true }); } catch {}
  db.audit(req.ws, 'chat-delete', m.id, { thread: req.params.thread, from: userName(m.from_id), at: m.at }, req.user.name);
  res.json({ ok: true });
}));
app.get('/api/chat/:thread', (req, res) => {
  const thread = req.params.thread; if (!chatThreadOk(req, thread)) return res.status(404).json({ error: 'No such conversation' });
  const [w, a] = chatWhere(req.user.id, thread, req.user.org), names = chatNames(req.ws);
  const pf = prefsOf(req.user.id, thread);
  const rows = db.all(`SELECT * FROM chat_messages WHERE workspace_id=? AND ${w} AND at>? ORDER BY at DESC LIMIT 100`, req.ws, ...a, pf.cleared_at || '').reverse();
  if (rows.length) markRead(req.user.id, thread, rows[rows.length - 1].at);
  if (pf.marked) setPrefs(req.user.id, thread, { marked: 0 });   // opened: no longer marked unread
  res.json(withRead(rows.map(m => chatOut(m, req.user.id, names)), thread));
});
app.post('/api/chat/:thread', upload.single('audio'), wrap(async (req, res) => {
  const thread = req.params.thread; if (!chatThreadOk(req, thread)) throw bad(404, 'No such conversation');
  let text = String(req.body.text || '').trim(), voiceId = null;
  // V0.12.2: a note spoken on the Notes page and checked in the box comes with the id of its kept recording
  if (!req.file && req.body.voiceId && db.get('SELECT 1 FROM voice_notes WHERE id=? AND owner_id=?', String(req.body.voiceId), req.user.id)) voiceId = String(req.body.voiceId);
  if (req.file) {
    const lang = langOf(req); voiceId = crypto.randomUUID(); const file = `${voiceId}.${audioExt(req.file.mimetype)}`;
    fs.writeFileSync(path.join(VOICE, file), req.file.buffer);
    text = (await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype, filename: file }, lang, req.body.mockTranscript, { names: sttNames(req) })).text || '';
    db.putVoice({ id: voiceId, workspaceId: req.ws, ownerId: req.user.id, file, lang, transcript: text, createdAt: new Date().toISOString() });
    if (!text) text = '(voice message)';
  }
  // V0.21.4: a photo or video (uploaded first with /api/media), with or without words
  const mediaId = req.body.mediaId ? String(req.body.mediaId) : null;
  if (mediaId && !db.get('SELECT 1 FROM media WHERE id=? AND workspace_id=? AND owner_id=?', mediaId, req.ws, req.user.id)) throw bad(400, 'That photo or video was not found. Try again.');
  if (!text && !mediaId) throw bad(400, 'Type or say a message.');
  // V0.14: a translated message keeps what was said (original) and the language it was said in
  const original = req.body.original ? String(req.body.original).slice(0, 2000) : null, fromLang = original && LANGS[req.body.fromLang] ? String(req.body.fromLang) : null;
  // V0.22.2: Matanataki: everyone gets it in their own language. It waits up to 8 seconds for that; a slower translation is put in when it
  // comes, and if translation is not working the message still goes, in the words that were sent.
  const mat = isMat(req.user.org), spokenIn = req.file ? langOf(req) : langOf(req), from = original ? fromLang : LANG_NAME[spokenIn] ? spokenIn : null;
  const tr = translateForReaders(req, thread, text === '(voice message)' ? '' : original || text, from, original ? { en: text } : {});
  let late = false; if (tr.any) await Promise.race([tr.all, new Promise(ok => setTimeout(() => { late = true; ok(); }, Number(process.env.CHAT_TRANSLATE_WAIT) || 8000).unref?.())]);
  const m = postChat(req, thread, { text, voiceId, original, fromLang: mat ? from : fromLang, mediaId, translations: { ...tr.got } });
  if (late) tr.all.then(() => { if (db.get('SELECT 1 FROM chat_messages WHERE id=? AND deleted_at IS NULL', m.id)) { saveTranslations(m.id, tr.got); liveChat(req, thread); } }).catch(() => {});
  res.json(chatOut(m, req.user.id, chatNames(req.ws)));
}));

// ================= V0.21.6: Metrics (the admin only) =================
// Every sign-in (and failed try) is kept with its country and device. While SaDina is open on screen the phone checks in once a
// minute, which gives time in the app, sessions and the parts used. Before this version nothing like that was kept, so the time
// before the first check-in is worked out from what people did (receipts, clock, shifts, chat, notes, Daily Report, the audit log),
// marked "estimated". Country: from the internet address, looked up on this server (geoip-country; GeoLite2 data by MaxMind,
// https://www.maxmind.com). The address itself is kept cut short. Kept for 400 days.
const visitorIp = (req) => String(req.get('x-real-ip') || String(req.get('x-forwarded-for') || '').split(',')[0] || clientIp(req) || '').trim();
const countryOfIp = (ip) => { try { return geoip.lookup(String(ip).replace(/^::ffff:/, ''))?.country || ''; } catch { return ''; } };
function recordLogin(req, user, ok, nameTried, reason = '') {
  try {
    const ip = visitorIp(req);
    db.run('INSERT INTO logins(id,workspace_id,user_id,name_tried,at,ok,country,ip,device,reason) VALUES(?,?,?,?,?,?,?,?,?,?)', crypto.randomUUID(), WS0, user?.id || null, String(nameTried || user?.name || '').slice(0, 80),
      new Date().toISOString(), ok ? 1 : 0, countryOfIp(ip), maskIp(ip), deviceOf(req.get('user-agent')), reason);
  } catch (e) { console.error('metrics login:', e.message); }
}
try { const cut = new Date(Date.now() - 400 * 86400000).toISOString(); db.run('DELETE FROM logins WHERE at<?', cut); db.run('DELETE FROM usage_sessions WHERE last_seen_at<?', cut); } catch {}
const PING_SCREENS = new Set(['home', 'chat', 'notes', 'time', 'receipts', 'daily', 'gmonth', 'vat', 'files', 'account', 'more', 'person', 'people', 'metrics', 'voice']);
app.post('/api/ping', (req, res) => {
  const now = new Date(), nowIso = now.toISOString(), screen = PING_SCREENS.has(req.body?.screen) ? req.body.screen : 'other';
  const device = deviceOf(req.get('user-agent'), !!req.body?.standalone);
  const s = db.get('SELECT * FROM usage_sessions WHERE user_id=? AND device=? ORDER BY last_seen_at DESC LIMIT 1', req.user.id, device);
  const gap = s ? (now - Date.parse(s.last_seen_at)) / 60000 : Infinity;
  if (s && gap <= SESSION_GAP_MIN) {
    if (gap < 0.33) return res.json({ ok: true });   // two tabs open: count once
    const add = Math.min(gap, 2), sc = JSON.parse(s.screens || '{}'); sc[screen] = Math.round(((sc[screen] || 0) + add) * 10) / 10;
    db.run('UPDATE usage_sessions SET last_seen_at=?, minutes=?, screens=? WHERE id=?', nowIso, Math.round((s.minutes + add) * 10) / 10, JSON.stringify(sc), s.id);
  } else {
    const ip = visitorIp(req);
    db.run('INSERT INTO usage_sessions(id,workspace_id,user_id,started_at,last_seen_at,minutes,country,ip,device,screens) VALUES(?,?,?,?,?,?,?,?,?,?)', crypto.randomUUID(), req.ws, req.user.id, nowIso, nowIso, 0, countryOfIp(ip), maskIp(ip), device, JSON.stringify({ [screen]: 0 }));
  }
  res.json({ ok: true });
});
// The time before the first check-in, worked out from what people did. Actions less than 30 minutes apart are one visit:
// from the first to the last, plus 3 minutes. Sign-ins still open are dated from when they run out (30 days, or 180 for a link).
const ACT_GAP = 30 * 60000;
function estimatedUsage(ws, users, from, until) {
  const ids = new Map(users.map(u => [u.id, u])), byName = new Map(users.map(u => [u.name, u.id])), acts = new Map();
  const add = (uid, at, area) => { if (!uid || !ids.has(uid) || !at || at < from || at >= until) return; (acts.get(uid) || acts.set(uid, []).get(uid)).push({ t: Date.parse(at), area }); };
  for (const u of users) for (const e of db.listEntries(ws, { ownerId: u.id })) add(u.id, e.createdAt, e.kind === 'event' ? 'time' : 'receipts');
  for (const r of db.all('SELECT user_id, at FROM clock_events WHERE workspace_id=? AND at>=? AND at<?', ws, from, until)) add(r.user_id, r.at, 'time');
  for (const r of db.all('SELECT user_id, at FROM clock_notes WHERE workspace_id=? AND at>=? AND at<?', ws, from, until)) add(r.user_id, r.at, 'time');
  for (const r of db.all("SELECT from_id, at FROM chat_messages WHERE workspace_id=? AND at>=? AND at<? AND kind<>'system'", ws, from, until)) add(r.from_id, r.at, 'chat');
  for (const r of db.all('SELECT user_id, created_at FROM todos WHERE workspace_id=? AND created_at>=? AND created_at<?', ws, from, until)) add(r.user_id, r.created_at, 'notes');
  for (const r of db.all('SELECT user_id, at FROM notes WHERE workspace_id=? AND at>=? AND at<?', ws, from, until)) add(r.user_id, r.at, 'notes');
  for (const r of db.all('SELECT by_user, at FROM daily_logs WHERE workspace_id=? AND at>=? AND at<?', ws, from, until)) add(byName.get(r.by_user), r.at, 'daily');
  for (const r of db.all('SELECT who, at, action FROM audit WHERE workspace_id=? AND at>=? AND at<?', ws, from, until)) add(byName.get(r.who), r.at, /^(entry|receipt|export-receipts|approve|paid)/.test(r.action) ? 'receipts' : /^(daily|export-general|export-daily)/.test(r.action) ? 'daily' : /^(clock|shift|timesheet|work-note|month)/.test(r.action) ? 'time' : /^(chat|group)/.test(r.action) ? 'chat' : /^(todo|note)/.test(r.action) ? 'notes' : 'more');
  const sessions = [];
  for (const [uid, list] of acts) {
    list.sort((a, b) => a.t - b.t); let cur = null;
    const close = () => { if (!cur) return; const minutes = Math.round(((cur.end - cur.start) / 60000 + 3) * 10) / 10, sc = {}; for (const [k, n] of Object.entries(cur.areas)) sc[k] = Math.round(minutes * n / cur.n * 10) / 10;
      sessions.push({ user_id: uid, started_at: new Date(cur.start).toISOString(), last_seen_at: new Date(cur.end).toISOString(), minutes, country: '', device: '', screens: sc, estimated: true }); cur = null; };
    for (const a of list) { if (cur && a.t - cur.end <= ACT_GAP) { cur.end = a.t; cur.n++; cur.areas[a.area] = (cur.areas[a.area] || 0) + 1; } else { close(); cur = { start: a.t, end: a.t, n: 1, areas: { [a.area]: 1 } }; } }
    close();
  }
  const logins = [];
  for (const s of db.all('SELECT user_id, expires_at FROM sessions')) {
    if (!ids.has(s.user_id)) continue;
    let at = new Date(Date.parse(s.expires_at) - 30 * 86400000); if (at > new Date()) at = new Date(Date.parse(s.expires_at) - 180 * 86400000);
    const iso = at.toISOString(); if (iso >= from && iso < until) logins.push({ user_id: s.user_id, name_tried: ids.get(s.user_id).name, at: iso, ok: 1, country: '', device: '', estimated: true });
  }
  return { sessions, logins };
}
function metricsFor(ws, daysBack) {
  const today = todayStr(), firstDay = isoAddDays(today, -(daysBack - 1)), from = new Date(firstDay + 'T00:00:00').toISOString(), nowIso = new Date().toISOString();
  const users = db.all("SELECT id, name, org, role, active FROM users WHERE workspace_id=? AND removed_at=''", ws);
  const real = db.all('SELECT * FROM usage_sessions WHERE workspace_id=? AND last_seen_at>=?', ws, from);
  const realLogins = db.all('SELECT * FROM logins WHERE workspace_id=? AND at>=? ORDER BY at DESC', ws, from);
  // tracking began with the first check-in or sign-in this version recorded; before that, the estimate
  const began = [db.get('SELECT MIN(started_at) t FROM usage_sessions WHERE workspace_id=?', ws)?.t, db.get('SELECT MIN(at) t FROM logins WHERE workspace_id=?', ws)?.t].filter(Boolean).sort()[0] || nowIso;
  const est = began > from ? estimatedUsage(ws, users, from, began) : { sessions: [], logins: [] };
  const days = []; for (let d = firstDay; d <= today; d = isoAddDays(d, 1)) days.push(d);
  const m = summariseUsage({ users, sessions: [...real, ...est.sessions], logins: [...realLogins, ...est.logins], days, dayOf: localDay, now: nowIso });
  const estMin = new Map(); for (const s of est.sessions) estMin.set(s.user_id, (estMin.get(s.user_id) || 0) + s.minutes);
  for (const p of m.people) p.estimatedMinutes = Math.round(estMin.get(p.id) || 0);
  const names = new Map(users.map(u => [u.id, u.name]));
  return { ...m, period: { days: daysBack, from: firstDay, to: today }, trackingSince: began < nowIso ? began : null, estimatedBefore: est.sessions.length || est.logins.length ? began : null,
    recent: realLogins.slice(0, 60).map(l => ({ at: l.at, name: l.user_id ? names.get(l.user_id) || l.name_tried : l.name_tried, ok: !!l.ok, country: l.country, countryName: countryName(l.country), flag: flagOf(l.country), device: l.device, ip: l.ip, reason: l.reason })) };
}
app.get('/api/metrics', wrap(async (req, res) => {
  if (!isAdmin(req.user)) throw bad(403, 'Metrics are for the admin.');
  const days = [7, 14, 30, 90].includes(+req.query.days) ? +req.query.days : 30;
  res.json(metricsFor(req.ws, days));
}));
app.get('/api/metrics/export', wrap(async (req, res) => {
  if (!isAdmin(req.user)) throw bad(403, 'Metrics are for the admin.');
  const days = [7, 14, 30, 90].includes(+req.query.days) ? +req.query.days : 30, m = metricsFor(req.ws, days), t = m.tiles;
  const hm = (min) => `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m`, when = (iso) => iso ? `${localDay(iso)} ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })}` : '';
  const sheets = [
    { name: 'Overview', layout: 'report', sections: [
      { key: 'm-tiles', type: 'tiles', title: `Last ${days} days`, tiles: [{ label: 'People who used SaDina', value: `${t.activePeople} of ${t.people}` }, { label: 'Time in SaDina', value: hm(t.minutes), note: `${t.sessions} visits, ${t.avgSession} min each` }, { label: 'Sign-ins', value: String(t.signIns), note: `${t.failed} failed` }, { label: 'Countries', value: String(t.countries) }] },
      { key: 'm-countries', type: 'lines', title: 'Countries', lines: m.countries.length ? m.countries.map(c => ({ label: `${c.name}: ${c.people} people, ${c.signIns} sign-ins`, value: hm(c.minutes) })) : [{ label: 'None yet', value: '' }] },
      { key: 'm-note', type: 'lines', title: 'How it is counted', lines: [{ label: 'Time in SaDina: the app open on screen (it checks in once a minute)', value: '' }, ...(m.estimatedBefore ? [{ label: `Before ${localDay(m.estimatedBefore)}: estimated from what people did (no country or device)`, value: '' }] : [])] }] },
    { name: 'People', columns: [C('Name', 22), C('Organisation', 20), C('Role', 12), C('Sign-ins', 9, 'int'), C('Failed', 8, 'int'), C('Visits', 8, 'int'), C('Minutes', 10, 'int'), C('Estimated minutes', 12, 'int'), C('Days used', 9, 'int'), C('Last seen', 17), C('Countries', 18), C('Devices', 30)],
      rows: m.people.map(p => [p.name, p.org, p.role, p.signIns, p.failed, p.sessions, p.minutes, p.estimatedMinutes, p.daysActive, when(p.lastSeen), p.countries.map(c => c.name).join(', '), p.devices.join('; ')]), total: ['Sign-ins', 'Failed', 'Visits', 'Minutes', 'Estimated minutes'] },
    { name: 'By day', columns: [C('Date', 14, 'date'), C('People', 9, 'int'), C('Minutes', 10, 'int'), C('Sign-ins', 9, 'int')], rows: m.days.map(d => [d.day, d.people, d.minutes, d.signIns]), total: ['Minutes', 'Sign-ins'] },
    { name: 'Parts used', columns: [C('Part of SaDina', 22), C('Minutes', 10, 'int'), C('People', 9, 'int')], rows: m.screens.map(s => [s.screen, s.minutes, s.people]), total: ['Minutes'] },
    { name: 'Sign-ins', columns: [C('When', 17), C('Name', 22), C('Result', 10), C('Country', 16), C('Device', 30), C('Address (shortened)', 18)], rows: m.recent.map(l => [when(l.at), l.name, l.ok ? 'Signed in' : 'Failed', l.countryName, l.device, l.ip]) }];
  db.audit(req.ws, 'export-metrics', null, { days }, req.user.name);
  await sendSheets(res, `SaDina metrics ${m.period.from} to ${m.period.to}.xlsx`, { title: 'SaDina metrics', subtitle: `${m.period.from} to ${m.period.to} · made by ${req.user.name}`, sheets }, fmtOf(req));
}));

// ================= V0.21.4: photos and videos in Chat and Notes =================
// Upload first (POST /api/media, one file), then send it in a chat message or add it to a note with its id. Photos are turned the
// right way up and made smaller (2000 pixels, JPEG). Videos are kept as they are, up to 60 MB (about a minute on most phones).
// Who can open one: the person who sent it, anyone who can see the chat message it is in, and anyone who can see the note it is on.
const MEDIA_MAX = 60 * 1024 * 1024, mediaUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MEDIA_MAX } });
const VIDEO_EXT = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'video/3gpp': '3gp', 'video/x-m4v': 'm4v' };
function mediaOut(id) { const r = db.get('SELECT id, kind, size FROM media WHERE id=?', id); return r ? { id: r.id, kind: r.kind, size: r.size } : { id, kind: 'gone' }; }
function dropMedia(id) { const r = db.get('SELECT file FROM media WHERE id=?', id); if (!r) return; db.run('DELETE FROM media WHERE id=?', id); fs.rmSync(path.join(MEDIA, r.file), { force: true }); }
const canSeeMsg = (u, m) => m.from_id === u.id || m.to_id === u.id || (m.group_id ? memberOf(u.id, m.group_id) : (!m.to_id && (m.org || '') === (u.org || '')));
app.post('/api/media', (req, res, next) => mediaUpload.single('file')(req, res, (err) => err ? res.status(413).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'That video is too big (over 60 MB). Send a shorter one.' : err.message }) : next()), wrap(async (req, res) => {
  if (!req.file) throw bad(400, 'Choose a photo or video first.');
  const mime = String(req.file.mimetype || '').toLowerCase(), id = crypto.randomUUID(); let kind, file, buf = req.file.buffer, type = mime;
  if (mime.startsWith('video/') || /\.(mov|mp4|m4v|webm|3gp)$/i.test(req.file.originalname || '')) {
    kind = 'video'; const ext = VIDEO_EXT[mime] || (req.file.originalname || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
    file = `${id}.${ext}`; type = mime.startsWith('video/') ? mime : 'video/mp4';
  } else {
    try { buf = await sharp(await readablePhoto(buf)).rotate().resize(2000, 2000, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer(); } catch { throw bad(400, 'That does not look like a photo or a video.'); }
    kind = 'photo'; file = `${id}.jpg`; type = 'image/jpeg';
  }
  fs.writeFileSync(path.join(MEDIA, file), buf);
  db.run('INSERT INTO media(id,workspace_id,owner_id,kind,file,mime,size,created_at) VALUES(?,?,?,?,?,?,?,?)', id, req.ws, req.user.id, kind, file, type, buf.length, new Date().toISOString());
  db.audit(req.ws, 'media-add', id, { kind, size: buf.length }, req.user.name);
  res.json({ id, kind, size: buf.length });
}));
app.get('/api/media/:id', (req, res) => {
  const r = db.get('SELECT * FROM media WHERE id=? AND workspace_id=?', String(req.params.id), req.ws); if (!r) return res.status(404).end();
  let ok = r.owner_id === req.user.id;
  if (!ok) ok = db.all('SELECT * FROM chat_messages WHERE media_id=?', r.id).some(m => canSeeMsg(req.user, m));
  if (!ok) ok = db.all('SELECT user_id FROM todos WHERE media_id=?', r.id).some(t => inScope(req, t.user_id));
  if (!ok) return res.status(404).end();
  res.set('Cache-Control', 'private, max-age=86400'); res.type(r.mime);
  // V0.21.7: ?dl=1 saves it as a file ("SaDina photo 2026-12-11 14.30.jpg") instead of showing it
  if (req.query.dl) { const d = new Date(r.created_at), p2 = (n) => String(n).padStart(2, '0'); res.attachment(`SaDina ${r.kind} ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}.${p2(d.getMinutes())}.${path.extname(r.file).slice(1) || 'jpg'}`); }
  res.sendFile(path.join(MEDIA, r.file));   // sendFile answers Range requests, which iPhone video needs
});
// A note with a photo or video: a new to-do (the words in the box, or "Photo" / "Video"), or one added to a to-do already there
app.post('/api/todos/media', wrap(async (req, res) => {
  const md = db.get('SELECT * FROM media WHERE id=? AND workspace_id=? AND owner_id=?', String(req.body.mediaId || ''), req.ws, req.user.id); if (!md) throw bad(400, 'That photo or video was not found. Try again.');
  const now = new Date().toISOString(), id = crypto.randomUUID(), text = String(req.body.text || '').trim().slice(0, 300) || (md.kind === 'video' ? 'Video' : 'Photo');
  db.run('INSERT INTO todos(id,workspace_id,user_id,text,category,source,created_at,updated_at,media_id) VALUES(?,?,?,?,?,?,?,?,?)', id, req.ws, req.user.id, text, 'General', 'note', now, now, md.id);
  db.audit(req.ws, 'todo-media', id, { kind: md.kind }, req.user.name);
  res.json(todoOut(db.get('SELECT * FROM todos WHERE id=?', id)));
}));
app.post('/api/todos/:id/media', wrap(async (req, res) => {
  const t = myTodo(req); if (t.user_id !== req.user.id) throw bad(403, 'Only the person whose note it is adds a photo.');
  const mid = req.body.mediaId ? String(req.body.mediaId) : null;
  if (mid && !db.get('SELECT 1 FROM media WHERE id=? AND workspace_id=? AND owner_id=?', mid, req.ws, req.user.id)) throw bad(400, 'That photo or video was not found. Try again.');
  if (t.media_id && t.media_id !== mid && !archives(req.ws, orgOf(t.user_id))) dropMedia(t.media_id);
  db.run('UPDATE todos SET media_id=?, updated_at=? WHERE id=?', mid, new Date().toISOString(), t.id);
  res.json(todoOut(db.get('SELECT * FROM todos WHERE id=?', t.id)));
}));

// ================= V1.0: VAT replay from a Xero sales tax export =================
const runPython = async (args) => {
  let lastErr = null;
  for (const py of [process.env.PYTHON, 'python3', 'python', 'py'].filter(Boolean)) {
    try { return await new Promise((ok, no) => execFile(py, args, { maxBuffer: 64 * 1024 * 1024 }, (err, so, se) => (err ? no(Object.assign(new Error(se || err.message), { code: err.code })) : ok(so)))); }
    catch (e) { lastErr = e; if (e.code !== 'ENOENT') break; }
  }
  throw bad(500, lastErr?.code === 'ENOENT' ? 'Python was not found. Install Python 3 and run: pip install openpyxl' : lastErr?.message || 'Python failed');
};
function csvRows(text) {   // small CSV reader: quotes, commas, new lines inside quotes
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
// V0.12: each organisation has its own VAT replay (its own Xero export and filed returns).
// V0.22.1: Matanataki has no VAT: no screen, no sums, no report. The admin still reaches VAT for the other organisations.
const NO_VAT = 'Matanataki does not use VAT in SaDina.';
app.use(['/api/vat', '/api/export/vat'], (req, res, next) => (isMat(req.user.org) && !(isAdmin(req.user) && req.path === '/sofar') ? res.status(404).json({ error: NO_VAT }) : next()));
const vatKey = (req) => `${req.ws}|${req.user.org || ''}`;
const vatLines = (key) => db.all('SELECT day, dir, tax, net, gross, ref FROM vat_lines WHERE workspace_id=? ORDER BY day', key);
const vatCfg = (req) => { const S = db.getSettings(req.ws), o = (S.vatByOrg || {})[req.user.org || ''] || {}; return { period: o.period || S.vatPeriod || 'quarterly', filed: o.filed || ((req.user.org || '') === ORG0 ? S.vatFiled || {} : {}) }; };
app.post('/api/vat/import', auth.require('approve'), upload.single('file'), wrap(async (req, res) => {
  if (!req.file) throw bad(400, 'Choose the sales tax export file from Xero (CSV or Excel).');
  let rows;
  if (/\.xlsx?$/i.test(req.file.originalname) || /sheet|excel/.test(req.file.mimetype)) {
    const tmp = path.join(DATA, `vat-${Date.now()}.xlsx`); fs.writeFileSync(tmp, req.file.buffer);
    try { rows = JSON.parse(await runPython(['-I', path.join(__dirname, 'export', 'read_table.py'), tmp])); } finally { fs.rmSync(tmp, { force: true }); }
  } else rows = csvRows(req.file.buffer.toString('utf8').replace(/^﻿/, ''));
  let cols = vat.detectColumns(rows);
  if (req.body.map) { try { cols = { ...(cols || { headerRow: 0, headers: rows[0] }), ...JSON.parse(req.body.map) }; } catch {} }
  if (!cols || cols.date < 0 || cols.tax < 0) throw bad(400, 'Could not find a date column and a tax (VAT) column in that file. Export the Sales Tax report with transactions from Xero and try again.', { headers: (rows.find(r => r && r.filter(Boolean).length > 2) || []).slice(0, 20) });
  const { lines, skipped } = vat.toLines(rows, cols);
  if (!lines.length) throw bad(400, 'No rows with a date and a VAT amount were found in that file.');
  db.run('DELETE FROM vat_lines WHERE workspace_id=?', vatKey(req));
  for (const l of lines) db.run('INSERT INTO vat_lines(workspace_id,day,dir,tax,net,gross,ref) VALUES(?,?,?,?,?,?,?)', vatKey(req), l.day, l.dir, l.tax, l.net, l.gross, l.ref);
  const used = Object.fromEntries(['date', 'tax', 'net', 'gross', 'type', 'account', 'ref'].filter(k => cols[k] >= 0).map(k => [k, String(cols.headers?.[cols[k]] ?? '')]));
  db.run('INSERT OR REPLACE INTO vat_imports(workspace_id,at,filename,lines,skipped,by_user,columns) VALUES(?,?,?,?,?,?,?)', vatKey(req), new Date().toISOString(), req.file.originalname, lines.length, skipped, req.user.name, JSON.stringify(used));
  db.audit(req.ws, 'vat-import', null, { file: req.file.originalname, lines: lines.length, skipped }, req.user.name);
  res.json({ lines: lines.length, skipped, sales: lines.filter(l => l.dir === 'out').length, purchases: lines.filter(l => l.dir === 'in').length, columns: used });
}));
app.get('/api/vat', auth.require('approve'), (req, res) => {
  const lines = vatLines(vatKey(req)), imp = db.get('SELECT * FROM vat_imports WHERE workspace_id=?', vatKey(req)), S = db.getSettings(req.ws), vc = vatCfg(req);
  if (!lines.length) return res.json({ empty: true, period: vc.period, org: req.user.org || '' });
  const last = lines[lines.length - 1].day;
  const asOf = /^\d{4}-\d{2}-\d{2}$/.test(req.query.asOf || '') ? req.query.asOf : (todayStr() <= last ? todayStr() : last);   // a replay stands on the last day of the data
  res.json({ ...vat.summary(lines, asOf, vc.period, vc.filed), import: imp ? { ...imp, columns: JSON.parse(imp.columns || '{}') } : null, rate: S.vatRate, org: req.user.org || '' });
});
// Settings for the replay: monthly or quarterly returns, and what was actually filed for each period (to compare).
app.post('/api/vat/settings', auth.require('approve'), wrap(async (req, res) => {
  const S = db.getSettings(req.ws), cur = vatCfg(req), mine = { period: cur.period, filed: { ...cur.filed } };
  if (['monthly', 'quarterly'].includes(req.body.period)) mine.period = req.body.period;
  if (req.body.filed && typeof req.body.filed === 'object')
    for (const [k, v] of Object.entries(req.body.filed)) if (/^\d{4}-(\d{2}|Q[1-4])$/.test(k)) { if (v === '' || v == null) delete mine.filed[k]; else if (Number.isFinite(Number(v))) mine.filed[k] = Number(v); }
  db.setSettings(req.ws, { ...S, vatByOrg: { ...(S.vatByOrg || {}), [req.user.org || '']: mine } }); db.audit(req.ws, 'vat-settings', null, req.body, req.user.name); res.json({ ok: true });
}));

// ================= V0.12: a manager fixes clock times (staff cannot) =================
// Clock times stay exactly as tapped. A manager can move a time, add a missing one (someone forgot to clock out) or remove a wrong one,
// always with a reason. The change is shown on the timesheet, kept in the audit log, and the person is told.
// V0.13: the checks and the saving are shared with "a person asks, a manager says yes" (time requests, below).
function applyClockChanges(req, u, day, reason, changes, quiet = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw bad(400, 'Which day?');
  if (!reason) throw bad(400, 'Give a reason for the change, for example "Forgot to clock out".');
  if (!changes.length) throw bad(400, 'Nothing to change.');
  notLocked(req.ws, u.id, day);   // V0.18 (review 6): hours in a signed-off month stay as they were
  const cur = dayEvents(req.ws, u.id, day), next = cur.map(e => ({ ...e }));
  for (const c of changes) {
    if (c.time != null && !/^\d{2}:\d{2}$/.test(c.time)) throw bad(400, 'Times look like 17:30.');
    if (c.id) { const e = next.find(x => x.id === c.id); if (!e) throw bad(404, 'That clock time is gone. Reload and try again.'); if (c.remove) e._remove = true; else if (c.time) { e._from = e.local; e.local = c.time; } }
    else { if (!CLOCK_KINDS.includes(c.kind) || !c.time) throw bad(400, 'Pick what to add and the time.'); next.push({ id: crypto.randomUUID(), kind: c.kind, local: c.time, _new: true }); }
  }
  const kept = next.filter(e => !e._remove).sort((a, b) => a.local.localeCompare(b.local));
  for (let i = 0; i < kept.length; i++) if (!allowedNext(kept.slice(0, i)).includes(kept[i].kind)) throw bad(400, `That puts the times out of order: ${CLOCK_LABEL[kept[i].kind]} at ${kept[i].local} cannot come there.`);
  const atOf = (t) => new Date(`${day}T${t}:00`).toISOString(), stamp = `Changed by ${req.user.name}: ${reason}`;
  for (const e of next) {
    if (e._remove) db.run('DELETE FROM clock_events WHERE id=? AND user_id=?', e.id, u.id);
    else if (e._new) db.run('INSERT INTO clock_events(id,workspace_id,user_id,day,kind,at,local,by_user,note) VALUES(?,?,?,?,?,?,?,?,?)', e.id, req.ws, u.id, day, e.kind, atOf(e.local), e.local, req.user.name, `Added by ${req.user.name}: ${reason}`);
    else if (e._from && e._from !== e.local) db.run('UPDATE clock_events SET local=?, at=?, note=? WHERE id=?', e.local, atOf(e.local), `${stamp} (was ${e._from})`, e.id);
  }
  db.audit(req.ws, 'clock-override', u.id, { day, reason, changes }, req.user.name);
  if (u.id !== req.user.id && !quiet) db.notify(u.id, `${req.user.name} changed your clock times for ${day}: ${reason}`, 'clock');
  const sm = clockSummary(req.ws, u.id, day); return { day, ...sm, worked: fmtHours(sm.workedMinutes) };
}
const selfFixOk = (u) => ['ceo', 'admin'].includes(u.role);   // the admin and C-suite may fix their own times; other managers ask someone else
const mayFix = (req, u) => { if (!u || !inScope(req, u.id)) throw bad(404, 'No such person'); if (u.id === req.user.id && !selfFixOk(req.user)) throw bad(403, 'Ask another manager or the admin to change your own times.'); };
app.post('/api/clock/override', auth.require('overrideClock'), wrap(async (req, res) => {
  const u = db.get('SELECT * FROM users WHERE workspace_id=? AND id=?', req.ws, String(req.body.userId || '')); mayFix(req, u);
  res.json(applyClockChanges(req, u, String(req.body.day || ''), String(req.body.reason || '').trim(), Array.isArray(req.body.changes) ? req.body.changes : []));
}));

// ================= V0.13: Schedule and Timesheet (review note 10) =================
// Words to a day and two times: "Saturday 8 to 4". Typed, or spoken (the recording is kept). SaDina fills the boxes; nothing is saved yet.
app.post('/api/time/parse', upload.single('audio'), wrap(async (req, res) => {
  let text = String(req.body.text || '').trim(), voiceId = null;
  if (req.file) {
    const lang = langOf(req); voiceId = crypto.randomUUID(); const file = `${voiceId}.${audioExt(req.file.mimetype)}`;
    fs.writeFileSync(path.join(VOICE, file), req.file.buffer);
    text = (await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype, filename: file }, lang, req.body.mockTranscript, { names: sttNames(req) })).text || '';
    db.putVoice({ id: voiceId, workspaceId: req.ws, ownerId: req.user.id, file, lang, transcript: text, createdAt: new Date().toISOString() });
  }
  if (!text) throw bad(400, req.file ? 'I could not hear anything. Please try again.' : 'Say or type the day and the times, for example "Saturday 8 to 4".');
  const past = req.body.for === 'hours';
  // V0.13.2: many shifts in one sentence ("every weekday in December, 9 to 2"). The days come back as a list to check before saving.
  if (!past) {
    let many = readDays(text, todayStr()), times = many ? readTimes(many.rest) || readTimes(text) : null, days = many?.days || null;
    const sounds = /\b(every|each|daily|week ?days?|week ?ends?|mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays|all of|whole|month|weeks)\b/i.test(text);
    if ((!days || !times) && sounds) {   // the quick reader missed some of it: ask the model, which knows more ways of saying it
      try {
        const evs = (await interpret(req, text, langOf(req))).actions.filter(a => a.kind === 'event' && /^\d{4}-\d{2}-\d{2}$/.test(a.date || ''));
        if (!days && evs.length > 1) days = [...new Set(evs.map(e => e.date))].sort().slice(0, 62);
        if (!times && evs[0]?.start && evs[0]?.end) times = { start: evs[0].start, end: evs[0].end };
      } catch {}
    }
    if (days && days.length > 1) return res.json({ transcript: text, voiceId, days, date: days[0], start: times?.start || null, end: times?.end || null, found: !!times, many: true, note: many?.note || null });
    // V0.14: several things at several times ("2 o'clock feed the chickens, 3 o'clock collect the eggs") are separate schedule items
    const plan = await planFrom(req, text);
    if (plan.length > 1) return res.json({ transcript: text, voiceId, plan, date: plan[0].date, found: true });
  }
  const w = readWhen(text, todayStr(), past);
  if (!w.start || !w.end) {   // the quick reader missed: ask the model, which knows more ways of saying it
    try { const ev = (await interpret(req, text, langOf(req))).actions.find(a => a.kind === 'event'); if (ev) { w.start ||= ev.start; w.end ||= ev.end; if (!w.date && ev.date) w.date = ev.date; } } catch {}
  }
  res.json({ transcript: text, voiceId, date: w.date || todayStr(), start: w.start, end: w.end, found: !!(w.start && w.end) });
}));
// V0.14: the plan, quick reader first; if it finds nothing but the words sound like several times, the model has a go.
async function planFrom(req, text) {
  let plan = readPlan(text, todayStr());
  if (plan.length < 2 && (String(text).match(/\b(?:\d{1,2}(?::\d{2})?\s*(?:am|pm)|o'?clock|\bat \d{1,2}\b)/gi) || []).length >= 2) {
    try { const evs = (await interpret(req, text, langOf(req))).actions.filter(a => a.kind === 'event' && a.start && a.title);
      if (evs.length > 1) plan = evs.map(e => ({ date: e.date, start: e.start, end: e.end && e.end > e.start ? e.end : null, title: e.title })); } catch {}
  }
  return plan.slice(0, 20).map(p => ({ ...p, end: p.end || `${pad(Math.min(23, +p.start.slice(0, 2) + 1))}:${p.start.slice(3)}` }));
}
// Save the plan in one go (the person checked the list and tapped Save, or said yes once). Items go on their own schedule as To-do.
app.post('/api/schedule/plan', wrap(async (req, res) => {
  const items = (Array.isArray(req.body.items) ? req.body.items : []).slice(0, 20);
  if (!items.length) throw bad(400, 'Nothing to save.');
  for (const it of items) if (!/^\d{4}-\d{2}-\d{2}$/.test(it.date || '') || !/^\d{2}:\d{2}$/.test(it.start || '') || !String(it.title || '').trim()) throw bad(400, 'Each item needs a day, a time and what it is.');
  const voiceId = req.body.voiceId && db.get('SELECT 1 FROM voice_notes WHERE id=? AND owner_id=?', String(req.body.voiceId), req.user.id) ? String(req.body.voiceId) : null;
  const saved = items.map((it, k) => createEntry(req.ws, req.user, { kind: 'event', clientId: req.body.clientId ? `${req.body.clientId}-${k}` : crypto.randomUUID(), date: it.date, start: it.start,
    end: /^\d{2}:\d{2}$/.test(it.end || '') && it.end > it.start ? it.end : `${pad(Math.min(23, +it.start.slice(0, 2) + 1))}:${it.start.slice(3)}`, title: String(it.title).trim().slice(0, 120), category: 'To-do', voiceId, via: 'plan' }));
  db.audit(req.ws, 'plan-add', null, { items: saved.length, day: items[0].date }, req.user.name);
  res.json({ added: saved.filter(e => !e.duplicate).length, items: saved });
}));
// Change or remove a shift: the person's own, or (a manager) someone's in their organisation.
const shiftFor = (req) => { const e = db.getEntry(req.ws, req.params.id); if (!e || e.kind !== 'event' || e.category !== 'Shift' || !visible(req, e)) throw bad(404, 'No such shift');
  if (e.ownerId !== req.user.id && !can.review(req.user)) throw bad(403, 'Only a manager can change someone else\'s shifts.'); return e; };
app.patch('/api/shifts/:id', wrap(async (req, res) => {
  const e = shiftFor(req), date = req.body.date ?? e.date, start = req.body.start ?? e.start, end = req.body.end ?? e.end;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) throw bad(400, 'Give a date, a start and an end time.');
  if (end <= start) throw bad(400, 'The shift must end after it starts.');
  const brk = 'break_start' in req.body ? { break_start: req.body.break_start, break_min: req.body.break_min } : { break_start: e.break_start, break_min: e.break_min };
  const was = { date: e.date, start: e.start, end: e.end }, wasBrk = `${e.break_start || ''}/${e.break_min || ''}`, wasOk = e.confirmed, wasPlan = e.plan || '', mat = isMat(orgOf(e.ownerId)); delete e.break_start; delete e.break_min; Object.assign(e, clean('event', { ...e, date, start, end, ...brk }, todayStr()));
  e.confirmed = e.ownerId !== req.user.id ? { by: req.user.name, at: new Date().toISOString() } : null;   // V0.17.3: a manager's change is confirmed; the person's own waits again
  // V0.22.4: writing in the work only leaves the times confirmed, and people are told about real changes only
  if (mat && 'plan' in req.body) e.plan = cleanPlan(req.body.plan);
  const sameTimes = was.date === date && was.start === start && was.end === end && wasBrk === `${e.break_start || ''}/${e.break_min || ''}`, newPlan = (e.plan || '') !== wasPlan;
  if (mat && sameTimes && e.ownerId === req.user.id) e.confirmed = wasOk;
  refreshFlags(req.ws, e); db.saveEntry(e);
  db.audit(req.ws, 'shift-change', e.id, { for: userName(e.ownerId), was, now: { date, start, end }, ...(newPlan ? { plan: e.plan } : {}) }, req.user.name);
  if (mat && sameTimes) { if (newPlan && e.plan && e.ownerId !== req.user.id) db.notify(e.ownerId, `${req.user.name} wrote what you will be working on for ${date}: ${e.plan}`, 'clock'); }
  else if (e.ownerId !== req.user.id) db.notify(e.ownerId, `${req.user.name} changed your shift on ${was.date} to ${date} ${start}–${end}.`, 'clock');
  res.json(decorate(e));
}));
// V0.17.3: a manager confirms someone's shifts (one, or every shift in a week). The person then sees ✓ instead of ⏳ on those days.
app.post('/api/shifts/confirm', auth.require('review'), wrap(async (req, res) => {
  const uid = String(req.body.user || ''), from = String(req.body.from || ''), to = String(req.body.to || ''), ids = new Set(Array.isArray(req.body.ids) ? req.body.ids.map(String) : []);
  if (!inScope(req, uid)) throw bad(404, 'No such person');
  if (uid === req.user.id && !['ceo', 'admin'].includes(req.user.role)) throw bad(403, 'Someone else confirms your own schedule.');
  const all = db.listEntries(req.ws, { ownerId: uid, kind: 'event' }).filter(e => e.category === 'Shift' && (ids.size ? ids.has(e.id) : /^\d{4}-\d{2}-\d{2}$/.test(from) && e.date >= from && e.date <= (to || from)));
  const on = req.body.undo ? null : { by: req.user.name, at: new Date().toISOString() };
  for (const e of all) { e.confirmed = on; db.saveEntry(e); }
  db.audit(req.ws, on ? 'shift-confirm' : 'shift-unconfirm', uid, { n: all.length, from, to }, req.user.name);
  if (all.length && on) db.notify(uid, `${req.user.name} confirmed your schedule${from ? ` for the week of ${new Date(from + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}` : ''}.`, 'clock');
  res.json({ confirmed: all.length });
}));
app.delete('/api/shifts/:id', wrap(async (req, res) => {
  const e = shiftFor(req); dropEntry(req.ws, e, req.user.name);
  db.audit(req.ws, 'shift-remove', e.id, { for: userName(e.ownerId), date: e.date, start: e.start, end: e.end }, req.user.name);
  if (e.ownerId !== req.user.id) db.notify(e.ownerId, `${req.user.name} removed your shift on ${e.date} (${e.start}–${e.end}).`, 'clock');
  res.json({ ok: true });
}));
// Hours: clock times still stay exactly as tapped (V0.12). A person who forgot to clock in or out, or tapped late, asks for their hours
// to be added or changed; a manager says yes (the change is made, with the reason, as a manager fix) or no. The person is told either way.
const reqOut = (r) => ({ id: r.id, userId: r.user_id, name: userName(r.user_id), day: r.day, start: r.start, end: r.end, note: r.note, status: r.status, createdAt: r.created_at, decidedBy: r.decided_by, decidedAt: r.decided_at, voiceId: r.voice_id });
// V0.22 (review 0.22): one place that files a request for hours, used by Add hours and by Copy.
function fileHoursRequest(req, day, start, end, note, voiceId, tell = true) {
  db.run("UPDATE time_requests SET status='replaced', decided_at=? WHERE user_id=? AND day=? AND status='open'", new Date().toISOString(), req.user.id, day);
  const id = crypto.randomUUID();
  db.run('INSERT INTO time_requests(id,workspace_id,user_id,day,start,end,note,created_at,voice_id) VALUES(?,?,?,?,?,?,?,?,?)', id, req.ws, req.user.id, day, start, end, note, new Date().toISOString(), voiceId);
  db.audit(req.ws, 'time-request', id, { day, start, end, note }, req.user.name);
  if (tell) tellManagers(req, `${req.user.name} asked for their hours on ${day} to be ${start}–${end}${note ? ': ' + note : ''}. Check it in Schedules and timesheets.`);
  return db.get('SELECT * FROM time_requests WHERE id=?', id);
}
const tellManagers = (req, msg) => { const theirs = !isMat(req.user.org) && !!db.get("SELECT 1 FROM users WHERE workspace_id=? AND active=1 AND role IN ('manager','ceo') AND org=? AND id<>?", req.ws, req.user.org || '', req.user.id);   // V0.22.1: they have a manager, so Matanataki's admin is not told
  for (const m of db.all("SELECT id, role, org FROM users WHERE workspace_id=? AND active=1 AND role IN ('bookkeeper','manager','ceo','admin') AND (org=? OR role='admin') AND id<>?", req.ws, req.user.org || '', req.user.id)) if (!(theirs && matAdmin(m))) db.notify(m.id, msg, 'clock'); };
app.post('/api/time/requests', wrap(async (req, res) => {
  const day = String(req.body.day || ''), start = String(req.body.start || ''), end = String(req.body.end || ''), note = String(req.body.note || '').trim().slice(0, 300);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) throw bad(400, 'Give the day, when you started and when you finished.');
  if (end <= start) throw bad(400, 'The finish time must be after the start.');
  if (day > todayStr()) throw bad(400, 'Hours are for days that have happened. Add a shift for a day to come.');
  const voiceId = req.body.voiceId && db.get('SELECT 1 FROM voice_notes WHERE id=? AND owner_id=?', String(req.body.voiceId), req.user.id) ? String(req.body.voiceId) : null;
  res.json(reqOut(fileHoursRequest(req, day, start, end, note, voiceId)));
}));
// V0.22 (review 0.22): timesheets work like schedules. Copy a day's hours to other days, or a week's hours to other weeks. Only days that
// have happened, and never over real clock taps (those days are left alone and named). The copies wait for a manager's tick, like typed hours;
// the admin and C-suite, who may fix their own times, get theirs saved straight away.
const isoAddS = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
const hoursOn = (ws, uid, day) => {
  const ev = dayEvents(ws, uid, day), first = ev.find(e => e.kind === 'in'), last = [...ev].reverse().find(e => e.kind === 'out');
  if (first && last && last.local > first.local) return { start: first.local, end: last.local };
  const r = db.get("SELECT start, end FROM time_requests WHERE workspace_id=? AND user_id=? AND day=? AND status IN ('open','accepted') ORDER BY created_at DESC LIMIT 1", ws, uid, day);
  return r ? { start: r.start, end: r.end } : null;
};
app.post('/api/time/requests/copy', wrap(async (req, res) => {
  const week = req.body.source === 'week', src = String(req.body.date || ''), ok = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x);
  const targets = [...new Set((Array.isArray(req.body.targets) ? req.body.targets : []).map(String).filter(ok))].filter(t => t !== src).slice(0, 12);
  if (!ok(src)) throw bad(400, 'Which day to copy from?');
  if (!targets.length) throw bad(400, 'Choose where to copy to.');
  const pairs = [];   // [from day, to day]
  for (const t of targets) for (let i = 0; i < (week ? 7 : 1); i++) pairs.push([isoAddS(src, i), isoAddS(t, i)]);
  const today = todayStr(), added = [], skipped = [], self = selfFixOk(req.user);
  let any = false;
  for (const [from, to] of pairs) {
    const h = hoursOn(req.ws, req.user.id, from); if (!h) continue; any = true;
    if (to > today) { skipped.push({ day: to, why: 'not yet' }); continue; }
    if (dayEvents(req.ws, req.user.id, to).length) { skipped.push({ day: to, why: 'clocked' }); continue; }
    if (monthLocked(req.ws, req.user.id, to)) { skipped.push({ day: to, why: 'signed off' }); continue; }
    const r = fileHoursRequest(req, to, h.start, h.end, `Copied from ${new Date(from + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}`, null, false);
    if (self) approveHours(req, r); added.push({ day: to, start: h.start, end: h.end });
  }
  if (!any) throw bad(400, week ? 'There are no hours that week to copy.' : 'There are no hours that day to copy.');
  db.audit(req.ws, 'hours-copy', req.user.id, { from: src, week, targets, added: added.length, skipped: skipped.length }, req.user.name);
  if (added.length && !self) tellManagers(req, `${req.user.name} copied hours to ${added.length} day${added.length === 1 ? '' : 's'}. Tick them in Schedules and timesheets.`);
  res.json({ added: added.length, saved: self, days: added, skipped });
}));
app.get('/api/time/requests', wrap(async (req, res) => {
  if (req.query.scope === 'team') { if (!can.overrideClock(req.user)) throw bad(403, 'Only a manager can see these.'); const ids = scopeIds(req);
    return res.json(db.all("SELECT * FROM time_requests WHERE workspace_id=? AND status='open' ORDER BY day, created_at", req.ws).filter(r => ids.has(r.user_id) && !(r.user_id === req.user.id && !selfFixOk(req.user))).map(reqOut)); }
  res.json(db.all("SELECT * FROM time_requests WHERE workspace_id=? AND user_id=? AND status<>'replaced' ORDER BY created_at DESC LIMIT 30", req.ws, req.user.id).map(reqOut));
}));
// Yes to a request: the change is made as a manager fix, with the person's reason.
function approveHours(req, r) {
  const u = db.get('SELECT * FROM users WHERE id=?', r.user_id);
  const ev = dayEvents(req.ws, u.id, r.day), first = ev.find(e => e.kind === 'in'), last = [...ev].reverse().find(e => e.kind === 'out'), changes = [];
  if (first) { if (first.local !== r.start) changes.push({ id: first.id, time: r.start }); } else changes.push({ kind: 'in', time: r.start });
  if (last) { if (last.local !== r.end) changes.push({ id: last.id, time: r.end }); } else changes.push({ kind: 'out', time: r.end });
  const why = `asked by ${u.name}${r.note ? ': ' + r.note : ''}`;
  const out = changes.length ? applyClockChanges(req, u, r.day, why, changes, true) : null;
  db.run("UPDATE time_requests SET status='accepted', decided_by=?, decided_at=? WHERE id=?", req.user.name, new Date().toISOString(), r.id);
  db.audit(req.ws, 'time-request-accept', r.id, { day: r.day, for: u.name }, req.user.name);
  return out;
}
app.post('/api/time/requests/:id/decide', auth.require('overrideClock'), wrap(async (req, res) => {
  const r = db.get("SELECT * FROM time_requests WHERE workspace_id=? AND id=?", req.ws, req.params.id); if (!r) throw bad(404, 'No such request');
  if (r.status !== 'open') throw bad(409, 'Someone has already answered this one.');
  const u = db.get('SELECT * FROM users WHERE id=?', r.user_id); mayFix(req, u);
  if (req.body.accept) {
    const out = approveHours(req, r);
    if (u.id !== req.user.id) db.notify(u.id, `${req.user.name} ticked your hours on ${r.day}: ${r.start}–${r.end}.`, 'clock');
    return res.json({ ok: true, status: 'accepted', ...(out ? { worked: out.worked } : {}) });
  }
  db.run("UPDATE time_requests SET status='declined', decided_by=?, decided_at=? WHERE id=?", req.user.name, new Date().toISOString(), r.id);
  db.audit(req.ws, 'time-request-decline', r.id, { day: r.day, for: u.name }, req.user.name);
  if (u.id !== req.user.id) db.notify(u.id, `${req.user.name} said no to changing your hours on ${r.day}${req.body.note ? ': ' + String(req.body.note).slice(0, 200) : '.'}`, 'clock');
  res.json({ ok: true, status: 'declined' });
}));
// V0.22 (review 0.22): tick many at once (a person's whole week, or everything waiting). One message to each person, not one per day.
app.post('/api/time/requests/approve', auth.require('overrideClock'), wrap(async (req, res) => {
  const ids = [...new Set((Array.isArray(req.body.ids) ? req.body.ids : []).map(String))].slice(0, 200);
  if (!ids.length) throw bad(400, 'Nothing to tick.');
  const done = [], skipped = [], told = new Map();
  for (const id of ids) {
    const r = db.get("SELECT * FROM time_requests WHERE workspace_id=? AND id=?", req.ws, id);
    if (!r || r.status !== 'open') { skipped.push({ id, why: 'already answered' }); continue; }
    const u = db.get('SELECT * FROM users WHERE id=?', r.user_id);
    try { mayFix(req, u); approveHours(req, r); done.push(r.id); if (u.id !== req.user.id) told.set(u.id, (told.get(u.id) || 0) + 1); }
    catch (e) { skipped.push({ id, why: e.message }); }
  }
  for (const [uid, n] of told) db.notify(uid, `${req.user.name} ticked your hours on ${n} day${n === 1 ? '' : 's'}.`, 'clock');
  res.json({ approved: done.length, skipped });
}));

// ================= V0.12: roles =================
const BUILT_IN = new Set(DEFAULT_ROLES.slice(0, 5).map(([n]) => n.toLowerCase()));
app.get('/api/roles', (req, res) => res.json(rolesFor(req).map(r => ({ ...r, builtIn: BUILT_IN.has(r.name.toLowerCase()), people: db.all("SELECT org FROM users WHERE workspace_id=? AND removed_at='' AND (lower(role_label)=lower(?) OR (role_label='' AND role=? AND ?))", req.ws, r.name, r.base, BUILT_IN.has(r.name.toLowerCase()) ? 1 : 0).filter(u => isAdmin(req.user) || isMat(u.org) === isMat(req.user.org)).length }))));
app.post('/api/roles', auth.require('editPeople'), wrap(async (req, res) => {
  const name = String(req.body.name || '').trim().replace(/\s+/g, ' '), base = String(req.body.base || 'worker');
  if (!name || name.length > 40) throw bad(400, 'Give the role a name.');
  if (!['worker', 'bookkeeper', 'manager', 'ceo'].includes(base)) throw bad(400, 'Pick what the role can do.');
  if (db.get('SELECT 1 FROM roles WHERE workspace_id=? AND lower(name)=lower(?)', req.ws, name)) throw bad(409, 'That role already exists.');
  db.run('INSERT INTO roles(workspace_id,name,base) VALUES(?,?,?)', req.ws, name, base);
  db.audit(req.ws, 'role-add', name, { base }, req.user.name); res.json({ name, base });
}));
app.patch('/api/roles/:name', auth.require('editPeople'), wrap(async (req, res) => {
  const r = db.get('SELECT * FROM roles WHERE workspace_id=? AND lower(name)=lower(?)', req.ws, req.params.name); if (!r) throw bad(404, 'No such role');
  if (BUILT_IN.has(r.name.toLowerCase())) throw bad(409, 'The five main roles cannot be changed.');
  if (roleAcross(req, r.name).theirs) throw bad(403, 'Only the admin can change this role.');   // V0.22.1
  const name = String(req.body.name ?? r.name).trim().replace(/\s+/g, ' '), base = String(req.body.base ?? r.base);
  if (!name || !['worker', 'bookkeeper', 'manager', 'ceo'].includes(base)) throw bad(400, 'Bad value');
  if (name.toLowerCase() !== r.name.toLowerCase() && db.get('SELECT 1 FROM roles WHERE workspace_id=? AND lower(name)=lower(?)', req.ws, name)) throw bad(409, 'That role already exists.');
  db.run('UPDATE roles SET name=?, base=? WHERE workspace_id=? AND name=?', name, base, req.ws, r.name);
  db.run('UPDATE users SET role_label=?, role=? WHERE workspace_id=? AND lower(role_label)=lower(?)', name, base, req.ws, r.name);
  db.audit(req.ws, 'role-edit', r.name, { name, base }, req.user.name); res.json({ name, base });
}));
app.delete('/api/roles/:name', auth.require('editPeople'), wrap(async (req, res) => {
  const r = db.get('SELECT * FROM roles WHERE workspace_id=? AND lower(name)=lower(?)', req.ws, req.params.name); if (!r) throw bad(404, 'No such role');
  if (BUILT_IN.has(r.name.toLowerCase())) throw bad(409, 'The five main roles cannot be removed.');
  if (roleAcross(req, r.name).theirs) throw bad(403, 'Only the admin can change this role.');   // V0.22.1
  if (db.get('SELECT 1 FROM users WHERE workspace_id=? AND removed_at=\'\' AND lower(role_label)=lower(?)', req.ws, r.name)) throw bad(409, 'Someone still has this role. Change their role first.');
  db.run('DELETE FROM roles WHERE workspace_id=? AND name=?', req.ws, r.name); db.audit(req.ws, 'role-remove', r.name, {}, req.user.name); res.json({ ok: true });
}));

// ================= V0.12: notes become action items (a to-do list) =================
// Each note is kept as written, and SaDina's AI turns it into short to-do items with a category it picks itself.
// A star puts an item on the main action list (shown with the week's schedule). Similar items are grouped so the list stays short.
const todoOut = (t) => ({ ...(t.media_id ? { media: mediaOut(t.media_id) } : {}), id: t.id, text: t.text, category: t.category, starred: !!t.starred, status: t.status, groupId: t.group_id, source: t.source, eventId: t.event_id, createdAt: t.created_at, noteId: t.note_id, userId: t.user_id });
const openTodos = (ws, uid) => db.all("SELECT * FROM todos WHERE workspace_id=? AND user_id=? AND status='open' ORDER BY created_at DESC LIMIT 60", ws, uid);
async function addTodos(req, uid, text, noteId, source) {
  const open = openTodos(req.ws, uid), cats = [...new Set(db.all('SELECT category FROM todos WHERE workspace_id=? AND user_id=?', req.ws, uid).map(r => r.category))].slice(0, 20);
  // V0.12.2: a note always lands on the list. If the AI finds no action in it (or cannot be reached), the note itself becomes the item.
  let items = [];
  try { items = await extractActions(text, { open: open.map(o => ({ id: o.id, text: o.text })), categories: cats }); } catch (e) { console.error('to-do AI:', e.message); }
  if (!items.length && text.trim()) items = [{ text: text.trim().slice(0, 300), category: 'General', same_as: null }];
  const now = new Date().toISOString(), out = [];
  for (const it of items) {
    // V0.13.2: every note is its own line. If it looks like an older item, the app asks "Add to that, or new item?" (similar).
    const same = open.find(o => o.id === it.same_as) || similarTo(it.text, open), main = same ? open.find(o => o.id === (same.group_id || same.id)) || same : null;
    const t = { id: crypto.randomUUID(), text: it.text, category: same && !cats.includes(it.category) ? same.category : it.category };
    db.run('INSERT INTO todos(id,workspace_id,user_id,note_id,text,category,group_id,source,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)', t.id, req.ws, uid, noteId, t.text, t.category, null, source, now, now);
    out.push({ ...todoOut(db.get('SELECT * FROM todos WHERE id=?', t.id)), ...(main ? { similar: { id: main.id, text: main.text } } : {}) });
    open.unshift(db.get('SELECT * FROM todos WHERE id=?', t.id));
  }
  return out;
}
app.post('/api/notes', upload.single('audio'), wrap(async (req, res) => {
  let text = String(req.body.text || '').trim(), voiceId = null;
  // V0.12.2: a note spoken on the Notes page and checked in the box comes with the id of its kept recording
  if (!req.file && req.body.voiceId && db.get('SELECT 1 FROM voice_notes WHERE id=? AND owner_id=?', String(req.body.voiceId), req.user.id)) voiceId = String(req.body.voiceId);
  if (req.file) {
    const lang = langOf(req); voiceId = crypto.randomUUID(); const file = `${voiceId}.${audioExt(req.file.mimetype)}`;
    fs.writeFileSync(path.join(VOICE, file), req.file.buffer);
    text = (await transcribe({ buffer: req.file.buffer, mime: req.file.mimetype, filename: file }, lang, req.body.mockTranscript, { names: sttNames(req) })).text || '';
    db.putVoice({ id: voiceId, workspaceId: req.ws, ownerId: req.user.id, file, lang, transcript: text, createdAt: new Date().toISOString() });
  }
  if (!text) throw bad(400, req.file ? 'I could not hear anything. Please try again.' : 'Say or type a note first.');
  const cmd = commandIn(req, text); if (cmd) return res.json({ transcript: text, items: [], command: { ...cmd, voiceId } });
  const id = crypto.randomUUID();
  db.run('INSERT INTO notes(id,workspace_id,user_id,text,voice_id,at) VALUES(?,?,?,?,?,?)', id, req.ws, req.user.id, text.slice(0, 2000), voiceId, new Date().toISOString());
  const items = await addTodos(req, req.user.id, text, id, 'note');
  db.audit(req.ws, 'note', id, { items: items.length, voice: !!voiceId }, req.user.name);
  res.json({ note: { id, text, voiceId }, items });
}));
const todoOwner = (req) => { const uid = String(req.query.user || req.user.id); if (!inScope(req, uid)) throw bad(404, 'No such person'); return uid; };
// V0.20.4 (review 0.20.3): a done (crossed-out) note goes for good: deleted by the person or their manager or the admin, or by itself
// 30 days after it was done. A note not done yet is deleted (or cleared) only by the person it belongs to. Each delete is in the audit log.
const DONE_KEEP_DAYS = 30;
function tidyDone(ws) {
  const old = db.all("SELECT id, user_id, text FROM todos WHERE workspace_id=? AND status='done' AND updated_at<?", ws, new Date(Date.now() - DONE_KEEP_DAYS * 86400000).toISOString());
  if (!old.length) return 0;
  for (const t of old) { const org = orgOf(t.user_id); if (archives(ws, org)) keepCopy(ws, org, 'note', `${userName(t.user_id)}: ${t.text}`, [['todos', db.get('SELECT * FROM todos WHERE id=?', t.id)]], 'SaDina');
    db.run('UPDATE todos SET group_id=NULL WHERE group_id=?', t.id); db.run('DELETE FROM todos WHERE id=?', t.id); }
  db.audit(ws, 'todo-tidy', null, { deleted: old.length, days: DONE_KEEP_DAYS }, 'SaDina');
  return old.length;
}
app.get('/api/todos', wrap(async (req, res) => {
  tidyDone(req.ws);
  const uid = todoOwner(req), since = new Date(Date.now() - 14 * 86400000).toISOString();
  const rows = db.all("SELECT * FROM todos WHERE workspace_id=? AND user_id=? AND (status='open' OR (status='done' AND updated_at>?)) ORDER BY created_at", req.ws, uid, since);
  res.json({ items: rows.map(todoOut), reviewedAt: db.get('SELECT notes_reviewed_at r FROM users WHERE id=?', uid).r || '' });
}));
const myTodo = (req) => { const t = db.get('SELECT * FROM todos WHERE workspace_id=? AND id=?', req.ws, req.params.id); if (!t || !inScope(req, t.user_id)) throw bad(404, 'Not found'); return t; };
app.patch('/api/todos/:id', wrap(async (req, res) => {
  const t = myTodo(req), b = req.body;
  if (b.status === 'cleared' && t.user_id !== req.user.id && t.status === 'open') throw bad(403, `Only ${userName(t.user_id)} can take off a note that is not done yet.`);   // V0.20.4
  const next = { starred: b.starred === undefined ? t.starred : b.starred ? 1 : 0, status: ['open', 'done', 'cleared'].includes(b.status) ? b.status : t.status,
    text: b.text === undefined ? t.text : String(b.text).trim().slice(0, 300) || t.text, category: b.category === undefined ? t.category : String(b.category).trim().slice(0, 40) || t.category };
  // V0.13.2: "Add to that" puts this item under an older one of the same person (groupId), or takes it out again (groupId null).
  let group = t.group_id;
  if (b.groupId !== undefined) {
    const g = b.groupId ? db.get("SELECT * FROM todos WHERE workspace_id=? AND id=? AND user_id=? AND status='open'", req.ws, String(b.groupId), t.user_id) : null;
    if (b.groupId && (!g || g.id === t.id)) throw bad(400, 'That item is not on the list.');
    group = g ? g.group_id || g.id : null; if (g) next.category = g.category;
  }
  db.run('UPDATE todos SET starred=?, status=?, text=?, category=?, group_id=?, updated_at=? WHERE id=?', next.starred, next.status, next.text, next.category, group, new Date().toISOString(), t.id);
  // finishing or clearing the main item of a group does the same to the similar ones grouped under it
  if (next.status !== 'open' && next.status !== t.status) db.run("UPDATE todos SET status=?, updated_at=? WHERE group_id=? AND status='open'", next.status, new Date().toISOString(), t.id);
  db.audit(req.ws, 'todo', t.id, b, req.user.name); res.json(todoOut(db.get('SELECT * FROM todos WHERE id=?', t.id)));
}));
app.delete('/api/todos/:id', wrap(async (req, res) => {
  const t = myTodo(req), own = t.user_id === req.user.id;
  if (!own && !can.review(req.user)) throw bad(403, 'Only a manager can delete someone else\'s notes.');
  if (!own && t.status === 'open') throw bad(403, `Only ${userName(t.user_id)} can delete a note that is not done yet.`);
  const tOrg = orgOf(t.user_id), keep = archives(req.ws, tOrg); if (keep) keepCopy(req.ws, tOrg, 'note', `${userName(t.user_id)}: ${t.text}`, [['todos', db.get('SELECT * FROM todos WHERE id=?', t.id)]], req.user.name);   // V0.22.1
  db.run('UPDATE todos SET group_id=NULL WHERE group_id=?', t.id); db.run('DELETE FROM todos WHERE id=?', t.id); if (t.media_id && !keep) dropMedia(t.media_id);
  db.audit(req.ws, 'todo-delete', t.id, { for: userName(t.user_id), text: t.text.slice(0, 120), status: t.status }, req.user.name);
  res.json({ ok: true });
}));
app.post('/api/todos/:id/schedule', wrap(async (req, res) => {   // put a to-do on a day of the weekly schedule
  const t = myTodo(req), owner = db.get('SELECT * FROM users WHERE id=?', t.user_id);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(req.body.date || '')) throw bad(400, 'Pick a day.');
  const start = /^\d{2}:\d{2}$/.test(req.body.start || '') ? req.body.start : '09:00', end = /^\d{2}:\d{2}$/.test(req.body.end || '') && req.body.end > start ? req.body.end : `${pad(Math.min(23, +start.slice(0, 2) + 1))}:${start.slice(3)}`;
  const e = createEntry(req.ws, owner, { kind: 'event', clientId: 'todo-' + t.id + '-' + req.body.date, date: req.body.date, start, end, title: t.text, category: 'To-do', via: 'todo' });
  db.run('UPDATE todos SET event_id=?, starred=1, updated_at=? WHERE id=?', e.id, new Date().toISOString(), t.id);
  res.json({ ok: true, event: e });
}));
app.post('/api/todos/reviewed', wrap(async (req, res) => { const uid = String(req.body.user || req.user.id); if (!inScope(req, uid)) throw bad(404, 'No such person'); db.run('UPDATE users SET notes_reviewed_at=? WHERE id=?', new Date().toISOString(), uid); res.json({ ok: true }); }));
// Upload a to-do or action list (Excel, CSV or plain text): one item per row. A "Category" column is used if there is one; otherwise SaDina picks.
app.post('/api/todos/upload', upload.single('file'), wrap(async (req, res) => {
  if (!req.file) throw bad(400, 'Choose a file: Excel, CSV or a text list.');
  let rows;
  if (/\.xlsx?$/i.test(req.file.originalname) || /sheet|excel/.test(req.file.mimetype)) {
    const tmp = path.join(DATA, `todo-${Date.now()}.xlsx`); fs.writeFileSync(tmp, req.file.buffer);
    try { rows = JSON.parse(await runPython(['-I', path.join(__dirname, 'export', 'read_table.py'), tmp])); } finally { fs.rmSync(tmp, { force: true }); }
  } else if (/\.csv$/i.test(req.file.originalname) || /csv/.test(req.file.mimetype)) rows = csvRows(req.file.buffer.toString('utf8').replace(/^﻿/, ''));
  else rows = req.file.buffer.toString('utf8').split(/\r?\n/).map(l => [l.replace(/^\s*(?:[-*•]|\d+[.)]|\[ ?\])\s*/, '')]);
  rows = rows.map(r => (r || []).map(c => String(c ?? '').trim())).filter(r => r.some(Boolean));
  if (!rows.length) throw bad(400, 'That file is empty.');
  const head = rows[0].map(h => h.toLowerCase()), itemCol = head.findIndex(h => /^(item|action|task|to ?-?do|note|description|what)/.test(h)), catCol = head.findIndex(h => /^(category|type|area|group)/.test(h));
  const body = itemCol >= 0 || catCol >= 0 ? rows.slice(1) : rows, col = itemCol >= 0 ? itemCol : Math.max(0, body[0]?.findIndex(Boolean) ?? 0);
  const lines = body.map(r => ({ text: r[col], cat: catCol >= 0 ? r[catCol] : '' })).filter(l => l.text).slice(0, 200);
  if (!lines.length) throw bad(400, 'No items found in that file.');
  const now = new Date().toISOString(); let added = 0;
  if (lines.every(l => l.cat)) for (const l of lines) { db.run('INSERT INTO todos(id,workspace_id,user_id,text,category,source,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)', crypto.randomUUID(), req.ws, req.user.id, l.text.slice(0, 300), l.cat.slice(0, 40), 'upload', now, now); added++; }
  else for (let i = 0; i < lines.length; i += 40) added += (await addTodos(req, req.user.id, lines.slice(i, i + 40).map(l => l.text).join('\n'), null, 'upload')).length;
  db.audit(req.ws, 'todo-upload', req.file.originalname, { added }, req.user.name); res.json({ added });
}));

// ================= V0.12: Excel downloads =================
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const rangeOf = (q) => { const t = new Date(todayStr() + 'T12:00:00'), a = new Date(t), b = new Date(t); a.setMonth(a.getMonth() - 2, 1); b.setDate(b.getDate() + 31);
  return { from: /^\d{4}-\d{2}-\d{2}$/.test(q.from || '') ? q.from : isoDay(a), to: /^\d{4}-\d{2}-\d{2}$/.test(q.to || '') ? q.to : isoDay(b) }; };
const hoursBetween = (a, b) => a && b ? Math.max(0, (+b.slice(0, 2) * 60 + +b.slice(3) - +a.slice(0, 2) * 60 - +a.slice(3)) / 60) : null;
const C = (h, w, t) => ({ h, w, t });
function scheduleSheet(ws, people, from, to, many) {
  const rows = [];
  for (const u of people) for (const e of db.listEntries(ws, { ownerId: u.id, kind: 'event' }).filter(e => e.date >= from && e.date <= to).sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || ''))))
    rows.push([...(many ? [u.name] : []), e.date, e.start || '', e.end || '', e.break_start ? `${e.break_start} (${e.break_min} min)` : '', hoursBetween(e.start, e.end) == null ? null : Math.max(0, hoursBetween(e.start, e.end) - (e.break_start ? (e.break_min || 0) / 60 : 0)), e.category || '', e.plan || e.title || '', e.done === 'Y' ? 'Yes' : e.done === 'N' ? 'No' : '', e.category === 'Shift' ? (e.confirmed ? `Yes, ${e.confirmed.by}` : 'Waiting') : '']);
  return { name: 'Schedule', columns: [...(many ? [C('Name', 20)] : []), C('Date', 16, 'date'), C('Start', 8), C('End', 8), C('Break', 14), C('Hours', 8, 'hours'), C('Category', 14), C('What', 40), C('Done', 8), C('Confirmed', 16)], rows, total: ['Hours'] };
}
function timesheetSheet(ws, people, from, to, many) {
  const rows = [];
  for (const u of people) {
    const days = new Set([...db.all('SELECT DISTINCT day FROM clock_events WHERE workspace_id=? AND user_id=? AND day BETWEEN ? AND ?', ws, u.id, from, to).map(r => r.day),
      ...db.listEntries(ws, { ownerId: u.id, kind: 'event' }).filter(e => e.category === 'Shift' && e.date >= from && e.date <= to && e.date <= todayStr()).map(e => e.date)]);
    for (const day of [...days].sort()) {
      const sm = clockSummary(ws, u.id, day);
      rows.push([...(many ? [u.name] : []), day, sm.shift ? `${sm.shift.start}–${sm.shift.end}` : '', sm.firstIn || '', sm.lastOut || '', sm.breakMinutes || 0, fmtHours(sm.workedMinutes), Math.round(sm.workedMinutes / 60 * 100) / 100,
        sm.notes.map(n => n.text).join(' / '), sm.flags.map(f => f.msg).join(' '), sm.events.filter(e => e.note).map(e => `${CLOCK_LABEL[e.kind]} ${e.local}: ${e.note}`).join(' / ')]);
    }
  }
  return { name: 'Timesheet', columns: [...(many ? [C('Name', 20)] : []), C('Date', 16, 'date'), C('Shift', 12), C('First in', 9), C('Last out', 9), C('Break (min)', 10, 'int'), C('Worked (h:mm)', 12), C('Worked (hours)', 12, 'hours'), C('What I worked on', 40), C('Flags', 30), C('Changed by a manager', 34)], rows, total: ['Break (min)', 'Worked (hours)'] };
}
const KIND_NAME = { reimbursement: 'Reimbursement (my money)', petty_cash_out: 'Petty cash paid out', petty_cash_in: 'Petty cash in' };
// V0.13.1: receipts and to-dos follow the months picked on Downloads and shares too (from/to; without them, everything).
function receiptsSheet(ws, people, many, from = '', to = '') {
  const noVat = people.length > 0 && people.every(u => isMat(u.org));   // V0.22.1: Matanataki's sheet has no VAT column
  const rows = [];
  for (const u of people) for (const e of db.listEntries(ws, { ownerId: u.id }).filter(e => KIND_NAME[e.kind] && (!from || e.date >= from) && (!to || e.date <= to)).sort((a, b) => a.date.localeCompare(b.date)))
    rows.push([...(many ? [u.name] : []), e.date, KIND_NAME[e.kind], e.party || '', e.description || '', e.category || '', e.kind === 'reimbursement' ? e.paid_with || '' : '', e.kind === 'petty_cash_in' ? e.amount : null, e.kind !== 'petty_cash_in' ? e.amount : null, e.currency || 'FJD',
      ...(noVat ? [] : [isMat(u.org) ? null : e.vat_amount ?? null]), e.receipt_no || '', e.receiptId ? 'Yes' : 'No', e.state === 'paid' ? `Paid ${e.paidOn || ''}` : e.state === 'approved' ? 'Approved' : e.needsReview && !e.reviewed ? 'To check' : 'Submitted', e.approval ? e.approval.by : '']);
  return { name: noVat ? 'Petty Cash' : 'Receipts', columns: [...(many ? [C('Name', 20)] : []), C('Date', 16, 'date'), C('Type', 22), C('Paid to', 22), C('What', 30), C('Category', 18), C('Paid with', 16), C('Cash in', 11, 'money'), C('Spent', 11, 'money'), C('Currency', 9), ...(noVat ? [] : [C('VAT', 10, 'money')]), C('Receipt #', 12), C('Photo', 7), C('Status', 14), C('Approved by', 16)], rows, total: ['Cash in', 'Spent', ...(noVat ? [] : ['VAT'])] };
}
function todoSheet(ws, people, many, from = '', to = '') {   // with dates: what was added in them, plus anything still open
  const rows = []; let n = 0;
  for (const u of people) for (const t of db.all("SELECT * FROM todos WHERE workspace_id=? AND user_id=? AND status<>'cleared' ORDER BY category, created_at", ws, u.id).filter(t => !from || t.status === 'open' || (localDay(t.created_at) >= from && localDay(t.created_at) <= to)))
    rows.push([...(many ? [u.name] : []), ++n, t.text, t.category, t.starred ? '★' : '', t.status === 'done' ? 'Done' : 'Open', localDay(t.created_at), t.event_id ? 'Yes' : '', t.group_id ? 'Similar to an earlier item' : '', t.source === 'upload' ? 'Uploaded list' : 'Note']);
  return { name: 'To-do', columns: [...(many ? [C('Name', 20)] : []), C('#', 5, 'int'), C('Item', 46), C('Category', 18), C('Main list', 9), C('Status', 9), C('Added', 14, 'date'), C('On schedule', 11), C('Grouped', 22), C('From', 13)], rows };
}
// V0.13.1: Excel (default), CSV or PDF, picked on Downloads and shares (?format=xlsx|csv|pdf). CSV with more than one sheet is a zip
// with one CSV file per sheet.
function withTotals(sh) {
  const cols = sh.columns, want = new Set(sh.total || []); if (!want.size || !sh.rows.length) return sh;
  // V0.18 (review 5): with more than one currency in the sheet, money columns total the Fiji dollar rows only, and the line says what was left out
  const ci = cols.findIndex(c => c.h === 'Currency'), curs = ci >= 0 ? [...new Set(sh.rows.map(r => r[ci] || 'FJD'))] : [], mixed = curs.length > 1;
  const rowsFor = (c) => (mixed && c.t === 'money' ? sh.rows.filter(r => (r[ci] || 'FJD') === 'FJD') : sh.rows);
  const totalRow = cols.map((c, i) => want.has(c.h) ? Math.round(rowsFor(c).reduce((n, r) => n + (Number(r[i]) || 0), 0) * 100) / 100 : null);
  if (mixed) { const amt = Math.max(cols.findIndex(c => c.h === 'Spent'), cols.findIndex(c => c.t === 'money' && want.has(c.h))), left = {}; for (const r of sh.rows) { const c = r[ci] || 'FJD'; if (c !== 'FJD' && amt >= 0) left[c] = Math.round(((left[c] || 0) + (Number(r[amt]) || 0)) * 100) / 100; }
    totalRow[ci] = 'FJD only'; totalRow[0] = `Total in Fiji dollars (not added: ${sayTotals(left)})`; }
  const hi = cols.findIndex(c => c.h === 'Worked (hours)'), ti = cols.findIndex(c => c.h === 'Worked (h:mm)');
  if (hi >= 0 && ti >= 0 && totalRow[hi] != null) totalRow[ti] = fmtHours(Math.round(totalRow[hi] * 60));
  if (totalRow[0] == null) totalRow[0] = 'Total';
  return { ...sh, totalRow };
}
const fmtOf = (req) => ['csv', 'pdf'].includes(req.query.format) ? req.query.format : 'xlsx';
// V0.20 (review 23): each organisation's own spreadsheets. Its colours, the Timesheet and Schedule columns it does not need, and the parts
// of the daily report's front page it does not use. Kept in the workspace settings under "sheets", one entry per organisation.
const SHEET_THEMES = {
  sadina: { name: 'SaDina orange and yellow', band: 'FF6B1A', head: 'FFD652', alt: 'FFF6E3', line: 'EBDDBE' },
  ocean: { name: 'Ocean blue', band: '1F5F8B', head: 'CFE6F5', alt: 'F2F8FC', line: 'D4E3EE' },
  forest: { name: 'Forest green', band: '2E6B3F', head: 'D6EDD9', alt: 'F3F9F3', line: 'D5E5D7' },
  charcoal: { name: 'Charcoal grey', band: '333A40', head: 'E3E6E8', alt: 'F5F6F7', line: 'DADDE0' },
  berry: { name: 'Berry red', band: '8E2C5A', head: 'F6D7E6', alt: 'FCF3F7', line: 'EBD3DF' },
};
const SHEET_COLUMNS = {   // the columns an organisation can leave out (Name and Date always stay)
  Timesheet: ['Shift', 'First in', 'Last out', 'Break (min)', 'Worked (h:mm)', 'Worked (hours)', 'What I worked on', 'Flags', 'Changed by a manager'],
  Schedule: ['Start', 'End', 'Break', 'Hours', 'Category', 'What', 'Done', 'Confirmed'],
};
const DAILY_PARTS = [['day', 'The day (big numbers)'], ['who', 'Who is on and who is off'], ['open', 'Opened and closed'], ['money', 'Money'], ['complaints', 'Guest complaints'], ['accidents', 'Accidents and injuries'], ['comments', "Manager's comments"], ['signed', 'Signed']];
const sheetStyle = (ws, org) => { const all = db.getSettings(ws).sheets || {}, st = all[org || ''] || {}; return { theme: SHEET_THEMES[st.theme] ? st.theme : 'sadina', hide: { Timesheet: st.hide?.Timesheet || [], Schedule: st.hide?.Schedule || [] }, daily: st.daily || [], updatedBy: st.updatedBy || '', updatedAt: st.updatedAt || '' }; };
function styled(sh, st) {
  if (sh.layout === 'report') return { ...sh, sections: sh.sections.filter(x => !x.key || !st.daily.includes(x.key)) };
  const hide = (st.hide[sh.name] || []).filter(h => (SHEET_COLUMNS[sh.name] || []).includes(h));
  if (!hide.length || !sh.columns) return sh;
  const keep = sh.columns.map((c, i) => (hide.includes(c.h) ? -1 : i)).filter(i => i >= 0);
  return { ...sh, columns: keep.map(i => sh.columns[i]), rows: sh.rows.map(r => keep.map(i => r[i])), ...(sh.totalRow ? { totalRow: keep.map(i => sh.totalRow[i]) } : {}), total: (sh.total || []).filter(h => !hide.includes(h)) };
}
const canStyle = (req, org) => isAdmin(req.user) || (req.user.role === 'ceo' && (req.user.org || '') === (org || ''));
app.get('/api/sheets/style', wrap(async (req, res) => {
  const org = isAdmin(req.user) ? String(req.query.org ?? req.user.org ?? '') : req.user.org || '';
  if (!canStyle(req, org)) throw bad(403, 'C-suite or the admin sets up the spreadsheets.');
  res.json({ org, orgs: isAdmin(req.user) ? db.all("SELECT DISTINCT org FROM users WHERE workspace_id=? AND active=1 ORDER BY org", req.ws).map(r => r.org) : undefined, style: sheetStyle(req.ws, org), reportType: dailyType(req.ws, org), reportTypes: REPORT_TYPES, themes: Object.entries(SHEET_THEMES).map(([k, t]) => ({ key: k, ...t })), columns: SHEET_COLUMNS, dailyParts: DAILY_PARTS.map(([key, label]) => ({ key, label })) });
}));
app.put('/api/sheets/style', wrap(async (req, res) => {
  const org = isAdmin(req.user) ? String(req.body.org ?? req.user.org ?? '') : req.user.org || '';
  if (!canStyle(req, org)) throw bad(403, 'C-suite or the admin sets up the spreadsheets.');
  const b = req.body, pick = (list, ok) => [...new Set((Array.isArray(list) ? list : []).filter(x => ok.includes(x)))];
  const st = { theme: SHEET_THEMES[b.theme] ? b.theme : 'sadina', hide: { Timesheet: pick(b.hide?.Timesheet, SHEET_COLUMNS.Timesheet), Schedule: pick(b.hide?.Schedule, SHEET_COLUMNS.Schedule) },
    daily: pick(b.daily, DAILY_PARTS.map(([k]) => k)), updatedBy: req.user.name, updatedAt: new Date().toISOString() };
  const S = db.getSettings(req.ws); db.setSettings(req.ws, { ...S, sheets: { ...(S.sheets || {}), [org]: st } });
  db.audit(req.ws, 'sheet-style', org || '(no organisation)', st, req.user.name);
  res.json({ ok: true, org, style: sheetStyle(req.ws, org) });
}));
async function sendSheets(res, filename, payload, format = 'xlsx') {
  const base = filename.replace(/\.xlsx$/, '');
  const sorg = res.locals.sheetOrg ?? res.req.user?.org ?? '', st = sheetStyle(res.req.ws, sorg);
  payload = { ...payload, style: SHEET_THEMES[st.theme], sheets: payload.sheets.map(sh => styled(sh, st)) };   // V0.20 (review 23)
  const lg = logoFor(sorg); if (lg) payload = { ...payload, logo: { file: lg.file, w: lg.w, h: lg.h } };
  // V0.14: totals are worked out here and written as numbers (not only as formulas), so they show on a phone, in Numbers and in the
  // preview, which do not work formulas out. Each sheet gets a "Total" line under the columns it lists in "total".
  payload = { ...payload, sheets: payload.sheets.map(withTotals) };
  if (format === 'pdf') return res.type('application/pdf').attachment(base + '.pdf').send(toPdf({ ...payload, logo: lg ? { ...payload.logo, jpeg: fs.readFileSync(lg.file) } : null }));
  if (format === 'csv' && payload.sheets.length === 1) return res.type('text/csv; charset=utf-8').attachment(base + '.csv').send(toCsv(payload.sheets[0]));
  const tmp = path.join(DATA, `x-${crypto.randomUUID()}`); fs.mkdirSync(tmp, { recursive: true });
  const pj = path.join(tmp, 'p.json'), out = path.join(tmp, format === 'csv' ? 'out.zip' : 'out.xlsx');
  fs.writeFileSync(pj, JSON.stringify(format === 'csv' ? { files: [], texts: Object.fromEntries(payload.sheets.map(sh => [`${base}_${sh.name.replace(/\W+/g, '_')}.csv`, toCsv(sh)])) } : payload));
  try { await runPython(['-I', path.join(__dirname, 'export', format === 'csv' ? 'zip_files.py' : 'sheets_xlsx.py'), pj, out]); } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); throw e; }
  res.download(out, format === 'csv' ? base + '_csv.zip' : filename, () => fs.rmSync(tmp, { recursive: true, force: true }));
}
// Whose data: "scope=team" for a manager (everyone in their organisation), "user=<id>" for one person they can see, otherwise me.
function exportPeople(req) {
  if (req.query.scope === 'team') { if (!can.review(req.user)) throw bad(403, 'Only a manager can download the team.'); const ids = scopeIds(req); return db.all('SELECT * FROM users WHERE workspace_id=? AND active=1 ORDER BY name', req.ws).filter(u => ids.has(u.id)); }
  // V0.18 (review 14): Downloads & shares lists the people; a manager picks one or more (?users=a,b), or everyone (scope=team)
  if (req.query.users) {
    const ids = [...new Set(String(req.query.users).split(',').map(x => x.trim()).filter(Boolean))].slice(0, 200);
    if (ids.some(id => id !== req.user.id) && !can.seeAll(req.user)) throw bad(403, 'You can download your own files.');
    const out = ids.map(id => { if (!inScope(req, id)) throw bad(404, 'No such person'); return db.get('SELECT * FROM users WHERE workspace_id=? AND id=?', req.ws, id); });
    if (!out.length || out.some(u => !u)) throw bad(404, 'No such person');
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }
  if (req.query.user && req.query.user !== req.user.id) { if (!can.seeAll(req.user) || !inScope(req, req.query.user)) throw bad(404, 'No such person'); return [db.get('SELECT * FROM users WHERE id=?', req.query.user)]; }
  return [req.user];
}
const fileName = (what, people, req) => `SaDina_${what}_${req.query.scope === 'team' ? (req.user.org || 'Team').replace(/\W+/g, '_') : people.length > 1 ? `${people.length}_people` : people[0].name.replace(/\W+/g, '_')}_${todayStr()}.xlsx`;
const subtitle = (people, req, extra) => `${req.query.scope === 'team' ? `${req.user.org || 'Team'}: everyone` : people.length > 1 ? people.map(u => u.name).join(', ') : `${people[0].name}${people[0].org ? ', ' + people[0].org : ''}`}${extra ? ' · ' + extra : ''} · made ${todayStr()} by SaDina`;
app.get('/api/export/time', wrap(async (req, res) => {
  const people = exportPeople(req), { from, to } = rangeOf(req.query), many = people.length > 1;
  db.audit(req.ws, 'export-time', null, { from, to, n: people.length }, req.user.name);
  // V0.13: "Share my schedule" and "Share my timesheet" are separate files (only=schedule / only=timesheet); without "only", both sheets.
  const only = ['schedule', 'timesheet'].includes(req.query.only) ? req.query.only : '';
  const sheets = [...(only !== 'timesheet' ? [scheduleSheet(req.ws, people, from, to, many)] : []), ...(only !== 'schedule' ? [timesheetSheet(req.ws, people, from, to, many)] : [])];
  await sendSheets(res, fileName(only === 'schedule' ? 'Schedule' : only === 'timesheet' ? 'Timesheet' : 'Schedule_Timesheet', people, req), { title: only === 'schedule' ? 'Schedule' : only === 'timesheet' ? 'Timesheet' : 'Schedule and timesheet', subtitle: subtitle(people, req, `${from} to ${to}`), sheets }, fmtOf(req));
}));
const pickedRange = (q) => /^\d{4}-\d{2}-\d{2}$/.test(q.from || '') && /^\d{4}-\d{2}-\d{2}$/.test(q.to || '') ? { from: q.from, to: q.to } : { from: '', to: '' };
app.get('/api/export/receipts', wrap(async (req, res) => {
  const people = exportPeople(req), { from, to } = pickedRange(req.query); db.audit(req.ws, 'export-receipts', null, { n: people.length, from, to }, req.user.name);
  const petty = people.length > 0 && people.every(u => isMat(u.org)) ? 'Petty Cash' : '';   // V0.22.4: Matanataki calls it Petty Cash
  await sendSheets(res, fileName(petty ? 'Petty_Cash' : 'Receipts', people, req), { title: `${petty || 'Receipts'}: expenditure ledger`, subtitle: subtitle(people, req, from ? `${from} to ${to}` : ''), sheets: [receiptsSheet(req.ws, people, people.length > 1, from, to)] }, fmtOf(req));
}));
app.get('/api/export/todos', wrap(async (req, res) => {
  const people = exportPeople(req), { from, to } = pickedRange(req.query); db.audit(req.ws, 'export-todos', null, { n: people.length, from, to }, req.user.name);
  await sendSheets(res, fileName('To-do', people, req), { title: 'To-do list', subtitle: subtitle(people, req, from ? `${from} to ${to}` : ''), sheets: [todoSheet(req.ws, people, people.length > 1, from, to)] }, fmtOf(req));
}));
// V0.13.2: the VAT estimate from the receipts themselves (no Xero needed): the VAT on each receipt where it was read or typed,
// otherwise worked out from the total when the receipt says VAT was charged (total × rate ÷ (1 + rate)). Always an estimate.
function vatRows(req, people, from, to) {
  people = people.filter(u => !isMat(u.org));   // V0.22.1
  const rate = Number(db.getSettings(req.ws).vatRate) || 0.125, rows = [];
  for (const u of people) for (const e of db.listEntries(req.ws, { ownerId: u.id }).filter(e => ['reimbursement', 'petty_cash_out'].includes(e.kind) && (e.currency || 'FJD') === 'FJD' && (!from || e.date >= from) && (!to || e.date <= to)).sort((a, b) => a.date.localeCompare(b.date))) {
    const given = e.vat_amount != null && e.vat_amount !== '' ? Number(e.vat_amount) : null, est = given == null && e.vat_charged === 'Y' && e.amount ? Math.round(e.amount * rate / (1 + rate) * 100) / 100 : null;
    rows.push({ e, who: u.name, vat: given ?? est ?? 0, how: given != null ? 'On the receipt' : est != null ? 'Worked out' : 'No VAT' });
  }
  return { rate, rows };
}
app.get('/api/vat/receipts', auth.require('approve'), wrap(async (req, res) => {
  const people = exportPeople({ ...req, query: { ...req.query, scope: 'team' } }), { from, to } = pickedRange(req.query), { rate, rows } = vatRows(req, people, from, to);
  const sum = (f) => Math.round(rows.reduce((n, r) => n + f(r), 0) * 100) / 100;
  res.json({ from, to, rate, receipts: rows.length, total: sum(r => r.e.amount || 0), vat: sum(r => r.vat), worked: rows.filter(r => r.how === 'Worked out').length });
}));
app.get('/api/export/vat', auth.require('approve'), wrap(async (req, res) => {
  const people = exportPeople({ ...req, query: { ...req.query, scope: 'team' } }), { from, to } = pickedRange(req.query), { rate, rows } = vatRows(req, people, from, to);
  db.audit(req.ws, 'export-vat', null, { from, to, n: rows.length }, req.user.name);
  await sendSheets(res, `SaDina_Sales_tax_report_${(req.user.org || 'Team').replace(/\W+/g, '_')}_${todayStr()}.xlsx`, { title: 'Sales tax report (VAT on purchases, estimate)', subtitle: `${req.user.org || 'Team'}${from ? ` · ${from} to ${to}` : ''} · VAT ${Math.round(rate * 1000) / 10}% · made ${todayStr()} by SaDina`,
    sheets: [{ name: 'VAT', columns: [C('Date', 16, 'date'), C('Name', 20), C('Paid to', 24), C('Receipt #', 12), C('Total incl VAT', 13, 'money'), C('VAT', 11, 'money'), C('VAT from', 16), C('Status', 12)],
      rows: rows.map(r => [r.e.date, r.who, r.e.party || r.e.description || '', r.e.receipt_no || '', r.e.amount ?? null, r.vat, r.how, r.e.state === 'paid' ? 'Paid' : r.e.state === 'approved' ? 'Approved' : 'Submitted']), total: ['Total incl VAT', 'VAT'] }] }, fmtOf(req));
}));
// V0.13.1: the full workbook (Share all): schedule, timesheet, receipts and to-do list in one file, for me (or "scope=team" for a manager).
app.get('/api/export/all', wrap(async (req, res) => {
  const people = exportPeople(req), { from, to } = rangeOf(req.query), many = people.length > 1, picked = pickedRange(req.query);
  db.audit(req.ws, 'export-all', null, { from, to, n: people.length }, req.user.name);
  await sendSheets(res, fileName('Full_workbook', people, req), { title: 'Full workbook', subtitle: subtitle(people, req, `${from} to ${to}`),
    sheets: [scheduleSheet(req.ws, people, from, to, many), timesheetSheet(req.ws, people, from, to, many), receiptsSheet(req.ws, people, many, picked.from, picked.to), todoSheet(req.ws, people, many, picked.from, picked.to)] }, fmtOf(req));
}));
// One full file for one person: schedule, timesheet, receipts and to-do list. Admins and managers only.
app.get('/api/export/person/:id', auth.require('personExport'), wrap(async (req, res) => {
  const u = db.get('SELECT * FROM users WHERE workspace_id=? AND id=?', req.ws, req.params.id); if (!u || !inScope(req, u.id)) throw bad(404, 'No such person');
  const { from, to } = rangeOf(req.query), people = [u]; db.audit(req.ws, 'export-person', u.id, { from, to }, req.user.name);
  await sendSheets(res, `SaDina_${u.name.replace(/\W+/g, '_')}_all_${todayStr()}.xlsx`, { title: `${u.name}: everything in SaDina`, subtitle: `${u.org || ''} · ${roleLabelOf(u)} · ${from} to ${to} · made ${todayStr()} by ${req.user.name}`,
    sheets: [scheduleSheet(req.ws, people, from, to), timesheetSheet(req.ws, people, from, to), receiptsSheet(req.ws, people, false, pickedRange(req.query).from, pickedRange(req.query).to), todoSheet(req.ws, people, false, pickedRange(req.query).from, pickedRange(req.query).to)] }, fmtOf(req));
}));

// ================= V0.15: Daily report and VAT so far (managers and the admin) =================
// One report per organisation per day. It fills itself from SaDina (clock times, receipts) and from the rows the manager adds
// (takings and the cash-up, kitchen, extra expenses, complaints, accidents). The admin can look at any organisation (?org=).
const dOrg = (req) => { const o = req.query.org ?? req.body?.org; return isAdmin(req.user) && o !== undefined ? String(o) : (req.user.org || ''); };
const dDay = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : todayStr());
const dailySetup = (ws, org) => { const saved = (db.getSettings(ws).dailyByOrg || {})[org]; return setupOf(saved || { cafeName: org }); };
const orgUsers = (ws, org) => db.all('SELECT id, name, title, org FROM users WHERE workspace_id=? AND active=1 AND org=? ORDER BY name', ws, org);
const logRows = (ws, org, from, to, kind) => db.all(`SELECT * FROM daily_logs WHERE workspace_id=? AND org=? AND day BETWEEN ? AND ?${kind ? ' AND kind=?' : ''} ORDER BY at`, ws, org, from, to, ...(kind ? [kind] : [])).map(r => ({ id: r.id, day: r.day, kind: r.kind, data: JSON.parse(r.data), by: r.by_user, at: r.at }));
const SPENT = new Set(['reimbursement', 'petty_cash_out']);
function orgReceipts(ws, org, from, to) {
  const out = [];
  for (const u of db.all('SELECT id, name FROM users WHERE workspace_id=? AND org=?', ws, org))
    for (const e of db.listEntries(ws, { ownerId: u.id })) if (SPENT.has(e.kind) && e.date >= from && e.date <= to) out.push({ ...e, ownerName: u.name });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
function dailyReport(ws, org, day) {
  const setup = dailySetup(ws, org), rows = logRows(ws, org, day, day), logs = { cashup: rows.filter(r => r.kind === 'cashup').pop() || null };
  for (const k of ['kitchen', 'expense', 'complaint', 'accident']) logs[k] = rows.filter(r => r.kind === k);
  logs.kitchen = logs.kitchen.map(r => ({ ...r.data, id: r.id }));
  const staff = orgUsers(ws, org).map(u => ({ id: u.id, name: u.name, title: u.title, summary: clockSummary(ws, u.id, day) })).filter(p => p.summary.events.length || p.summary.shift).map(p => ({ ...p, notes: p.summary.notes.map(n => n.text) }));
  const signoffs = rows.filter(r => r.kind === 'signoff').map(r => ({ by: r.by, at: r.at, role: r.data.role }));
  return { org, ...buildReport({ day, setup, staff, logs, receipts: orgReceipts(ws, org, day, day), isToday: day === todayStr(), signoffs }) };
}
// ================= V0.21: two kinds of daily report =================
// Each organisation picks one in its Setup: the Hospitality Daily Report (above: takings, kitchen, VAT; Koto's co-op restaurant) or the
// General Daily Report (Matanataki Pte Ltd: who worked and when, payments made and how, what is owed back, petty cash, staff comments).
// A General organisation also has the General Monthly Report.
const dailyType = (ws, org) => reportTypeOf((db.getSettings(ws).dailyByOrg || {})[org], org);
const canMonthly = (u) => ['manager', 'ceo', 'admin'].includes(u.role);   // the month's report: the manager, C-suite or the admin
const monthOf = (v) => (/^\d{4}-\d{2}$/.test(v || '') ? v : todayStr().slice(0, 7));
const addDays = (day, n) => { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Everything a General report needs for one organisation, fetched once (a month's report reuses it for every day).
function generalData(ws, org, from, to) {
  const users = db.all('SELECT id, name FROM users WHERE workspace_id=? AND org=?', ws, org), entries = [];
  for (const u of users) for (const e of db.listEntries(ws, { ownerId: u.id })) if (SPENT.has(e.kind) || e.kind === 'petty_cash_in') entries.push({ ...e, ownerName: u.name });
  const logs = logRows(ws, org, from, to);
  const manualPettyAll = db.all("SELECT data, day FROM daily_logs WHERE workspace_id=? AND org=? AND kind='payment'", ws, org).map(r => ({ day: r.day, ...JSON.parse(r.data) })).filter(x => x.method === 'petty');
  const fj = (e) => (e.currency || 'FJD') === 'FJD', sum = (a) => Math.round(a.reduce((n, x) => n + (Number(x.amount) || 0), 0) * 100) / 100;
  const pettyBetween = (a, b) => ({ in: sum(entries.filter(e => e.kind === 'petty_cash_in' && fj(e) && e.date >= a && e.date <= b)),
    out: Math.round((sum(entries.filter(e => e.kind === 'petty_cash_out' && fj(e) && e.date >= a && e.date <= b)) + sum(manualPettyAll.filter(x => x.day >= a && x.day <= b))) * 100) / 100 });
  return { entries, logs, pettyBetween, pettyAll: pettyBetween('0000-00-00', '9999-12-31') };
}
function generalReport(ws, org, day, pre) {
  const solo = !pre, from = day.slice(0, 8) + '01';
  pre = pre || generalData(ws, org, from, day);
  const logs = pre.logs.filter(r => r.day === day), isToday = day === todayStr();
  const staff = orgUsers(ws, org).map(u => ({ id: u.id, name: u.name, title: u.title, summary: clockSummary(ws, u.id, day) })).filter(p => p.summary.events.length || p.summary.shift).map(p => ({ ...p, notes: p.summary.notes }));
  const rep = buildGeneral({ day, setup: dailySetup(ws, org), staff, isToday,
    receipts: pre.entries.filter(e => SPENT.has(e.kind) && e.date === day), pettyIn: pre.entries.filter(e => e.kind === 'petty_cash_in' && e.date === day),
    payments: logs.filter(r => r.kind === 'payment'), comments: logs.filter(r => r.kind === 'comment'), signoffs: logs.filter(r => r.kind === 'signoff').map(r => ({ by: r.by, at: r.at, role: r.data.role })),
    pettyMonth: pre.pettyBetween(from, day), pettyAll: pre.pettyAll,
    // V0.21.1: sent in this day but dated another day; and the month so far (a single day's report only, not inside the monthly one)
    sentIn: pre.entries.filter(e => SPENT.has(e.kind) && e.date !== day && localDay(e.createdAt) === day),
    monthLines: solo ? linesOf(pre.entries.filter(e => SPENT.has(e.kind) && e.date >= from && e.date <= day), pre.logs.filter(r => r.kind === 'payment' && r.day >= from && r.day <= day)) : null });
  return { org, ...rep, setupFull: dailySetup(ws, org) };
}
function generalMonth(ws, org, month) {
  const from = month + '-01', last = addDays(addDays(from, 32).slice(0, 8) + '01', -1), to = last < todayStr() ? last : todayStr();
  if (from > todayStr()) return { org, ...buildMonthly({ month, days: [] }), from, to: last };
  const pre = generalData(ws, org, from, to), days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const r = generalReport(ws, org, d, pre);
    if (r.payments.length || r.petty.inToday || r.staff.some(p => p.workedMinutes > 0) || r.comments.length || r.signoffs.length) days.push({ day: d, report: r });
  }
  return { org, from, to: last, ...buildMonthly({ month, days, pettyAll: pre.pettyAll }), setup: dailySetup(ws, org) };
}
// Comments: anyone in the organisation (workers too) writes one on today's report; their name and the time go with it.
// Managers and the admin can comment on any earlier day. The writer, a manager of that organisation or the admin can delete one.
const commentOrg = (req) => (isAdmin(req.user) ? dOrg(req) : req.user.org || '');
app.get('/api/daily/comments', wrap(async (req, res) => {
  const org = commentOrg(req), day = dDay(req.query.day);
  if (!can.review(req.user) && day !== todayStr()) throw bad(403, 'You can see today\'s comments.');
  res.json({ org, day, today: todayStr(), type: dailyType(req.ws, org), comments: logRows(req.ws, org, day, day, 'comment').map(r => ({ id: r.id, by: r.by, userId: r.data.userId || '', at: r.at, text: r.data.text, mine: r.data.userId === req.user.id })) });
}));
app.post('/api/daily/comment', wrap(async (req, res) => {
  const org = commentOrg(req), day = dDay(req.body.day);
  if (day > todayStr()) throw bad(400, 'That day has not happened yet.');
  if (!can.review(req.user) && day !== todayStr()) throw bad(403, 'You can comment on today\'s report.');
  let data; try { data = { ...cleanGeneralLog('comment', req.body), userId: req.user.id }; } catch (e) { throw bad(400, e.message); }
  const id = crypto.randomUUID(), at = new Date().toISOString();
  db.run('INSERT INTO daily_logs(id,workspace_id,org,day,kind,data,by_user,at) VALUES(?,?,?,?,?,?,?,?)', id, req.ws, org, day, 'comment', JSON.stringify(data), req.user.name, at);
  db.audit(req.ws, 'daily-comment', id, { day, org, text: data.text }, req.user.name);
  res.json({ id, by: req.user.name, at, text: data.text, day });
}));
app.delete('/api/daily/comment/:id', wrap(async (req, res) => {
  const r = db.get("SELECT * FROM daily_logs WHERE workspace_id=? AND id=? AND kind='comment'", req.ws, req.params.id), d = r ? JSON.parse(r.data) : null;
  const mine = d && d.userId === req.user.id, boss = r && (isAdmin(req.user) || (can.review(req.user) && r.org === (req.user.org || '')));
  if (!r || (!mine && !boss)) throw bad(404, 'Not found');
  if (archives(req.ws, r.org)) keepCopy(req.ws, r.org, 'report', `Comment by ${r.by_user}, ${r.day}: ${d.text}`, [['daily_logs', r]], req.user.name);
  db.run('DELETE FROM daily_logs WHERE id=?', r.id); db.audit(req.ws, 'daily-comment-remove', r.id, { day: r.day, org: r.org, by: r.by_user, text: d.text }, req.user.name); res.json({ ok: true });
}));
// The General Monthly Report: the manager, C-suite or the admin.
app.get('/api/daily/month', wrap(async (req, res) => {
  if (!canMonthly(req.user)) throw bad(403, 'The manager makes the monthly report.');
  const org = dOrg(req); if (dailyType(req.ws, org) !== 'general') throw bad(400, 'The monthly report is for organisations on the General type of daily report (Settings).');
  res.json({ ...generalMonth(req.ws, org, monthOf(req.query.month)), today: todayStr() });
}));
app.get('/api/daily/month/export', wrap(async (req, res) => {
  if (!canMonthly(req.user)) throw bad(403, 'The manager makes the monthly report.');
  const org = dOrg(req); if (dailyType(req.ws, org) !== 'general') throw bad(400, 'The monthly report is for organisations on the General type of daily report (Settings).');
  const m = generalMonth(req.ws, org, monthOf(req.query.month)), g = m.glance, name = m.setup.cafeName || org || 'SaDina';
  res.locals.sheetOrg = org; db.audit(req.ws, 'export-general-month', org, { month: m.month }, req.user.name);
  const monthName = new Date(m.month + '-01T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const hm = (h) => `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`, lab = Object.fromEntries(PAID_BY);
  const front = { name: 'Month at a glance', layout: 'report', sections: [
    { key: 'g-month', type: 'tiles', title: monthName, tiles: [{ label: 'Total spent', value: '$' + g.spent.toFixed(2), note: `${g.payments} payment${g.payments === 1 ? '' : 's'}` }, { label: 'Still to reimburse', value: '$' + g.toReimburse.toFixed(2), note: `$${g.reimbursedPaid.toFixed(2)} paid back` },
      { label: 'Staff hours', value: hm(g.staffHours), note: `${m.staff.length} people` }, { label: 'Days signed', value: `${g.daysSigned} of ${m.byDay.length}`, note: `${g.comments} comments` }] },
    { key: 'g-paid', type: 'lines', title: 'How it was paid (FJ$)', lines: [...PAID_BY.map(([k, l]) => ({ label: l, value: m.totals.byMethod[k] || 0, t: 'money' })), { label: 'Total expenditure', value: m.totals.total, t: 'money', style: 'total' }] },
    { key: 'g-reimb', type: 'lines', title: 'Reimbursements (personal funds)', lines: m.reimburse.length ? [...m.reimburse.map(r => ({ label: `${r.name}: claimed ${r.claimed.toFixed(2)}, paid back ${r.paid.toFixed(2)}`, value: r.owed, t: 'money' })), { label: 'Still owed', value: g.toReimburse, t: 'money', style: 'total' }] : [{ label: 'No personal funds used this month', value: null }] },
    { key: 'g-petty', type: 'lines', title: 'Petty cash (FJ$)', lines: [{ label: 'Cash put in', value: m.petty.in, t: 'money' }, { label: 'Paid out', value: -Math.abs(m.petty.out), t: 'money' }, { label: 'In less out this month', value: m.petty.net, t: 'money', style: 'key' }, ...(m.petty.balance != null ? [{ label: 'Petty cash on record (all cash in less all paid out)', value: m.petty.balance, t: 'money', style: 'sub' }] : [])] },
    { key: 'g-cats', type: 'lines', title: 'By category (FJ$)', lines: m.byCategory.length ? m.byCategory.map(c => ({ label: `${c.category} (${c.count})`, value: c.amount, t: 'money' })) : [{ label: 'Nothing spent', value: null }] },
    { key: 'g-out', type: 'boxes', title: 'Outstanding', empty: 'Nothing outstanding.', boxes: m.outstanding.slice(0, 40).map(o => ({ head: o.day, text: o.text, good: false })) }] };
  const sheets = [front,
    { name: 'By day', columns: [C('Date', 16, 'date'), C('Spent', 11, 'money'), C('Payments', 9, 'int'), C(lab.petty, 11, 'money'), C('Personal funds', 12, 'money'), C('Company', 11, 'money'), C('Owed', 10, 'money'), C('Staff', 7, 'int'), C('Hours', 9, 'hours'), C('Comments', 9, 'int'), C('Signed by', 24)],
      rows: m.byDay.map(d => [d.day, d.spent, d.payments, d.petty, d.personal, d.company, d.owed, d.staff, d.hours, d.comments, d.signed]), total: ['Spent', 'Payments', lab.petty, 'Personal funds', 'Company', 'Owed', 'Hours', 'Comments'] },
    { name: 'Reimbursements', columns: [C('Name', 24), C('Claimed', 12, 'money'), C('Waiting for approval', 14, 'money'), C('Approved, not paid', 14, 'money'), C('Paid back', 12, 'money'), C('Still owed', 12, 'money')],
      rows: m.reimburse.map(r => [r.name, r.claimed, r.waiting, r.approved, r.paid, r.owed]), total: ['Claimed', 'Waiting for approval', 'Approved, not paid', 'Paid back', 'Still owed'] },
    { name: 'Staff hours', columns: [C('Name', 24), C('Role', 18), C('Days worked', 10, 'int'), C('Hours', 10, 'hours'), C('Days not clocked out', 12, 'int')], rows: m.staff.map(s => [s.name, s.role, s.days, s.hours, s.notClockedOut]), total: ['Days worked', 'Hours'] },
    { name: 'Categories', columns: [C('Category', 28), C('Payments', 10, 'int'), C('Amount (FJ$)', 13, 'money')], rows: m.byCategory.map(c => [c.category, c.count, c.amount]), total: ['Payments', 'Amount (FJ$)'] },
    { name: 'Suppliers', columns: [C('Paid to', 28), C('Payments', 10, 'int'), C('Amount (FJ$)', 13, 'money')], rows: m.bySupplier.map(c => [c.name, c.count, c.amount]), total: ['Payments', 'Amount (FJ$)'] },
    { name: 'Comments', columns: [C('Date', 16, 'date'), C('Time', 8), C('Who', 20), C('Comment', 60)], rows: m.comments.map(c => [c.day, localTime(c.at), c.by, c.text]) }];
  await sendSheets(res, `${name.replace(/[^\w -]/g, '')} Monthly Report ${m.month}.xlsx`, { title: `${name}: Monthly Report`, subtitle: `${monthName} · made ${todayStr()} by ${req.user.name}`, sheets }, fmtOf(req));
}));
// The General Daily Report as a spreadsheet or PDF.
const localTime = (iso) => { try { return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: process.env.TZ || 'Pacific/Fiji' }); } catch { return ''; } };
async function generalExport(req, res) {
  const org = dOrg(req), day = dDay(req.query.day), r = generalReport(req.ws, org, day), g = r.glance, name = r.setup.companyName || org || 'SaDina';
  res.locals.sheetOrg = org;
  const longDay = new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const hm = (h) => `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`;
  const front = { name: 'Day at a glance', layout: 'report', sections: [
    { key: 'g-day', type: 'tiles', title: 'The day', tiles: [{ label: 'Spent today', value: '$' + g.spent.toFixed(2), note: `${g.payments} payment${g.payments === 1 ? '' : 's'}` }, { label: 'To reimburse', value: '$' + g.toReimburse.toFixed(2), note: 'personal funds' },
      { label: 'Staff hours', value: hm(g.hours), note: `${g.staff} ${g.staff === 1 ? 'person' : 'people'}` }, { label: 'Comments', value: g.comments, note: 'from staff' }] },
    { key: 'g-approval', type: 'lines', title: 'Spent today (FJ$)', lines: [{ label: 'Approved', value: g.approved, t: 'money' }, { label: 'Waiting for approval', value: g.waiting, t: 'money' }, { label: 'Spent today', value: g.spent, t: 'money', style: 'total' }] },
    ...(r.atWork ? [{ key: 'g-atwork', type: 'boxes', title: `At work now: ${r.atWork.people.length} · ${hm(r.atWork.hoursToday)} worked so far today`, empty: 'Nobody is at work right now.', boxes: r.atWork.people.map(p => ({ head: p.name, tag: hm(p.hours), text: `On since ${p.since}${p.onBreak ? ' · on a break' : ''}` })) }] : []),
    ...(r.monthToDate ? [{ key: 'g-mtd', type: 'lines', title: 'Month to date (FJ$)', lines: [{ label: 'Spent month to date', value: r.monthToDate.spent, t: 'money', style: 'total' }, ...(isMat(org) ? [{ label: 'To reimburse month to date (still owed)', value: r.monthToDate.toReimburse, t: 'money', style: 'key' }] : [])] }] : []),
    ...(r.sentIn.length ? [{ key: 'g-sentin', type: 'boxes', title: 'Sent in this day, dated another day', boxes: r.sentIn.map(p => ({ head: `${p.date} · $${p.amount.toFixed(2)}`, text: `${p.paidTo || p.what || ''} · ${p.methodLabel}${p.stateLabel ? ' · ' + p.stateLabel : ''}` })) }] : []),
    { key: 'g-staff', type: 'boxes', title: 'Who worked', empty: 'Nobody clocked in.', boxes: r.staff.map(p => ({ head: `${p.name}${p.role ? ' · ' + p.role : ''}`, tag: `${hm(p.hours)}`, good: p.status === 'Finished' ? true : null, text: `${p.times || 'no times'}${p.breakMinutes ? ` · break ${p.breakMinutes} min` : ''} · ${p.status}`, foot: p.work })) },
    { key: 'g-paid', type: 'lines', title: 'Payments made (FJ$)', lines: [...r.paidBy.map(([k, l]) => ({ label: l, value: r.totals.byMethod[k] || 0, t: 'money' })), { label: 'Total spent', value: r.totals.total, t: 'money', style: 'total' }] },
    { key: 'g-reimb', type: 'lines', title: 'Reimburse personal funds', lines: r.reimburse.length ? r.reimburse.map(x => ({ label: `${x.name}${x.paid ? ` (paid back ${x.paid.toFixed(2)})` : ''}`, value: x.owed, t: 'money' })) : [{ label: 'Nobody used their own money today', value: null }] },
    { key: 'g-petty', type: 'lines', title: 'Petty cash (FJ$)', lines: [{ label: 'Put in today', value: r.petty.inToday, t: 'money' }, { label: 'Paid out today', value: -Math.abs(r.petty.outToday), t: 'money' }, { label: 'Month so far: in less out', value: r.petty.monthNet, t: 'money', style: 'key' }, ...(r.petty.balance != null ? [{ label: 'Petty cash on record', value: r.petty.balance, t: 'money', style: 'sub' }] : [])] },
    { key: 'g-out', type: 'boxes', title: 'Outstanding', empty: 'Nothing outstanding.', boxes: r.outstanding.map(o => ({ head: { reimburse: 'To pay back', approve: 'To approve', owed: 'Owed to supplier', photo: 'No receipt photo' }[o.kind] || 'Outstanding', text: o.text, good: false })) },
    { key: 'g-comments', type: 'boxes', title: 'Comments', empty: 'No comments.', boxes: r.comments.map(c => ({ head: `${c.by} · ${localTime(c.at)}`, text: c.text })) },
    { key: 'g-signed', type: 'lines', title: 'Signed', lines: r.signoffs.length ? r.signoffs.map(x => ({ label: `${x.role}: ${x.by}`, value: x.at.slice(0, 16).replace('T', ' ') })) : [{ label: 'Not signed yet', value: '' }] }] };
  const sheets = [front,
    { name: 'Staff', columns: [C('Name', 22), C('Role', 16), C('Rostered', 13), C('Times worked', 22), C('Break (min)', 10, 'int'), C('Hours', 9, 'hours'), C('Status', 16), C('What they worked on', 40)], rows: r.staff.map(p => [p.name, p.role, p.rostered, p.times, p.breakMinutes, p.hours, p.status, p.work]), total: ['Hours'] },
    { name: 'Payments', columns: [C('Paid to', 22), C('What for', 26), C('Category', 18), C('Paid by', 30), C('Receipt #', 11), C('Amount', 11, 'money'), C('Currency', 8), C('Status', 18), C('Receipt photo', 11), C('Notes', 24)],
      rows: r.payments.map(p => [p.paidTo, p.what, p.category, p.methodLabel, p.receiptNo, p.amount, p.currency, p.stateLabel || (p.source === 'manual' ? `Added by ${p.by}` : ''), p.source === 'receipt' ? (p.receiptId ? 'Yes' : 'No') : '', p.notes]), total: ['Amount'] },
    { name: 'Comments', columns: [C('Time', 8), C('Who', 22), C('Comment', 70)], rows: r.comments.map(c => [localTime(c.at), c.by, c.text]) }];
  db.audit(req.ws, 'export-general-day', org, { day }, req.user.name);
  await sendSheets(res, `${name.replace(/[^\w -]/g, '')} Daily Report ${day}.xlsx`, { title: `${name}: Daily Report`, subtitle: `${longDay}${r.setup.managerName ? ' · Manager ' + r.setup.managerName : ''}${r.signoffs.length ? ' · signed by ' + r.signoffs.map(x => x.by).join(', ') : ' · not signed yet'}`, sheets }, fmtOf(req));
}
app.get('/api/daily', auth.require('review'), (req, res) => {
  const org = dOrg(req), day = dDay(req.query.day), type = dailyType(req.ws, org);
  res.json({ ...(type === 'general' ? generalReport(req.ws, org, day) : { type: 'hospitality', title: 'Daily Report', ...dailyReport(req.ws, org, day) }), today: todayStr(), reportTypes: REPORT_TYPES, canSetType: canStyle(req, org), canMonthly: canMonthly(req.user), orgs: isAdmin(req.user) ? [...new Set(db.all("SELECT DISTINCT org FROM users WHERE workspace_id=? AND org<>''", req.ws).map(r => r.org))].sort() : null,
    setupFull: dailySetup(req.ws, org), payMethods: PAY_METHODS });
});
app.put('/api/daily/setup', auth.require('review'), wrap(async (req, res) => {
  const org = dOrg(req), S = db.getSettings(req.ws); let next;
  // V0.21: Hospitality or General. Only C-suite of that organisation or the admin changes it.
  if (req.body?.reportType !== undefined && req.body.reportType !== dailyType(req.ws, org) && !canStyle(req, org)) throw bad(403, 'C-suite or the admin chooses the type of daily report.');
  try { next = cleanSetup(req.body || {}, dailySetup(req.ws, org)); } catch (e) { throw bad(400, e.message); }
  if (next.reportType === undefined) next.reportType = dailyType(req.ws, org);   // V0.21: keep today's choice once anything is saved
  db.setSettings(req.ws, { ...S, dailyByOrg: { ...(S.dailyByOrg || {}), [org]: next } }); db.audit(req.ws, 'daily-setup', org, Object.keys(req.body || {}), req.user.name);
  res.json(next);
}));
// Add a row. Takings and the cash-up are one row a day: adding again changes it.
app.post('/api/daily/log', auth.require('review'), wrap(async (req, res) => {
  const org = dOrg(req), day = dDay(req.body.day), kind = String(req.body.kind || '');
  if (!LOG_KINDS.includes(kind) && kind !== 'payment') throw bad(400, 'Unknown kind');
  if (kind === 'payment' && dailyType(req.ws, org) !== 'general') throw bad(400, 'Payments are for the General type of daily report. Use Costs here.');
  if (day > todayStr()) throw bad(400, 'That day has not happened yet.');
  let data; try { data = kind === 'payment' ? cleanGeneralLog(kind, req.body.data || {}) : cleanLog(kind, req.body.data || {}); } catch (e) { throw bad(400, e.message); }
  const at = new Date().toISOString(), had = kind === 'cashup' ? logRows(req.ws, org, day, day, 'cashup').pop() : null;
  if (had) { data = { ...had.data, ...Object.fromEntries(Object.entries(data).filter(([k]) => (req.body.data || {})[k] !== undefined)) }; db.run('UPDATE daily_logs SET data=?, by_user=?, at=? WHERE id=?', JSON.stringify(data), req.user.name, at, had.id); }
  const id = had?.id || crypto.randomUUID();
  if (!had) db.run('INSERT INTO daily_logs(id,workspace_id,org,day,kind,data,by_user,at) VALUES(?,?,?,?,?,?,?,?)', id, req.ws, org, day, kind, JSON.stringify(data), req.user.name, at);
  db.audit(req.ws, 'daily-' + kind, id, { day, org, ...data }, req.user.name);
  res.json({ id, kind, day, data });
}));
const ownLog = (req) => { const r = db.get('SELECT * FROM daily_logs WHERE workspace_id=? AND id=?', req.ws, req.params.id); if (!r || (!isAdmin(req.user) && r.org !== (req.user.org || ''))) throw bad(404, 'Not found'); return r; };
app.patch('/api/daily/log/:id', auth.require('review'), wrap(async (req, res) => {
  const r = ownLog(req); if (r.kind === 'signoff') throw bad(400, 'A sign-off cannot be changed.');
  if (r.kind === 'comment') throw bad(400, 'A comment is changed by deleting it and writing it again.');
  let data; try { data = r.kind === 'payment' ? cleanGeneralLog(r.kind, { ...JSON.parse(r.data), ...(req.body.data || {}) }) : cleanLog(r.kind, { ...JSON.parse(r.data), ...(req.body.data || {}) }); } catch (e) { throw bad(400, e.message); }
  db.run('UPDATE daily_logs SET data=?, by_user=?, at=? WHERE id=?', JSON.stringify(data), req.user.name, new Date().toISOString(), r.id);
  db.audit(req.ws, 'daily-edit', r.id, { from: JSON.parse(r.data), to: data }, req.user.name); res.json({ id: r.id, data });
}));
app.delete('/api/daily/log/:id', auth.require('review'), wrap(async (req, res) => {
  const r = ownLog(req); if (r.kind === 'signoff') throw bad(400, 'A sign-off cannot be removed.');
  if (archives(req.ws, r.org)) keepCopy(req.ws, r.org, 'report', `Daily report ${r.day}: ${r.kind}`, [['daily_logs', db.get('SELECT * FROM daily_logs WHERE id=?', r.id)]], req.user.name);
  db.run('DELETE FROM daily_logs WHERE id=?', r.id); db.audit(req.ws, 'daily-remove', r.id, { kind: r.kind, day: r.day, data: JSON.parse(r.data) }, req.user.name); res.json({ ok: true });
}));
// "Say or type": rows to check, nothing saved. The quick reader always runs; the AI adds what it understood.
app.post('/api/daily/parse', auth.require('review'), wrap(async (req, res) => {
  const text = String(req.body.text || '').trim().slice(0, 4000); if (!text) throw bad(400, 'Say or type what happened today.');
  const setup = dailySetup(req.ws, dOrg(req)), q = quickRead(text, setup.menu);
  let m = {}; try { m = await readDaily(text, setup); } catch {}
  const clean = (kind, a) => (Array.isArray(a) ? a : []).map(x => { try { return cleanLog(kind, x); } catch { return null; } }).filter(Boolean);
  const cu = { ...(q.cashup || {}), ...Object.fromEntries(Object.entries(m.cashup || {}).filter(([, v]) => v !== '' && v != null)) };
  const kitchen = clean('kitchen', m.kitchen?.length ? m.kitchen : q.kitchen);
  res.json({ cashup: Object.keys(cu).length ? Object.fromEntries(Object.entries(cleanLog('cashup', cu)).filter(([k]) => cu[k] !== undefined)) : null,
    kitchen, expenses: clean('expense', m.expenses), complaints: clean('complaint', m.complaints), accidents: clean('accident', m.accidents) });
}));
// Prepared by (the first manager to sign) and reviewed by (a different person). Kept for good, like the month-end sign-off.
app.post('/api/daily/signoff', auth.require('review'), wrap(async (req, res) => {
  const org = dOrg(req), day = dDay(req.body.day), have = logRows(req.ws, org, day, day, 'signoff');
  if (have.some(r => r.by === req.user.name)) throw bad(409, 'You have already signed this day.');
  if (have.length >= 2) throw bad(409, 'This day is already prepared and reviewed.');
  const role = have.length ? 'Reviewed by' : 'Prepared by', rep = dailyType(req.ws, org) === 'general' ? generalReport(req.ws, org, day) : dailyReport(req.ws, org, day), id = crypto.randomUUID(), at = new Date().toISOString();
  db.run('INSERT INTO daily_logs(id,workspace_id,org,day,kind,data,by_user,at) VALUES(?,?,?,?,?,?,?,?)', id, req.ws, org, day, 'signoff', JSON.stringify({ role, glance: rep.glance }), req.user.name, at);
  db.audit(req.ws, 'daily-signoff', id, { day, org, role, ...rep.glance }, req.user.name); res.json({ by: req.user.name, at, role });
}));
// The report as a spreadsheet or PDF (with the company logo), one sheet per section.
app.get('/api/daily/export', auth.require('review'), wrap(async (req, res) => {
  if (dailyType(req.ws, dOrg(req)) === 'general') return generalExport(req, res);   // V0.21
  const org = dOrg(req), day = dDay(req.query.day), r = dailyReport(req.ws, org, day), g = r.glance, money = (v) => (v == null ? null : v);
  res.locals.sheetOrg = org;   // V0.20: that organisation's own look
  // V0.19 (review 17): the front page reads like a report: the day in big numbers, the money as ruled lines, a box for each complaint and
  // accident, the manager's comments in a box, then who signed. The tables after it are as before, in the new look.
  const hm = (m) => `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m`, cash = r.cash;
  const front = { name: 'Day at a glance', layout: 'report', sections: [
    { key: 'day', type: 'tiles', title: 'The day', tiles: [
      // V0.20 (review 24): "Staff hours", and who is on and who is off below
      { label: 'Staff hours', value: hm(Math.round((Number(g.hours) || 0) * 60)), note: `${g.late} late, ${g.leftEarly} left early` },
      { label: todayStr() === day ? 'On now' : 'Worked', value: `${g.on.length} of ${g.staff}`, note: g.absent ? `${g.absent} absent` : 'nobody absent' },
      { label: 'Dishes made', value: g.dishesMade ?? 0, note: 'food' }, { label: 'Drinks sold', value: g.drinksSold ?? 0, note: 'drinks' }] },
    { key: 'who', type: 'boxes', title: 'Who is on and who is off', boxes: [
      { head: todayStr() === day ? 'On now' : 'Worked', text: g.on.map(p => `${p.name} (${p.note})`).join(', ') || 'Nobody' },
      { head: 'Off', text: g.off.map(p => p.note ? `${p.name} (${p.note})` : p.name).join(', ') || 'Nobody' }] },
    { key: 'open', type: 'lines', title: 'Opened and closed', lines: [{ label: 'Opened at', value: r.opened || 'not recorded' }, { label: 'Closed at', value: r.closed || 'not recorded' }, ...(r.weather ? [{ label: 'Weather and events', value: r.weather }] : [])] },
    { key: 'money', type: 'lines', title: 'Money (FJ$)', lines: [
      ...r.takings.map(t => ({ label: t.label, value: money(t.amount), t: 'money' })),
      { label: 'Daily sales', value: r.totalTakings, t: 'money', style: 'total' },
      { label: `Costs today (${r.expenses.length} receipt${r.expenses.length === 1 ? '' : 's'})`, value: g.expenditure == null ? null : -Math.abs(g.expenditure), t: 'money' },
      { label: 'Sales less costs', value: g.net, t: 'money', style: 'key' },
      ...(cash ? [{ label: 'Opening float' + (cash.floatStandard ? ' (standard)' : ''), value: cash.float, t: 'money' }, { label: 'Expected cash in till', value: cash.expected, t: 'money' },
        { label: 'Cash counted at close', value: money(cash.counted) ?? 'Not counted', t: 'money' }, { label: 'Over / (short)', value: money(cash.overShort) ?? 'Not counted', t: 'money', style: 'sub' }] : [{ label: 'No cash-up entered for this day', value: null }])] },
    { key: 'complaints', type: 'boxes', title: 'Guest complaints', empty: 'None today.', boxes: r.complaints.map(c => ({ head: [c.time, c.guest, c.type].filter(Boolean).join(' · ') || 'Complaint', tag: c.resolved === 'Y' ? 'Resolved' : 'Not resolved', good: c.resolved === 'Y', text: c.text, foot: c.action ? 'Action: ' + c.action : '' })) },
    { key: 'accidents', type: 'boxes', title: 'Accidents and injuries', empty: 'None today.', boxes: r.accidents.map(a => ({ head: [a.time, a.person, a.who, a.where].filter(Boolean).join(' · ') || 'Accident', tag: a.firstAid === 'Y' ? 'First aid given' : 'No first aid', good: null, text: a.what, foot: a.action ? 'Action: ' + a.action : '' })) },
    { key: 'comments', type: 'note', title: "Manager's comments", text: r.comments || '' },
    { key: 'signed', type: 'lines', title: 'Signed', lines: r.signoffs.length ? r.signoffs.map(x => ({ label: `${x.role}: ${x.by}`, value: x.at.slice(0, 16).replace('T', ' ') })) : [{ label: 'Not signed yet', value: '' }] }] };
  const sheets = [front,
    { name: 'Day details', columns: [C('Item', 34), C('Value', 22)], rows: [['Cafe', r.setup.cafeName || org], ['Manager', [r.setup.managerName, r.setup.managerTitle].filter(Boolean).join(', ')], ['Date', day], ['Opened at', r.opened], ['Closed at', r.closed], ['Weather / events', r.weather],
      ['Staff rostered (incl. absent)', g.staff], ['Total staff hours worked', g.hours], ['Late arrivals / left early', `${g.late} late / ${g.leftEarly} left early`], ['Absent / no arrival time', g.absent], ['Dishes cooked (food made)', g.dishesMade], ['Drinks served (sold)', g.drinksSold],
      ['Daily sales (FJ$)', g.takings], ['Costs (FJ$)', g.expenditure], ['Sales less costs (FJ$)', g.net], ['Cash in till over / (short) (FJ$)', g.overShort == null ? 'Not counted' : g.overShort],
      ['Guest complaints', `${g.complaints} (${g.unresolved} unresolved)`], ['Accidents / injuries', g.accidents], ["Manager's comments", r.comments], ...r.signoffs.map(x => [x.role, `${x.by}, ${x.at.slice(0, 16).replace('T', ' ')}`])] },
    { name: 'Attendance', columns: [C('Staff name', 22), C('Role', 16), C('Rostered', 18), C('Arrival', 9), C('Knock-off', 9), C('Break (min)', 10, 'int'), C('Hours worked', 11, 'hours'), C('Status', 18), C('Notes', 36)],
      rows: r.attendance.map(a => [a.name, a.role, a.rostered, a.arrived, a.left, a.breakMinutes, a.hours, a.status, a.notes]), total: ['Hours worked'] },
    { name: 'Kitchen', columns: [C('Menu item', 22), C('Food or Drink', 12), C('Made', 9, 'int'), C('Sold', 9, 'int'), C('Left over', 10, 'int'), C('Notes', 36)], rows: r.kitchen.map(k => [k.item, k.type, k.made, k.sold, k.left, k.notes]), total: ['Made', 'Sold', 'Left over'] },
    { name: 'Sales and cash', columns: [C('Sales and cash check', 34), C('Amount (FJ$)', 14, 'money')], rows: [...r.takings.map(t => [t.label, money(t.amount)]), ['Daily sales', r.totalTakings], ['', null],
      ...(r.cash ? [['Opening float' + (r.cash.floatStandard ? ' (standard)' : ''), r.cash.float], ['Add: cash sales', r.cash.cashSales], ['Less: expenses paid from till cash', r.cash.tillOut], ['Expected cash in till', r.cash.expected], ['Cash counted at close', money(r.cash.counted)], ['Over / (short)', money(r.cash.overShort)]] : [['No takings entered for this day', null]])] },
    { name: 'Expenses', columns: [C('Paid to', 22), C('What was bought', 28), C('Category', 18), C('Receipt #', 11), C('Paid from', 22), C('Amount (FJ$)', 12, 'money'), C('VAT', 9, 'money'), C('Notes', 26)], rows: r.expenses.map(x => [x.paidTo, x.what, x.category, x.receiptNo, x.paidFrom, x.amount, x.vat, x.notes]), total: ['Amount (FJ$)', 'VAT'] },
    { name: 'Complaints', columns: [C('Time', 8), C('Guest / table', 18), C('Type', 16), C('Complaint', 40), C('Resolved?', 9), C('Action taken', 32)], rows: r.complaints.map(c => [c.time, c.guest, c.type, c.text, c.resolved, c.action]) },
    { name: 'Accidents', columns: [C('Time', 8), C('Person', 18), C('Staff / guest', 12), C('Where', 18), C('What happened', 40), C('First aid?', 9), C('Action taken / who was told', 32)], rows: r.accidents.map(a => [a.time, a.person, a.who, a.where, a.what, a.firstAid, a.action]) },
  ];
  const longDay = new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  await sendSheets(res, `${(r.setup.cafeName || org || 'SaDina').replace(/[^\w -]/g, '')} Daily Report ${day}.xlsx`, { title: `${r.setup.cafeName || org || 'SaDina'}: Daily Report`, subtitle: `${longDay}${r.setup.managerName ? ' · Manager ' + r.setup.managerName : ''}${r.signoffs.length ? ' · signed by ' + r.signoffs.map(x => x.by).join(', ') : ' · not signed yet'}`, sheets }, fmtOf(req));
}));
// VAT so far: today, this week and month to date, from the takings on the daily reports and the VAT on receipts.
app.get('/api/vat/sofar', auth.require('review'), (req, res) => {
  if (isMat(dOrg(req))) return res.status(404).json({ error: NO_VAT });   // V0.22.1
  const org = dOrg(req), today = todayStr(), mon = new Date(today + 'T00:00:00Z'); mon.setUTCDate(mon.getUTCDate() - ((mon.getUTCDay() + 6) % 7));
  const from = [today.slice(0, 8) + '01', mon.toISOString().slice(0, 10)].sort()[0];   // the earlier of the 1st and Monday
  const takingsByDay = {}; for (const r of logRows(req.ws, org, from, today, 'cashup')) takingsByDay[r.day] = PAY_METHODS.reduce((n, [k]) => n + (Number(r.data[k]) || 0), 0);
  const rate = Number(db.getSettings(req.ws).vatRate) || 0.125;
  res.json({ org, today, hasReplay: !!db.get('SELECT 1 FROM vat_lines WHERE workspace_id=? LIMIT 1', vatKey(req)), ...vatSoFar({ today, rate, setup: dailySetup(req.ws, org), takingsByDay, receipts: orgReceipts(req.ws, org, from, today) }) });
});
// V0.22.1: every receipt still waiting for a yes, whatever its date (Matanataki's top line)
const pendingCount = (ws, org) => db.get("SELECT COUNT(*) n FROM entries e JOIN users u ON u.id=e.owner_id WHERE e.workspace_id=? AND u.org=? AND e.state='submitted' AND e.kind IN ('reimbursement','petty_cash_out','petty_cash_in')", ws, org).n;
// The money strip at the top of a manager's Home: today's takings, costs, the difference and VAT so far today.
app.get('/api/daily/strip', auth.require('review'), (req, res) => {
  if (dailyType(req.ws, dOrg(req)) === 'general') { const r = generalReport(req.ws, dOrg(req), todayStr()), g = r.glance; return res.json({ type: 'general', spent: g.spent, approved: g.approved, waiting: g.waiting, month: r.monthToDate?.spent || 0, toReimburse: g.toReimburse, pettyOut: g.pettyOut, working: g.working, staff: g.staff, comments: g.comments, sentIn: r.sentIn.length, ...(isMat(dOrg(req)) ? { toReimburse: r.monthToDate?.toReimburse || 0, pending: pendingCount(req.ws, dOrg(req)) } : {}) }); }
  const org = dOrg(req), r = dailyReport(req.ws, org, todayStr()), rate = Number(db.getSettings(req.ws).vatRate) || 0.125;
  const v = vatSoFar({ today: todayStr(), rate, setup: dailySetup(req.ws, org), takingsByDay: { [todayStr()]: r.totalTakings }, receipts: orgReceipts(req.ws, org, todayStr(), todayStr()) }).periods[0];
  res.json({ takings: r.glance.takings, costs: r.glance.expenditure, net: r.glance.net, vat: v.net, hasTakings: !!r.cash, staffIn: r.attendance.filter(a => /Still in|On time|Late/.test(a.status) && !a.left).length });
});

// ================= V0.15.1: one person's records, for their manager or the admin =================
// From the "Your team" row on Home (or Users, or the Daily report): their timesheet, schedule and receipts for a month, in one place.
// Only people the manager can already see (their organisation; the admin sees everyone). Looking is written in the audit log.
app.get('/api/people/:id/records', auth.require('review'), wrap(async (req, res) => {
  const u = db.get('SELECT id,name,title,org,role,role_label,profile,photo FROM users WHERE workspace_id=? AND id=?', req.ws, req.params.id);
  if (!u || !inScope(req, u.id)) throw bad(404, 'No such person');
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : todayStr().slice(0, 7);
  // V0.16: or one week (Monday to Sunday) with ?week=<any day in it>
  let from = month + '-01', to = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).toISOString().slice(0, 10), today = todayStr();
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.week || '')) { const d = new Date(req.query.week + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); from = d.toISOString().slice(0, 10); d.setUTCDate(d.getUTCDate() + 6); to = d.toISOString().slice(0, 10); }
  const events = db.listEntries(req.ws, { ownerId: u.id, kind: 'event' }).filter(e => e.date >= from && e.date <= to).sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')));
  const days = [...new Set([...db.all('SELECT DISTINCT day FROM clock_events WHERE workspace_id=? AND user_id=? AND day BETWEEN ? AND ?', req.ws, u.id, from, to).map(r => r.day),
    ...events.filter(e => e.category === 'Shift' && e.date <= today).map(e => e.date)])].sort().reverse();
  const timesheet = days.map(day => { const sm = clockSummary(req.ws, u.id, day); return { day, events: sm.events.map(e => ({ id: e.id, kind: e.kind, local: e.local })), locked: !!monthLocked(req.ws, u.id, day), shift: sm.shift, firstIn: sm.firstIn, lastOut: sm.lastOut, state: sm.state, breakMinutes: sm.breakMinutes, workedMinutes: sm.workedMinutes, worked: fmtHours(sm.workedMinutes), flags: sm.flags.filter(f => f.level !== 'info').map(f => f.msg), notes: sm.notes.map(n => n.text), changed: sm.events.some(e => e.note) }; });
  // V0.17: a receipt dated in an earlier month (a September receipt sent in today) used to be invisible here. Now a receipt still
  // waiting for a decision always shows, and others show by their date or by the day they were sent in.
  const sentIn = (e) => (e.createdAt ? localDay(e.createdAt) : '');
  const receipts = db.listEntries(req.ws, { ownerId: u.id }).filter(e => KIND_NAME[e.kind] && (e.state === 'submitted' || (e.date >= from && e.date <= to) || (sentIn(e) >= from && sentIn(e) <= to))).sort((a, b) => b.date.localeCompare(a.date)).map(decorateFor(req))
    .map(e => ({ id: e.id, date: e.date, kind: e.kind, kindName: KIND_NAME[e.kind], party: e.party || '', description: e.description || '', category: e.category || '', amount: e.amount, currency: e.currency || 'FJD', vat: isMat(u.org) ? null : e.vat_amount ?? null, receiptId: e.receiptId || null, pages: e.receiptId ? (db.getReceipt(req.ws, e.receiptId)?.pages || 1) : 0, state: e.state, toCheck: !!(e.needsReview && !e.reviewed), approvedBy: e.approval?.by || '', flags: (e.flags || []).map(f => f.msg || f.text || f.id).filter(Boolean), query: e.query || null, canApprove: e.state === 'submitted' && (e.ownerId !== req.user.id || ['ceo', 'admin'].includes(req.user.role)) }));
  const now = clockSummary(req.ws, u.id, today);
  const r2 = (n) => Math.round(n * 100) / 100;
  db.audit(req.ws, 'person-view', u.id, { month }, req.user.name);
  res.json({ person: { id: u.id, name: u.name, title: u.title || '', org: u.org || '', roleLabel: roleLabelOf(u), voice: u.profile === 'voice', photoV: u.photo || '' }, month, from, to, week: !!req.query.week,
    now: { state: now.state, firstIn: now.firstIn, lastOut: now.lastOut, worked: fmtHours(now.workedMinutes), shift: now.shift },
    totals: { hours: r2(timesheet.reduce((n, d) => n + d.workedMinutes, 0) / 60), daysWorked: timesheet.filter(d => d.workedMinutes > 0).length, flagged: timesheet.filter(d => d.flags.length).length,
      spent: byCurrency(receipts.filter(e => e.kind !== 'petty_cash_in')).FJD || 0, spentBy: byCurrency(receipts.filter(e => e.kind !== 'petty_cash_in')), cashIn: r2(receipts.filter(e => e.kind === 'petty_cash_in').reduce((n, e) => n + (Number(e.amount) || 0), 0)), toApprove: receipts.filter(e => e.state === 'submitted').length,
      shifts: events.filter(e => e.category === 'Shift').length },
    timesheet, schedule: events.map(e => ({ id: e.id, date: e.date, start: e.start || '', end: e.end || '', category: e.category || '', title: e.title || '', breakStart: e.break_start || '', breakMin: e.break_min || 0, plan: e.plan || '', confirmed: e.confirmed || null })), receipts });
}));

// ================= V0.14: company logo on spreadsheets and PDFs (managers and the admin) =================
app.post('/api/logo', auth.require('editPeople'), upload.single('image'), wrap(async (req, res) => {
  if (!req.file) throw bad(400, 'Choose a picture of the logo.');
  let out; try { out = await sharp(await readablePhoto(req.file.buffer)).rotate().resize(600, 200, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toBuffer({ resolveWithObject: true }); } catch { throw bad(400, 'That does not look like a picture.'); }
  const k = logoKey(req.user.org), v = Date.now().toString(36);
  fs.writeFileSync(path.join(LOGOS, k + '.jpg'), out.data); fs.writeFileSync(path.join(LOGOS, k + '.json'), JSON.stringify({ w: out.info.width, h: out.info.height, v, org: req.user.org || '' }));
  db.audit(req.ws, 'logo', req.user.org || '', { w: out.info.width, h: out.info.height }, req.user.name); res.json({ ok: true, v });
}));
app.get('/api/logo', (req, res) => { const l = logoFor(req.user.org); if (!l) return res.status(404).end(); res.set('cache-control', 'private, max-age=3600'); res.sendFile(l.file); });
app.delete('/api/logo', auth.require('editPeople'), (req, res) => { const k = logoKey(req.user.org); for (const x of ['.jpg', '.json']) fs.rmSync(path.join(LOGOS, k + x), { force: true }); db.audit(req.ws, 'logo-remove', req.user.org || '', {}, req.user.name); res.json({ ok: true }); });

// ================= V0.12: learning our accents =================
// Each person can agree to their recordings being used to teach SaDina their accent. The admin can download the agreed recordings with
// what was said, as a training set for the Whisper model on the Mac. Nothing is used without that person's yes.
app.post('/api/me/consent', wrap(async (req, res) => {
  db.run('UPDATE users SET speech_consent=?, speech_chosen=1 WHERE id=?', req.body.speech ? 1 : 0, req.user.id);
  db.audit(req.ws, 'speech-consent', req.user.id, { speech: !!req.body.speech }, req.user.name); res.json({ ok: true, speech: !!req.body.speech });
}));
app.get('/api/speech/training', wrap(async (req, res) => {
  if (!orgBoss(req.user)) throw bad(403, 'Not allowed for your role');   // V0.21.8: managers and C-suite get their own organisation's recordings
  const rows = db.all("SELECT v.*, u.name AS who, u.org AS org_ FROM voice_notes v JOIN users u ON u.id=v.owner_id WHERE v.workspace_id=? AND u.speech_consent=1 AND coalesce(v.transcript,'')<>'' ORDER BY v.created_at", req.ws)
    .filter(v => isAdmin(req.user) || v.org_ === (req.user.org || ''));
  if (!rows.length) throw bad(404, 'No recordings yet from people who agreed. Each person turns this on in Settings.');
  const files = rows.map(v => ({ src: path.join(VOICE, path.basename(v.file)), name: `audio/${path.basename(v.file)}` }));
  const tsv = ['file\tperson\tlanguage\ttext\trecorded', ...rows.map(v => [`audio/${path.basename(v.file)}`, v.who, v.lang || '', String(v.transcript).replace(/\s+/g, ' '), v.created_at].join('\t'))].join('\n');
  const tmp = path.join(DATA, `t-${crypto.randomUUID()}`); fs.mkdirSync(tmp, { recursive: true });
  const pj = path.join(tmp, 'p.json'), out = path.join(tmp, 'out.zip');
  fs.writeFileSync(pj, JSON.stringify({ files, texts: { 'transcripts.tsv': tsv, 'README.txt': 'SaDina speech training set. Each line of transcripts.tsv is a recording and what SaDina heard. Check and correct the text before using it to train, then keep this file private: it holds people\'s voices.\n' } }));
  try { await runPython(['-I', path.join(__dirname, 'export', 'zip_files.py'), pj, out]); } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); throw e; }
  db.audit(req.ws, 'speech-training-export', null, { recordings: rows.length }, req.user.name);
  res.download(out, `SaDina_speech_training_${todayStr()}.zip`, () => fs.rmSync(tmp, { recursive: true, force: true }));
}));

// V0.18 (review 8 and 9): once a day, a backup and the full audit check. The first one runs a minute after SaDina starts, if the last
// backup is more than 20 hours old. NO_BACKUP=1 switches it off (the tests use it).
const backupState = () => { const b = readBackupState(DATA); return { at: b.at || null, dest: b.dest, sameDisk: b.sameDisk, stale: b.stale, error: b.error || null, ageDays: b.ageDays == null ? null : Math.round(b.ageDays * 10) / 10, encrypted: b.encrypted, keyId: b.encrypted ? b.keyId || null : null }; };   // V0.21.7: encrypted or not
function nightly() {
  for (const w of db.all('SELECT id FROM workspaces')) try { tidyDone(w.id); } catch {}   // V0.20.4: done notes older than 30 days
  for (const w of db.all('SELECT id FROM workspaces')) if (!db.auditIntact(w.id)) console.error(`  WARNING: the audit log of ${w.id} has been changed outside SaDina.`);
  const b = readBackupState(DATA); if (b.ageDays != null && b.ageDays < 20 / 24 && !b.error) return;
  const r = runBackup(DATA, db.raw);
  console.log(r.error ? `  Backup did NOT work: ${r.error} (${r.dest})` : `  Backup done: ${r.dest}`);
  if (r.error) for (const a of db.all("SELECT id FROM users WHERE role='admin' AND active=1")) db.notify(a.id, `The daily backup did not work: ${r.error}. Check the backup drive is plugged in.`, 'backup');
}
if (process.env.NO_BACKUP !== '1') { setTimeout(nightly, 60000).unref(); setInterval(nightly, 3600000).unref(); }
app.post('/api/backup', auth.require('adminOnly'), wrap(async (req, res) => {
  const r = runBackup(DATA, db.raw); db.audit(req.ws, 'backup', null, { ok: !r.error, error: r.error || null }, req.user.name);
  if (r.error) throw bad(500, 'The backup did not work: ' + r.error + '. If it goes to an external drive, check it is plugged in.');
  res.json({ ok: true, backup: backupState() });
}));
// V0.19 (review 22): errors from before a route runs (a file over the size limit, a broken upload) come back as words the screen can show
app.use('/api', (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const big = err?.code === 'LIMIT_FILE_SIZE', many = err?.code === 'LIMIT_FILE_COUNT' || err?.code === 'LIMIT_UNEXPECTED_FILE';
  if (!big && !many) console.error(err?.message || err);
  res.status(big ? 413 : many ? 400 : err?.status || 500).json({ error: big ? 'That photo is too big (over 40 MB). Take a new photo, or a screenshot of it, and use that.' : many ? 'Too many photos at once (8 at most).' : err?.message || 'Something went wrong.' });
});
app.listen(PORT, async () => {
  const p = describeProviders();
  console.log(`SaDina Assistant on http://localhost:${PORT}`);
  const lan = lanAddress(); if (lan) console.log(`  Phones on this Wi-Fi: http://${lan}:${PORT}`);
  if (process.env.PUBLIC_URL) console.log(`  Links use PUBLIC_URL: ${process.env.PUBLIC_URL}`);
  else if (process.env.SHARE === '1') {
    console.log('  Starting the secure link for phones anywhere...');
    const url = await startTunnel(PORT, DATA, process.env.SHARE_NEW === '1');
    if (url) console.log(`\n  >>> Phones anywhere: ${url}\n      Invite links use this address. It stays the same when SaDina is stopped and started (an update); it changes if the Mac restarts or you run npm run share:new.\n`);
    else console.log('  No secure link. Invite links use the Wi-Fi address above.');
  } else console.log('  Invite links use the Wi-Fi address above. For phones anywhere (and the iPhone microphone): npm run share');
  for (const r of ['parse', 'vision', 'stt', 'tts']) console.log(`  ${r.padEnd(6)}: ${p[r].provider} ${p[r].model} ${p[r].configured ? '' : '(not configured)'}`);
  console.log(p.sovereign ? `  SOVEREIGN mode: model, image and audio calls are limited to ${process.env.SOVEREIGN_HOSTS}` : '  Sovereign mode off: set SOVEREIGN_HOSTS to restrict where data may be sent.');
  { const b = backupState(); console.log(b.at ? `  Last backup: ${new Date(b.at).toLocaleString('en-GB')} in ${b.dest}${b.error ? ' (the last try failed: ' + b.error + ')' : ''}` : `  No backup yet. One is made a minute after starting, in ${b.dest}. Or run: npm run backup`); }
  if (!db.get('SELECT id FROM users LIMIT 1')) console.log('  No users yet. Set ADMIN_NAME and ADMIN_PIN in .env, or run: node scripts/add-user.js');
});
