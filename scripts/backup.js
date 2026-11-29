// V0.18: npm run backup — copy SaDina's data now (SaDina also does this by itself once a day while it runs).
// Works whether SaDina is running or not. Where it goes: BACKUP_DIR in .env, otherwise SaDina-backups in your home folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { runBackup } from '../lib/backup.js';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url))), home = path.join(os.homedir(), 'SaDina-data');
if (fs.existsSync(path.join(home, '.env'))) try { process.loadEnvFile(path.join(home, '.env')); } catch {}
const data = process.env.DATA_DIR || (fs.existsSync(path.join(home, 'mpl.sqlite')) ? home : path.join(here, 'data'));
if (!fs.existsSync(path.join(data, 'mpl.sqlite'))) { console.error(`\n  No SaDina data found in ${data}.\n`); process.exit(1); }
const db = new DatabaseSync(path.join(data, 'mpl.sqlite'));
const r = runBackup(data, db); db.close();
if (r.error) { console.error(`\n  The backup did NOT work: ${r.error}\n  Where it tried: ${r.dest}\n  If that is an external drive, check it is plugged in.\n`); process.exit(1); }
console.log(`\n  Backup done: ${r.dest}\n  Database copy: ${path.basename(r.file)} (${Math.round(r.bytes / 1024)} KB), ${r.filesAdded} new photo and voice files.\n  The newest 30 days are kept.${process.env.BACKUP_DIR ? '' : '\n  This is on the same Mac. To keep a copy safe if the Mac is lost, set BACKUP_DIR in SaDina-data/.env to an external drive or iCloud Drive folder.'}\n`);
