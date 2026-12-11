// V0.21.7: npm run backup-key — make a new key for encrypted backups. It is printed once and kept nowhere else.
import crypto from 'node:crypto';
import { keyId } from '../lib/backup.js';

const k = crypto.randomBytes(32), b64 = k.toString('base64');
console.log(`
  A new backup key (keep it secret):

    BACKUP_KEY=${b64}

  1. Save it in a password manager (or print it and lock it away). It is NOT kept anywhere else.
     Without it, encrypted backups can never be opened, by anyone, including you.
  2. Add the line above to SaDina-data/.env on the Mac, or to Railway > Variables.
  3. Restart SaDina. Settings > Backup then says "Encrypted" with key ${keyId(k)}.
  4. Optional: lock the copies made before today with:  npm run backup -- --lock-old
`);
