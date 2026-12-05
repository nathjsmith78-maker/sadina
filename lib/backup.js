// V0.18 (review 8): a copy of SaDina's data somewhere else, made by itself once a day while SaDina runs (and any time with: npm run backup).
// - The database is copied with SQLite's own "VACUUM INTO", which makes a clean copy even while SaDina is writing to it.
//   One copy per day is kept, the newest 30.
// - Receipt photos, voice notes, people's photos and logos are copied once each (they never change), so each day only adds the new ones.
// - Where: BACKUP_DIR in .env (an external drive or a cloud folder such as iCloud Drive), otherwise SaDina-backups in the home folder.
//   A folder on the same Mac is better than nothing, but does not help if the Mac is lost; Settings says so.
// The .env file (passwords and keys) is not copied: keep your own safe copy of it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const KEEP = 30, FOLDERS = ['receipts', 'voice', 'photos', 'logos', 'problems', 'media'];   // V0.21.4: chat and notes photos and videos   // V0.21.2: problem report screenshots
export const backupDir = () => process.env.BACKUP_DIR ? path.resolve(process.env.BACKUP_DIR.replace(/^~(?=$|\/)/, os.homedir())) : path.join(os.homedir(), 'SaDina-backups');
const stateFile = (data) => path.join(data, 'backup.json');
const day = () => new Intl.DateTimeFormat('en-CA', { timeZone: process.env.TZ || 'Pacific/Fiji' }).format(new Date());

export function readBackupState(data) {
  let s = {}; try { s = JSON.parse(fs.readFileSync(stateFile(data), 'utf8')); } catch {}
  const dest = backupDir(), sameDisk = !process.env.BACKUP_DIR;
  const ageDays = s.at ? (Date.now() - Date.parse(s.at)) / 86400000 : null;
  return { ...s, dest, sameDisk, ageDays, stale: ageDays == null || ageDays > 2 || !!s.error };
}

// db: an open node:sqlite DatabaseSync on mpl.sqlite
export function runBackup(data, db) {
  const dest = backupDir(), at = new Date().toISOString();
  try {
    if (path.resolve(dest).startsWith(path.resolve(data) + path.sep)) throw new Error('BACKUP_DIR must not be inside the data folder.');
    const dbDir = path.join(dest, 'db'); fs.mkdirSync(dbDir, { recursive: true });
    const file = path.join(dbDir, `mpl-${day()}.sqlite`), tmp = file + '.part';
    fs.rmSync(tmp, { force: true });
    db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
    fs.renameSync(tmp, file);
    const snaps = fs.readdirSync(dbDir).filter(f => /^mpl-\d{4}-\d{2}-\d{2}\.sqlite$/.test(f)).sort();
    for (const f of snaps.slice(0, Math.max(0, snaps.length - KEEP))) fs.rmSync(path.join(dbDir, f), { force: true });
    let added = 0;
    for (const sub of FOLDERS) {
      const from = path.join(data, sub), to = path.join(dest, 'files', sub);
      if (!fs.existsSync(from)) continue; fs.mkdirSync(to, { recursive: true });
      for (const f of fs.readdirSync(from)) {
        const a = path.join(from, f), b = path.join(to, f);
        let st; try { st = fs.statSync(a); } catch { continue; }
        if (!st.isFile()) continue;
        try { if (fs.statSync(b).size === st.size) continue; } catch {}
        fs.copyFileSync(a, b); added++;
      }
    }
    const out = { at, dest, file, bytes: fs.statSync(file).size, filesAdded: added, kept: Math.min(KEEP, snaps.length), error: null };
    fs.writeFileSync(stateFile(data), JSON.stringify(out, null, 1));
    return out;
  } catch (e) {
    let prev = {}; try { prev = JSON.parse(fs.readFileSync(stateFile(data), 'utf8')); } catch {}
    const out = { ...prev, dest, error: e.message, errorAt: at };
    try { fs.writeFileSync(stateFile(data), JSON.stringify(out, null, 1)); } catch {}
    return out;
  }
}
