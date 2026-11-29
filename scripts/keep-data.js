// V0.15.3: npm run keep-data
// Copies this folder's data (and .env) to SaDina-data in your home folder, once. From then on every SaDina version uses it by itself:
// unzip a new version, npm install, npm start. Nothing to copy. This folder is left as it was, as a backup.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url))), src = path.join(here, 'data'), dest = path.join(os.homedir(), 'SaDina-data');
if (fs.existsSync(path.join(dest, 'mpl.sqlite'))) {
  console.log(`\n  ${dest} already has SaDina's data, so nothing was copied. SaDina uses that folder.\n`); process.exit(0);
}
if (!fs.existsSync(path.join(src, 'mpl.sqlite'))) {
  console.error(`\n  There is no data in ${src}. Run this in the SaDina folder that has your people in it.\n`); process.exit(1);
}
fs.mkdirSync(dest, { recursive: true });
fs.cpSync(src, dest, { recursive: true });
if (fs.existsSync(path.join(here, '.env')) && !fs.existsSync(path.join(dest, '.env'))) fs.copyFileSync(path.join(here, '.env'), path.join(dest, '.env'));
const n = fs.readdirSync(dest).length;
console.log(`\n  Done. Your data${fs.existsSync(path.join(dest, '.env')) ? ' and .env are' : ' is'} now in ${dest} (${n} items).
  Stop SaDina (Control-C) if it is running, then npm start. Terminal will say "Data: ${dest}".
  From now on, for a new version: unzip it, npm install, npm start. No copying.
  The old folder is untouched; keep it for a while as a backup.\n`);
