# Online hosting changes (on top of V0.20.4)
- Dockerfile: Node 22 + Python 3 (openpyxl, pillow); data on a volume at /var/sadina (DATA_DIR=/var/sadina/data, BACKUP_DIR=/var/sadina/backups).
- server.js: TRUST_PROXY setting. Unset = 'loopback' as before (Mac + cloudflared); the Dockerfile sets 1 for a cloud host's proxy.
- .gitignore: the whole data/ folder, SQLite files and filekey.secret are kept out of git (before, only data/db.json was).
- .dockerignore, DEPLOY-RAILWAY.md added.
