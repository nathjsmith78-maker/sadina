// Create a user from the command line:
//   node scripts/add-user.js "Vakasa Fuakilau" worker voice fj            (prints an invite link; no password needed)
//   node scripts/add-user.js "Jodi Smith" ceo full en "blue boat Savusavu"   (full profile with a password, at least 8 characters)
// Arguments: name role(worker|bookkeeper|manager|ceo) profile(voice|full) lang(en|fj|hif) [password] [title]
import { openDb } from '../lib/db.js';
import { authApi } from '../lib/auth.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const db = openDb(dir), auth = authApi(db);
const [name, role = 'worker', profile = 'full', lang = 'en', pin, title = ''] = process.argv.slice(2);
if (!name) { console.log('Usage: node scripts/add-user.js "Name" role profile lang [password] [title]'); process.exit(1); }
let ws = db.get('SELECT id FROM workspaces LIMIT 1');
if (!ws) { db.run('INSERT INTO workspaces(id,name,settings) VALUES(?,?,?)', 'default', 'Matanataki Pte Ltd', '{}'); ws = { id: 'default' }; }
const u = auth.createUser({ workspaceId: ws.id, name, role, profile, lang, pin: pin || null, title });
console.log(`Created ${u.name} (${u.role}, ${u.profile}, ${u.lang})`);
import { lanAddress } from '../lib/share.js';
const base = process.env.PUBLIC_URL || (lanAddress() ? `http://${lanAddress()}:${process.env.PORT || 3000}` : 'http://localhost:3000');   // V0.17.1: not localhost
console.log(`Phone setup link (valid 7 days, one use): ${base}/?invite=${auth.createInvite(u.id)}`);
