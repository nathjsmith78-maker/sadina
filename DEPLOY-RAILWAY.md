# Putting SaDina online with Railway

This gets SaDina running online, so it no longer needs your Mac switched on.
Your Mac copy and its data are not touched. Keep using the Mac until the online copy is working.

## 1. Put the code on GitHub (private)
1. On github.com, click **+** (top right) > **New repository**.
2. Name it `sadina`, choose **Private**, and click **Create repository**.
3. On the next page, click **uploading an existing file**.
4. Open the unzipped `sadina-v0.20.4` folder in Finder, select everything inside it (Command+A), and drag it onto the page.
   Do not upload a `data` folder, an `.env` file or anything from `SaDina-data`. This zip contains none of them.
5. Click **Commit changes**.

## 2. Create the app on Railway
1. On railway.com, click **New Project** > **Deploy from GitHub repo**, allow Railway to see your GitHub, and pick `sadina`.
2. Railway finds the `Dockerfile` and starts building. The first build may fail or start empty. That's fine, keep going.

## 3. Add the permanent disk (the most important step)
1. In the project, right-click the empty canvas (or press Command+K) and choose **Volume**. Attach it to the `sadina` service.
2. Set the **mount path** to exactly: `/var/sadina`

Records, receipts, voice notes and daily backups all go on this disk. Without it, every update wipes the data.

## 4. Add the settings (instead of .env)
In the `sadina` service, open **Variables** and add the settings from your `.env` file, one per line, using **Raw Editor**:
```
ADMIN_NAME=...
ADMIN_PASSWORD=...
ADMIN_EMAIL=...
ORGANISATION=Matanataki Pte Ltd
TZ=Pacific/Fiji
ANTHROPIC_API_KEY=...
```
Add any others you use (SMTP_..., TWILIO_..., STT_..., TTS_...). Leave these lines out:
- `STT_BASE_URL=http://127.0.0.1:8080...` and `TTS_BASE_URL=http://127.0.0.1:8880...`. Those are Whisper and Kokoro on your Mac and won't work online. Use a hosted speech service (e.g. `STT_BASE_URL=https://api.openai.com/v1`, `STT_API_KEY=` your OpenAI key, `STT_MODEL=whisper-1`), or leave speech out for now.
- `DATA_DIR`, `BACKUP_DIR`, `PORT`, `TRUST_PROXY`. The Dockerfile already sets these.

## 5. Get the web address
1. In the service, open **Settings** > **Networking** > **Generate Domain**. You get an address like `https://sadina-production.up.railway.app`.
2. Back in **Variables**, add `PUBLIC_URL=` that address, so invite and password-reset links point to it.
3. Railway restarts the app. Open the address and sign in with ADMIN_NAME / ADMIN_PASSWORD.

## Your existing records
The online copy starts empty. Moving your Mac's records onto it is a separate step, so don't invite staff to the online copy yet,
or records will be split between the two. Until then, the Mac stays the real copy.

## Cost
Railway gives trial credit to start. After that, the Hobby plan (about US$5 a month) is needed to keep it running with the disk.

## Backups
SaDina makes a daily copy in `/var/sadina/backups`. That's on the same Railway disk, so it protects against mistakes
but not against losing the Railway account. Every so often, also download an export from the app.
