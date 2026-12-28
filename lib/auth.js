// Accounts, roles and sessions.
// worker     : sees and edits only their own records
// bookkeeper : reviews flagged records, approves, marks reimbursements paid
// manager    : sees everyone in the workspace (e.g. a co-op manager), can approve
// ceo        : everything, plus creating users and month-end sign-off
// admin      : V3. Runs the app (people, settings) with the same powers as the CEO, kept separate so the CEO role stays the CEO
import crypto from 'node:crypto';

export const ROLES = ['worker', 'bookkeeper', 'manager', 'ceo', 'admin'];
export const PROFILES = ['voice', 'full', 'text'];
// V0.12: the roles people see. Each works like one of the five built-in permission levels; the admin can add more.
export const DEFAULT_ROLES = [['Worker', 'worker'], ['Bookkeeper', 'bookkeeper'], ['Manager', 'manager'], ['C-suite', 'ceo'], ['Admin', 'admin'], ['Associate', 'worker'], ['Individual', 'worker']];
export const roleLabelOf = (u) => u.role_label || (DEFAULT_ROLES.find(([, b]) => b === u.role) || [u.role])[0];   // voice = voice and photo only, nothing to read or type; full = voice and text; text = typing only (V1.1)
// V1.1: Rotuman added, and "all" = the person may speak any of the four; the language is then detected from what they say.
export const LANGS = { en: 'English', fj: 'Fijian (Vakaviti)', hif: 'Fiji Hindi', rtm: 'Rotuman', all: 'All four (English, Vakaviti, Fiji Hindi, Rotuman)' };
// V0.14: three levels. User (worker), manager (bookkeeper, manager and C-suite all work at this level) and admin.
// Two jobs stay tied to their role: only the bookkeeper marks reimbursements paid, only C-suite signs off the month (and the admin,
// who can do everything). Admin only: making or removing admins, switching users off, assistant levels, the speech training set,
// deleting someone else's unapproved receipt, and the full audit log.
export const MANAGERS = ['bookkeeper', 'manager', 'ceo', 'admin'];
export const levelOf = (u) => (u.role === 'admin' ? 'admin' : MANAGERS.includes(u.role) ? 'manager' : 'user');
const mgr = (u) => MANAGERS.includes(u.role);
export const can = {
  seeAll: mgr, approve: mgr, review: mgr,
  markPaid: (u) => ['bookkeeper', 'admin'].includes(u.role),
  manageUsers: mgr,                       // workspace settings, reminders
  editPeople: mgr,                        // V0.14: managers add and edit users and roles too (not admins, see adminOnly)
  overrideClock: mgr,                     // clock times stay as tapped; only a manager can change them
  personExport: mgr,
  signOff: (u) => ['ceo', 'admin'].includes(u.role),
  adminOnly: (u) => u.role === 'admin',
};
// V0.14: passwords. At least 8 characters, any letters, numbers or signs. A PIN set before V0.14 still signs in, and the person is
// then asked to choose a password.
export const PASSWORD_MIN = 8;
export function checkPassword(p) {
  p = String(p ?? '');
  if (p.length < PASSWORD_MIN) throw new Error(`Your password needs at least ${PASSWORD_MIN} characters.`);
  if (p.length > 128) throw new Error('That password is too long.');
  if (/^(.)\1+$/.test(p) || /^(?:12345678|123456789|password|qwertyui|11111111|00000000)/i.test(p)) throw new Error('That password is too easy to guess. Try a few words together.');
  return p;
}

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const scrypt = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString('hex');
const DAY = 86400000;
// V0.12: "Mere Vula" -> first "Mere", last "Vula"; or build the full name from the two parts.
export function splitName(name, first, last) {
  first = String(first ?? '').trim(); last = String(last ?? '').trim();
  if (first || last) return { first, last, name: [first, last].filter(Boolean).join(' ') };
  const n = String(name || '').trim().replace(/\s+/g, ' '), i = n.indexOf(' ');
  return { name: n, first: i < 0 ? n : n.slice(0, i), last: i < 0 ? '' : n.slice(i + 1) };
}
export const normEmail = (e) => String(e || '').trim().toLowerCase();
// V0.13: a mobile number, kept as typed apart from spaces and dashes (for example +679 912 3456 becomes +6799123456)
export const normPhone = (p) => String(p || '').trim().replace(/[\s().-]/g, '');
export const validPhone = (p) => !p || /^\+?\d{6,15}$/.test(normPhone(p));
export const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail(e));

export function authApi(db, fileSecret = crypto.randomBytes(32)) {
  // V0.18 (review 10): pictures, receipts and recordings are opened with a file key, not the sign-in key. A file key only opens files,
  // lasts 12 hours, and stops working when that phone signs out.
  const FILE_HOURS = 12;
  const fileMac = (h, exp) => crypto.createHmac('sha256', fileSecret).update(h + '.' + exp).digest('base64url').slice(0, 32);
  function fileKey(token) { const h = sha(token), exp = Date.now() + FILE_HOURS * 3600000; return `${h.slice(0, 24)}.${exp}.${fileMac(h, exp)}`; }
  function userFromFileKey(k) {
    const [pre, exp, mac] = String(k || '').split('.'); if (!pre || !exp || !mac || Number(exp) < Date.now()) return null;
    const s = db.get('SELECT * FROM sessions WHERE substr(token_hash,1,24)=? AND expires_at>?', pre, new Date().toISOString());
    if (!s) return null;
    const want = Buffer.from(fileMac(s.token_hash, exp)), got = Buffer.from(mac);
    if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
    return db.get('SELECT * FROM users WHERE id=? AND active=1', s.user_id) || null;
  }
  const publicUser = (u) => u && ({ id: u.id, workspaceId: u.workspace_id, name: u.name, role: u.role, profile: u.profile, lang: u.lang, title: u.title, autonomy: u.autonomy ?? 0, org: u.org || '', email: u.email || '', phone: u.phone || '', hasPin: !!u.pin_hash, needsPassword: !!u.pin_hash && !u.password_set && u.profile !== 'voice', level: levelOf(u), dob: u.dob || '', hasPhoto: !!u.photo, photoV: u.photo || '',
    firstName: u.first_name || '', lastName: u.last_name || '', roleLabel: roleLabelOf(u), speechConsent: !!u.speech_consent, voice: u.voice || '', textSize: u.text_size || 'm' });

  function createUser({ workspaceId, name, firstName, lastName, roleLabel = '', role = 'worker', profile = 'full', lang = 'en', title = '', pin = null, org = '', email = '', phone = '', legacyPin = false }) {
    // V0.12: first and last name are kept separately; the full name is still used to sign in and everywhere else
    const nm = splitName(name, firstName, lastName); name = nm.name; if (!name) throw new Error('Name required');
    if (!ROLES.includes(role)) throw new Error('Unknown role');
    if (!PROFILES.includes(profile)) throw new Error('Unknown profile');
    if (!LANGS[lang]) throw new Error('Unknown language');
    if (pin != null && !legacyPin) checkPassword(pin);
    const id = crypto.randomUUID(), salt = crypto.randomBytes(16).toString('hex');
    db.run('INSERT INTO users(id,workspace_id,name,role,profile,lang,title,pin_salt,pin_hash,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
      id, workspaceId, name.trim(), role, profile, lang, title, pin ? salt : null, pin ? scrypt(pin, salt) : null, new Date().toISOString());
    if (org) db.run('UPDATE users SET org=? WHERE id=?', String(org).trim(), id);
    if (email) db.run('UPDATE users SET email=? WHERE id=?', normEmail(email), id);
    if (phone) db.run('UPDATE users SET phone=? WHERE id=?', normPhone(phone), id);
    db.run('UPDATE users SET first_name=?, last_name=?, role_label=? WHERE id=?', nm.first, nm.last, String(roleLabel || '').trim(), id);
    db.run('UPDATE users SET speech_consent=1 WHERE id=?', id);   // V0.13.1: on unless they turn it off in Settings
    if (pin && !legacyPin) db.run('UPDATE users SET password_set=1 WHERE id=?', id);
    return db.get('SELECT * FROM users WHERE id=?', id);
  }
  // V3: the administrator can rename someone or reset their PIN.
  // V0.14: a password (kept in the same columns the PIN used, hashed with scrypt; never stored as typed).
  function setPin(id, pin, keep = null) {
    checkPassword(pin);
    const salt = crypto.randomBytes(16).toString('hex');
    db.run('UPDATE users SET pin_salt=?,pin_hash=?,password_set=1 WHERE id=?', salt, scrypt(pin, salt), id);
    endSessions(id, keep);   // V0.18 (review 3): a new password signs the person out everywhere else
  }
  // V0.18: end a person's sessions, keeping one (the phone that is asking) if given
  function endSessions(id, keepToken = null) {
    return Number(keepToken ? db.run('DELETE FROM sessions WHERE user_id=? AND token_hash<>?', id, sha(keepToken)).changes : db.run('DELETE FROM sessions WHERE user_id=?', id).changes);
  }
  function newSession(userId, days) {
    const token = crypto.randomBytes(32).toString('base64url');
    db.run('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)', sha(token), userId, new Date(Date.now() + days * DAY).toISOString());
    return token;
  }
  // V4: sign in with an email address. A name still works, for anyone who has no email set yet.
  function findLogin(workspaceId, login) {
    const l = String(login || '').trim(); if (!l) return null;
    return db.get('SELECT * FROM users WHERE workspace_id=? AND active=1 AND ((email<>\'\' AND email=?) OR lower(name)=lower(?))', workspaceId, normEmail(l), l);
  }
  function loginPin(workspaceId, login, pin) {
    const u = findLogin(workspaceId, login);
    if (!u || !u.pin_hash) return null;
    const a = Buffer.from(scrypt(pin, u.pin_salt)), b = Buffer.from(u.pin_hash);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return { token: newSession(u.id, 30), user: publicUser(u) };
  }
  // One-time link set up by an admin. The phone stays signed in for 180 days, so someone who cannot
  // read never has to type a name or PIN.
  function createInvite(userId, hours = 24 * 7) {
    const token = crypto.randomBytes(24).toString('base64url');
    db.run('INSERT INTO invites(token_hash,user_id,expires_at) VALUES(?,?,?)', sha(token), userId, new Date(Date.now() + hours * 3600000).toISOString());
    return token;
  }
  function redeemInvite(token) {
    const inv = db.get('SELECT * FROM invites WHERE token_hash=?', sha(String(token)));
    if (!inv || inv.used_at || inv.expires_at < new Date().toISOString()) return null;
    const u = db.get('SELECT * FROM users WHERE id=? AND active=1', inv.user_id);
    if (!u) return null;
    db.run('UPDATE invites SET used_at=? WHERE token_hash=?', new Date().toISOString(), inv.token_hash);
    return { token: newSession(u.id, 180), user: publicUser(u) };
  }
  function userFromToken(token) {
    if (!token) return null;
    const s = db.get('SELECT * FROM sessions WHERE token_hash=?', sha(token));
    if (!s || s.expires_at < new Date().toISOString()) return null;
    return db.get('SELECT * FROM users WHERE id=? AND active=1', s.user_id) || null;
  }
  const logout = (token) => db.run('DELETE FROM sessions WHERE token_hash=?', sha(token));

  // Express middleware: attaches req.user (raw row) and req.ws (workspace id). The sign-in key comes in the header only.
  // V0.18: <img> and <audio> use ?k=, a file key that opens only these GET addresses.
  const FILE_PATHS = [/^\/users\/[^/]+\/photo$/, /^\/receipts\/[^/]+\/image$/, /^\/voice\/[^/]+\/audio$/, /^\/logo$/, /^\/problems\/[^/]+\/image$/, /^\/media\/[^/]+$/];   // V0.21.4: chat and notes photos and videos   // V0.21.2: problem screenshots
  function middleware(req, res, next) {
    const h = req.get('authorization') || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    const viaFile = !token && req.method === 'GET' && req.query.k && FILE_PATHS.some(r => r.test(req.path));
    const u = viaFile ? userFromFileKey(req.query.k) : userFromToken(token);
    if (!u) return res.status(401).json({ error: 'Please sign in' });
    req.user = /matanataki/i.test(u.org || '') && process.env.MATANATAKI_LANGUAGES !== '1' ? { ...u, savedLang: u.lang, lang: 'en' } : u;   // V0.22.3: Matanataki in English only
    req.ws = u.workspace_id; req.token = token;
    next();
  }
  const require_ = (perm) => (req, res, next) => (can[perm](req.user) ? next() : res.status(403).json({ error: 'Not allowed for your role' }));

  return { fileKey, userFromFileKey, createUser, setPin, endSessions, findLogin, loginPin, createInvite, redeemInvite, userFromToken, logout, middleware, require: require_, publicUser };
}
