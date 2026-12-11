// V0.21.7: npm run restore — unlock an encrypted backup into a new folder, ready to copy back into SaDina-data.
//   npm run restore                       uses BACKUP_DIR (or ~/SaDina-backups) and the newest database copy
//   npm run restore -- 2026-12-01         that day's database copy instead
//   npm run restore -- --from /path/to/SaDina-backups --to /path/to/folder
// It never writes into SaDina-data itself: it makes SaDina-restored-<date> in your home folder (or --to), and says what to copy where.
// It needs the BACKUP_KEY the backup was made with (from SaDina-data/.env, or type: BACKUP_KEY=... npm run restore).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { backupDir, backupKey, unlock, isLocked, keyId } from '../lib/backup.js';

const home = path.join(os.homedir(), 'SaDina-data');
if (!process.env.BACKUP_KEY && fs.existsSync(path.join(home, '.env'))) try { process.loadEnvFile(path.join(home, '.env')); } catch {}
const args = process.argv.slice(2), opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const from = opt('--from') ? path.resolve(opt('--from')) : backupDir(), dayWanted = args.find(a => /^\d{4}-\d{2}-\d{2}$/.test(a));
const fail = (m) => { console.error(`\n  ${m}\n`); process.exit(1); };

let key = null; try { key = backupKey(); } catch (e) { fail(e.message); }
const dbDir = path.join(from, 'db'); if (!fs.existsSync(dbDir)) fail(`No backup found in ${from}. Use --from to say where it is.`);
const snaps = fs.readdirSync(dbDir).filter(f => /^mpl-\d{4}-\d{2}-\d{2}\.sqlite(\.enc)?$/.test(f)).sort();
const pick = dayWanted ? snaps.filter(f => f.includes(dayWanted)).pop() : snaps.pop();
if (!pick) fail(dayWanted ? `No database copy for ${dayWanted} in ${dbDir}.` : `No database copy in ${dbDir}.`);
if (pick.endsWith('.enc') && !key) fail('This backup is encrypted. Put BACKUP_KEY in SaDina-data/.env, or run: BACKUP_KEY=your-key npm run restore');
const to = opt('--to') ? path.resolve(opt('--to')) : path.join(os.homedir(), `SaDina-restored-${pick.slice(4, 14)}`);
if (fs.existsSync(to) && fs.readdirSync(to).length) fail(`${to} is not empty. Choose another folder with --to.`);
fs.mkdirSync(to, { recursive: true });

const read = (p) => { const b = fs.readFileSync(p); return p.endsWith('.enc') ? unlock(b, key) : (isLocked(b) ? unlock(b, key) : b); };
try { fs.writeFileSync(path.join(to, 'mpl.sqlite'), read(path.join(dbDir, pick))); }
catch (e) { fs.rmSync(to, { recursive: true, force: true }); fail(`Could not open ${pick}: ${e.message}.${key ? ` This key is ${keyId(key)}; check it is the one the backup was made with.` : ''}`); }
let n = 0, bad = 0;
const filesDir = path.join(from, 'files');
if (fs.existsSync(filesDir)) for (const sub of fs.readdirSync(filesDir)) {
  const src = path.join(filesDir, sub); if (!fs.statSync(src).isDirectory()) continue;
  fs.mkdirSync(path.join(to, sub), { recursive: true });
  for (const f of fs.readdirSync(src)) {
    if (f.endsWith('.part')) continue;
    const name = f.replace(/\.enc$/, ''), out = path.join(to, sub, name);
    if (f.endsWith('.enc') && fs.existsSync(out)) continue;
    try { fs.writeFileSync(out, read(path.join(src, f))); n++; } catch { bad++; }
  }
}
console.log(`
  Restored into: ${to}
  Database: ${pick} · ${n} photo, video and voice files${bad ? ` · ${bad} could not be opened (wrong key or damaged)` : ''}

  To put it back: stop SaDina, then copy mpl.sqlite and the folders from there into ${home}
  (keep a copy of what is there first), and start SaDina again.
`);
