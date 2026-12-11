// V0.18 (review 8): a copy of SaDina's data somewhere else, made by itself once a day while SaDina runs (and any time with: npm run backup).
// - The database is copied with SQLite's own "VACUUM INTO", which makes a clean copy even while SaDina is writing to it.
//   One copy per day is kept, the newest 30.
// - Receipt photos, voice notes, people's photos and logos are copied once each (they never change), so each day only adds the new ones.
// - Where: BACKUP_DIR in .env (an external drive or a cloud folder such as iCloud Drive), otherwise SaDina-backups in the home folder.
//   A folder on the same Mac is better than nothing, but does not help if the Mac is lost; Settings says so.
// The .env file (passwords and keys) is not copied: keep your own safe copy of it.
//
// V0.21.7: encrypted backups. With BACKUP_KEY set (make one with: npm run backup-key), every copy is locked with AES-256-GCM before it is
// written, so a backup on iCloud Drive or an external drive cannot be read, or quietly changed, without the key. Locked copies end in
// ".enc". Read them back with: npm run restore. Without the key a locked backup is lost for good, so keep the key in a password manager,
// away from the backups. Copies made before the key was set stay as they were; npm run backup -- --lock-old locks them too.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const KEEP = 30, FOLDERS = ['receipts', 'voice', 'photos', 'logos', 'problems', 'media'];   // V0.21.4: chat and notes photos and videos   // V0.21.2: problem report screenshots
export const backupDir = () => process.env.BACKUP_DIR ? path.resolve(process.env.BACKUP_DIR.replace(/^~(?=$|\/)/, os.homedir())) : path.join(os.homedir(), 'SaDina-backups');
const stateFile = (data) => path.join(data, 'backup.json');
const day = () => new Intl.DateTimeFormat('en-CA', { timeZone: process.env.TZ || 'Pacific/Fiji' }).format(new Date());

// ---- the lock: "SDNENC1\n", a 12-byte random nonce, the locked bytes, then the 16-byte check (GCM tag). 36 bytes more than the file.
const MAGIC = Buffer.from('SDNENC1\n'), EXTRA = MAGIC.length + 12 + 16;
// The key: 32 random bytes written as base64 (npm run backup-key), or a long passphrase of your own (at least 20 characters).
export function backupKey(raw = process.env.BACKUP_KEY) {
  const k = String(raw || '').trim(); if (!k) return null;
  const b = Buffer.from(k, 'base64');
  if (b.length === 32 && /^[A-Za-z0-9+/]{43}=$/.test(k)) return b;
  if (k.length < 20) throw new Error('BACKUP_KEY is too short. Make one with: npm run backup-key');
  return crypto.scryptSync(k, 'sadina-backup-v1', 32);
}
export const keyId = (key) => crypto.createHash('sha256').update(key).digest('hex').slice(0, 8);   // shows which key a backup was made with, never the key
export function lock(buf, key) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  return Buffer.concat([MAGIC, iv, c.update(buf), c.final(), c.getAuthTag()]);
}
export const isLocked = (buf) => buf.length >= EXTRA && buf.subarray(0, MAGIC.length).equals(MAGIC);
export function unlock(buf, key) {
  if (!isLocked(buf)) throw new Error('not a locked SaDina backup file');
  const iv = buf.subarray(MAGIC.length, MAGIC.length + 12), tag = buf.subarray(buf.length - 16), body = buf.subarray(MAGIC.length + 12, buf.length - 16);
  const d = crypto.createDecipheriv('aes-256-gcm', key, iv); d.setAuthTag(tag);
  try { return Buffer.concat([d.update(body), d.final()]); } catch { throw new Error('wrong key, or the file was changed or damaged'); }
}
const writeAtomic = (file, buf) => { const tmp = file + '.part'; fs.writeFileSync(tmp, buf); fs.renameSync(tmp, file); };

export function readBackupState(data) {
  let s = {}; try { s = JSON.parse(fs.readFileSync(stateFile(data), 'utf8')); } catch {}
  const dest = backupDir(), sameDisk = !process.env.BACKUP_DIR;
  const ageDays = s.at ? (Date.now() - Date.parse(s.at)) / 86400000 : null;
  let keyOk = true; try { backupKey(); } catch { keyOk = false; }
  return { ...s, dest, sameDisk, ageDays, stale: ageDays == null || ageDays > 2 || !!s.error, encrypted: !!process.env.BACKUP_KEY && keyOk };
}

// db: an open node:sqlite DatabaseSync on mpl.sqlite
export function runBackup(data, db) {
  const dest = backupDir(), at = new Date().toISOString();
  try {
    if (path.resolve(dest).startsWith(path.resolve(data) + path.sep)) throw new Error('BACKUP_DIR must not be inside the data folder.');
    const key = backupKey();   // throws when the key is set but unusable: better no backup than one nobody can open
    const dbDir = path.join(dest, 'db'); fs.mkdirSync(dbDir, { recursive: true });
    const plain = path.join(dbDir, `mpl-${day()}.sqlite`), file = key ? plain + '.enc' : plain, tmp = plain + '.part';
    fs.rmSync(tmp, { force: true });
    db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
    if (key) { writeAtomic(file, lock(fs.readFileSync(tmp), key)); fs.rmSync(tmp, { force: true }); fs.rmSync(plain, { force: true }); }   // today's unlocked copy, if one was made earlier today, is replaced
    else fs.renameSync(tmp, file);
    const snaps = fs.readdirSync(dbDir).filter(f => /^mpl-\d{4}-\d{2}-\d{2}\.sqlite(\.enc)?$/.test(f)).sort();
    for (const f of snaps.slice(0, Math.max(0, snaps.length - KEEP))) fs.rmSync(path.join(dbDir, f), { force: true });
    let added = 0;
    for (const sub of FOLDERS) {
      const from = path.join(data, sub), to = path.join(dest, 'files', sub);
      if (!fs.existsSync(from)) continue; fs.mkdirSync(to, { recursive: true });
      for (const f of fs.readdirSync(from)) {
        const a = path.join(from, f);
        let st; try { st = fs.statSync(a); } catch { continue; }
        if (!st.isFile()) continue;
        const b = path.join(to, key ? f + '.enc' : f), want = key ? st.size + EXTRA : st.size;
        try { if (fs.statSync(b).size === want) continue; } catch {}
        if (key) writeAtomic(b, lock(fs.readFileSync(a), key)); else fs.copyFileSync(a, b);
        added++;
      }
    }
    const out = { at, dest, file, bytes: fs.statSync(file).size, filesAdded: added, kept: Math.min(KEEP, snaps.length), encrypted: !!key, keyId: key ? keyId(key) : null, error: null };
    fs.writeFileSync(stateFile(data), JSON.stringify(out, null, 1));
    return out;
  } catch (e) {
    let prev = {}; try { prev = JSON.parse(fs.readFileSync(stateFile(data), 'utf8')); } catch {}
    const out = { ...prev, dest, error: e.message, errorAt: at };
    try { fs.writeFileSync(stateFile(data), JSON.stringify(out, null, 1)); } catch {}
    return out;
  }
}

// npm run backup -- --lock-old: lock the unlocked copies made before BACKUP_KEY was set. Each one is locked, read back and checked
// against the original before the unlocked copy is removed. Only files in the backup folder are touched, never SaDina's own data.
export function lockOld(key, dest = backupDir()) {
  let locked = 0, skipped = 0;
  const walk = (dir) => { let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of list) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!e.isFile() || e.name.endsWith('.enc') || e.name.endsWith('.part') || e.name.startsWith('.')) continue;
      const buf = fs.readFileSync(p), out = p + '.enc', box = lock(buf, key);
      if (!unlock(box, key).equals(buf)) { skipped++; continue; }
      if (fs.existsSync(out)) { try { if (unlock(fs.readFileSync(out), key).equals(buf)) { fs.rmSync(p); locked++; continue; } } catch {} }
      writeAtomic(out, box); fs.rmSync(p); locked++;
    } };
  walk(path.join(dest, 'db')); walk(path.join(dest, 'files'));
  return { locked, skipped };
}
