# SaDina Assistant (working name; v2 of the MPL Assistant)

**Version 0.22.4 (sadinaOS 0.22.4, pilot, 29 December 2026).** What changed is in `changes/CHANGES-V0.22.4.md`, `changes/CHANGES-V0.22.3.md`, `changes/CHANGES-V0.22.2.md`, `changes/CHANGES-V0.22.1.md`, `changes/CHANGES-V0.22.md`, `changes/CHANGES-V0.21.8.md`, `changes/CHANGES-V0.21.7.md` and the earlier 0.21 notes. With every new version, add a line to `lib/releases.js` (the date and what's new): the app shows it after an update; every earlier version's notes are in the `changes` folder.

Installable web app (PWA) for recording the MPL timesheet, petty cash and reimbursements by voice, text or receipt photo, with a voice-only profile for people who cannot read, and export into the MPL workbook.

## Run it
```
npm install
cp .env.example .env      # set ADMIN_NAME / ADMIN_PASSWORD and a key, or MOCK=1 to try it
npm run keep-data         # once: keeps data and .env in ~/SaDina-data, used by every later version
npm start                 # http://localhost:3000 (phones on the same Wi-Fi: the address Terminal shows)
npm run share             # also a secure https address for phones anywhere (needs: brew install cloudflared); it stays the same across restarts of SaDina
npm run share:new         # the same, with a brand-new address
npm run backup            # V0.18: copy the data to BACKUP_DIR now (SaDina also does it daily)
npm run backup-key        # V0.21.7: make a key so backups are encrypted (BACKUP_KEY in .env, and in a password manager)
npm run restore           # V0.21.7: unlock an encrypted backup into a new folder
npm test                  # rule tests, agent guardrail tests + a full API test in mock mode
```
Needs Node 22.13+ and Python 3 with `openpyxl` (export) and `pillow` (the company logo in Excel files). Data lives in `SaDina-data` in your home folder once `npm run keep-data` has been run (before that, in `data/` here): a SQLite file, receipt photos, kept voice notes, and `.env`.

**Backup (V0.18):** SaDina copies its data once a day while it runs, and `npm run backup` does it now. Copies go to `BACKUP_DIR` (set it in `SaDina-data/.env` to an external drive or iCloud Drive folder), otherwise `SaDina-backups` in your home folder. The newest 30 daily database copies are kept. `.env` is not copied: keep your own safe copy of it. To restore, stop SaDina and copy a `db/mpl-YYYY-MM-DD.sqlite` back to `SaDina-data/mpl.sqlite` and the `files/` folders back into `SaDina-data`.

**Encryption (V0.21.7):** everything between phones and SaDina travels over https (Railway, or `npm run share`), and phones are told to use https only. Passwords are never stored, only scrambled (scrypt). With `BACKUP_KEY` set (`npm run backup-key`), every backup copy is encrypted with AES-256-GCM and ends in `.enc`; `npm run restore` unlocks one into a new folder, and `npm run backup -- --lock-old` encrypts copies made before the key was set. **Lose the key and the encrypted backups are gone for good**: keep it in a password manager, away from the backups. The live data (database, photos, voice notes) is protected by the disk it is on: turn on FileVault on the Mac; Railway says it encrypts all stored data with AES-256 (its Trust Center lists the control). Messages are not end-to-end encrypted, because SaDina itself has to hear, read and check them (speech to text, read-back, translation, receipt checks, approvals).

## People, roles and profiles
- First start creates the administrator from `ADMIN_NAME` / `ADMIN_PASSWORD`. Log in, then **Settings (cog) > Users** to add others. Passwords are at least 8 characters; an old PIN logs in once and then asks for a password.
- **Consent first (V0.21.8):** everyone except the admin answers the pilot consent (FPIC) before anything else opens. It says the admin can see what is in their account. A no keeps SaDina shut, and the admin gets a Chat message saying who said no and how to reach them. To ask everyone again after changing the words, change `FPIC_VERSION` in `server.js`.
- Three levels (V0.14): **user** (Worker: own records only), **manager** (Bookkeeper, Manager, C-suite: see their organisation, approve, add and edit users and roles) and **admin**. V0.18: only the admin gives or takes away C-suite and Bookkeeper, nobody but the admin changes their own role, and a manager sets passwords for workers only. Only the Bookkeeper marks paid; only C-suite signs off the month (the admin can do both). Admin only: making or removing admins, deleting others' unapproved receipts, everything across organisations. V0.21.8: managers and C-suite also switch users off, set the assistant, and see the audit log and speech training set, for their own organisation. Organisations never see each other, in Chat too: people see and message their own organisation and the admin.
- Profiles: **full** (screens, typing, editing) or **voice** (no text at all: big mic, camera, tick and cross, everything spoken).
- A voice-only person signs in with a one-time **phone link** (no name or password to type); the phone stays signed in 180 days. From the command line: `node scripts/add-user.js "Name" worker voice fj`.
- Languages per person: English, Fijian (Vakaviti), Fiji Hindi, Rotuman. Voice-only people can send a message in English (translated, read back, labelled). The language is used for speech recognition and for the spoken read-back.

## How a record is made
1. The person speaks (or types, or photographs a receipt). The recording is **kept**.
2. The app proposes the record and **reads it back**; nothing is saved until the person says yes (tick, or "yes" / "io" / "haan").
3. The server saves it with an owner and a unique id. A retry of the same upload returns the same record, never a second one.
4. Checks run: receipt versus what was said, VAT, duplicates, odd hours, overlaps, large amounts, no receipt. A record with any flag goes to the **Review** tab with the kept voice note or photo. Records with no flag do not.
5. A bookkeeper or manager approves (never their own claim, except the CEO, which is recorded) and the bookkeeper marks reimbursements paid. The worker is told by voice next time the app opens.
6. The CEO signs off the month. Everything is in a tamper-evident audit log.

## Daily reports (V0.21)
Each organisation uses one of two types of **Daily Report**, chosen in **Settings > Daily report and spreadsheets** (or the report's Setup) by C-suite or the admin:
- **Hospitality** (cafes and restaurants, e.g. Koto's co-op restaurant): sales and the cash check, kitchen, costs, complaints, accidents, VAT so far. Unchanged from V0.15–V0.20.
- **General** (Matanataki Pte Ltd and other offices): who worked and when, every payment made and how it was paid (petty cash, personal funds to reimburse, company card or bank, owed to a supplier), what is owed back to whom, petty cash, what is outstanding, and comments from the staff with their names. No VAT. Receipts log into it by themselves. Staff add comments from Home ("Today's report"). The **Monthly Report** adds up the month; the manager, C-suite or the admin makes it.

## The assistant (agent-ready foundation, off by default)
Today's capture is a fixed workflow. The assistant layer adds a model that can decide what to look up or ask next, inside hard limits. Every person starts at **level 0 (off)**; an administrator sets it per person in **More > People**.
- **Level 1** asks one spoken follow-up question at a time and looks things up (past records, categories, the week so far, duplicate check).
- **Level 2** also remembers simple habits (usual card or cash, usual category for a shop, usual hours). The person can see and delete these in **More**. Only an allow-list of keys can be stored, never free text.
- **Level 3** also sends spoken reminders (no hours logged by 4pm, claims waiting over 3 days), at most once per day each.
- **Guardrails in code, not in the prompt:** no tool exists that saves, edits, deletes, approves or pays; the model can only *propose*. A record is created by `/api/agent/confirm` after the person's own yes, with their own sign-in and the proposal id as the unique id (a retry makes no second record). Tools are scoped to the person's own records. Unknown tools, bad arguments and attempts above a person's level are refused and logged. A turn is capped (steps, tool calls, time) and each person has a daily cap (`AGENT_DAILY_TURNS`, default 60).
- **Models:** uses the `PARSE_*` role. Claude uses native tool calling; any OpenAI-compatible server that supports function calling works for open models. Sovereign mode applies. Tool calling quality varies a lot between open models: test before enabling for real people.
- **Tested with a stand-in model only.** Real models, real voices and real Vakaviti have not been tried. Start at level 1 with one person and watch the audit log.

## How the pieces fit
The SaDina Assistant is the front end: capture by voice, photo and text; checks and approvals; records, audit log and export. It is built on the **Matanataki platform**, meaning the underlying AI service the assistant talks to: either **Claude Enterprise** (reached through its API) or the **ChatVLM / Tensor AI** open-model solution. Matanataki does not own that platform; it is the first organisation to use the assistant on it. Which one is used is chosen with the `PARSE_`, `VISION_`, `STT_` and `TTS_` settings, not by changing code. Each organisation's data is its own (one workspace per organisation). **Not built yet:** an endpoint that lets a chat tool such as Claude chat connect *beside* the app (an MCP endpoint offering the same look-up and propose tools, with the same rule that nothing can approve or pay). The name "SaDina" (Fijian "sa dina", roughly "right!" or "truly!") has not been cleared for trademark use.

## Keeping data on the Matanataki platform
Set `SOVEREIGN_HOSTS` to the web address(es) of the Matanataki platform. The app then refuses any call to a host not listed and does not offer browser dictation (which usually sends audio to the browser maker). Point the four `_BASE_URL` settings at the platform. Note that this only keeps data where the platform keeps it: with Claude Enterprise the data is processed by Anthropic, whereas an open-model solution running on hardware you control stays inside. Check which applies before promising anyone that data stays in-house.

## What is not built yet
- Offline capture and sync (records need a connection; the unique ids make this safe to add).
- Spoken prompts in Fijian and Fiji Hindi (system phrases are English; add recordings or text to `public/voice.js`). Read-back of a record in Fijian or Hindi is written by the model and is unverified.
- Co-op data ownership across organisations (one workspace per organisation exists; rules for what a parent organisation can see do not).
- Xero, TeamGantt and other integrations; payroll, tax and pension.
- Push notifications (notices are spoken when the app opens).
- Per-user language training or tuning of speech models.

---
**Attestation:** Claude (Anthropic) drafted this document at my instruction, working from the MPL workbook templates, Nathan Smith's Solution Direction document and our conversation. I directed the content, and the decisions in it are mine. (Jodi Smith)
