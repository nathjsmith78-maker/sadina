"""Unpack a zipped SaDina-data folder into a new data folder, for moving records from the Mac to an online copy.
Usage: python3 import_zip.py <zip file> <empty destination folder>
Only the database and the photo, receipt, voice and logo folders are taken. .env and everything else in the zip is ignored.
Prints JSON: {"ok": true, "users": n, "entries": n, "files": n} or {"ok": false, "error": "..."}.
"""
import json, os, re, sqlite3, sys, zipfile

KEEP_FILES = {'mpl.sqlite', 'mpl.sqlite-wal'}
KEEP_DIRS = {'receipts', 'voice', 'photos', 'logos'}
SAFE_NAME = re.compile(r'^[A-Za-z0-9._ \-()]+$')


def fail(msg):
    print(json.dumps({'ok': False, 'error': msg}))
    sys.exit(1)


def main(src, dest):
    if os.path.exists(dest) and os.listdir(dest):
        fail('The destination folder is not empty.')
    os.makedirs(dest, exist_ok=True)
    try:
        z = zipfile.ZipFile(src)
    except zipfile.BadZipFile:
        fail('That is not a zip file. In Finder, right-click SaDina-data and choose Compress.')
    names = [i for i in z.infolist() if not i.is_dir() and not i.filename.startswith('__MACOSX/')]
    # Find where mpl.sqlite sits: at the top of the zip, or inside one folder (SaDina-data/)
    dbs = [i.filename for i in names if i.filename.split('/')[-1] == 'mpl.sqlite' and i.filename.count('/') <= 1]
    if len(dbs) != 1:
        fail('No SaDina database (mpl.sqlite) found in the zip. Zip the SaDina-data folder from your home folder.')
    prefix = dbs[0][: -len('mpl.sqlite')]
    copied = 0
    for i in names:
        if not i.filename.startswith(prefix):
            continue
        rel = i.filename[len(prefix):]
        parts = rel.split('/')
        if len(parts) == 1 and parts[0] in KEEP_FILES:
            pass
        elif len(parts) == 2 and parts[0] in KEEP_DIRS and SAFE_NAME.match(parts[1]) and parts[1] not in ('.', '..') and not parts[1].startswith('._'):
            pass
        else:
            continue
        out = os.path.join(dest, *parts)
        if not os.path.realpath(out).startswith(os.path.realpath(dest) + os.sep):
            continue
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with z.open(i) as r, open(out, 'wb') as w:
            while True:
                b = r.read(1 << 20)
                if not b:
                    break
                w.write(b)
        if parts[0] in KEEP_DIRS:
            copied += 1
    # Check the database opens, is whole, and is a SaDina database; fold the -wal file into it
    try:
        con = sqlite3.connect(os.path.join(dest, 'mpl.sqlite'))
        ok = con.execute('PRAGMA integrity_check').fetchone()[0]
        if ok != 'ok':
            fail('The database in the zip is damaged: ' + str(ok))
        users = con.execute('SELECT COUNT(*) FROM users').fetchone()[0]
        try:
            entries = con.execute('SELECT COUNT(*) FROM entries').fetchone()[0]
        except sqlite3.Error:
            entries = None
        con.execute('PRAGMA wal_checkpoint(TRUNCATE)')
        con.close()
    except sqlite3.Error as e:
        fail('The database in the zip could not be read: ' + str(e))
    if users < 1:
        fail('The database in the zip has no people in it.')
    for f in ('mpl.sqlite-wal', 'mpl.sqlite-shm'):
        try:
            os.remove(os.path.join(dest, f))
        except FileNotFoundError:
            pass
    print(json.dumps({'ok': True, 'users': users, 'entries': entries, 'files': copied}))


if __name__ == '__main__':
    if len(sys.argv) != 3:
        fail('usage: import_zip.py <zip> <dest>')
    main(sys.argv[1], sys.argv[2])
