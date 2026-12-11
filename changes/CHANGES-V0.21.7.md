# SaDina 0.21.7: save photos, text size, encryption, voice-only messages (11 December 2026)

## What's new

**⬇ Save a photo or video from a chat**

- Tap a photo to open it, then tap **⬇ Save** at the top. This replaces "Open".
- Or tap the words of a message that has a photo or video, then tap **⬇ Save photo** / **⬇ Save video**.
- A video in a chat also has **⬇ Save video** just under it.
- On an iPhone or Android phone, the share menu opens: choose **Save Image** or **Save Video** to put it in Photos.
- On a computer, it goes to Downloads.
- The file is named like `SaDina photo 2026-12-11 14.30.jpg`.
- Only people who can already see the photo can save it: the sender, the person it went to, or the group it was sent in.
- Photos on notes and to-dos can be saved the same way.

**🔠 Text size: Small, Medium or Large**

- **Settings (the cog) → Text size**, or in any chat: **⋯ → Text size**.
- Every word in SaDina gets bigger or smaller together, not just the chats.
- Large is 40% bigger than Medium; Small is a little smaller (88%).
- It goes with the person: sign in on another phone and it's already your size.
- Typing boxes never go below the size that makes an iPhone zoom in when you tap them.

**🔊 Messages to someone who uses voice only**

- Before this update, typed messages were already read out to voice-only people. Three things change:
  1. **The voice goes with the person.** In **Settings → Users**, open the person and pick **SaDina's voice** (April, Joanna, James, David, Priya or Ravi). Their phone uses it for messages and read-backs. Before, the voice was set on each phone, and voice-only people had no way to pick it, so it was always April.
  2. **Photos and videos are said too.** Before, a photo arrived silently. Now SaDina says "Jodi sent a photo. It says: the new sign is up" and opens the photo big on the screen. Videos work the same way.
  3. **New messages are read out by themselves** while the person has that chat open ("New message. Jodi says…"). SaDina waits until it isn't already talking or recording, and never reads a message twice.
- **The person writing sees it.** A chat with a voice-only person shows: "🔊 Vakasa uses voice only. SaDina reads your messages to them in Priya's voice."
- Spoken messages still play the sender's own recording, as before.
- Everyone can also pick their own voice in Settings, and it's now saved with them.

**🔒 Encryption**

- **Backups can now be encrypted.**
  1. Run `npm run backup-key`. It shows a new key once.
  2. Put the key in a password manager.
  3. Add `BACKUP_KEY=…` to `SaDina-data/.env`, or Railway → Variables, and restart.
  - From then on, every backup copy is locked with AES-256-GCM and ends in `.enc`.
  - Nobody can open a locked copy without the key, and any change to it is detected.
- **Settings → Backup** says **🔒 Encrypted (key 1a2b3c4d)** or **🔓 Not encrypted**.
- **To read a backup back:** `npm run restore`. It unlocks the newest copy, or one day's (`npm run restore -- 2026-12-01`), into a new folder in your home folder. It never touches SaDina-data itself.
- **Older copies:** `npm run backup -- --lock-old` locks the copies made before the key was set. Each one is checked before the unlocked copy is removed.
- **https only:** over https (Railway or `npm run share`), phones are now told to use this address only over https, so nothing is ever sent unencrypted to it.

## ⚠ The key

**If the key is lost, the encrypted backups can never be opened, by anyone, including us.** Keep it in a password manager, and keep a second copy somewhere safe that isn't with the backups.

If `BACKUP_KEY` is set but too short or mistyped, SaDina makes **no** backup and says why in Settings. It never makes a backup nobody can open.

## Encryption: what is and isn't covered

| | How it's protected |
|---|---|
| Phones ↔ SaDina | https (TLS) on Railway and with `npm run share`. Now https-only (HSTS). |
| Passwords | Never stored; only scrambled with scrypt. Sign-in keys are stored scrambled too. |
| Backups | **New:** AES-256-GCM with your `BACKUP_KEY`. |
| Live data on Railway (database, photos, voice notes) | Railway says all stored data is encrypted with AES-256 (its Trust Center lists the control). |
| Live data on the Mac | Turn on **FileVault** (System Settings → Privacy & Security). It covers the database, the photos and `.env`. |
| AI services (Claude, OpenAI voices) | Sent over https. They process what they are sent, as before (see "Keeping data on the Matanataki platform" in the README). |

**Why not end-to-end encryption, like WhatsApp?** With end-to-end encryption, only the two phones can read a message, and the server can't. SaDina's server has to read and hear things to do its job:

- turning speech into text;
- reading messages aloud to voice-only people;
- translating;
- checking receipts;
- letting managers approve.

End-to-end encryption would switch all of that off.

**Why not encrypt the live files inside SaDina too?** The key would have to sit on the same server as the files, so it would add little over Railway's encryption or FileVault. Backups are different: they leave the server, which is why they get their own key.

## Putting it on Railway

1. Upload the files of the `sadina-v0.21.7` folder as usual.
2. For encrypted backups: run `npm run backup-key` on the Mac, copy the `BACKUP_KEY=…` line, and add it under **Railway → Variables**.
3. Save the key in a password manager first.

## Safe to update

- **No data deleted or changed.** Two settings are added to each person: voice and text size. Both start empty, which means Medium and "chosen on their phone".
- **Backups stay unencrypted** until you set `BACKUP_KEY`.
- **Copies made before the key** are only locked when you run `--lock-old`.
- **No new packages.**

## Tests

- **Encrypted backup checks:** lock and unlock, wrong key, a changed file, a short key making no backup, `--lock-old`.
- **New API test:** save with the right file name; nobody else can save; text size and voice saved and checked; a manager sets a voice-only person's voice; the sender is told; https-only header over https only.
- **Result:** all 134 API tests pass.
- **Checked on a phone-sized screen:** chat at Small, Medium and Large; ⋯ → Text size; the viewer with Save; Save photo in the message menu (the file downloaded); the voice-only Messages screen showing the photo; Settings and Backup.
- **Not tried yet on a real phone:** the iPhone share menu (Save Image / Save Video), and how the read-aloud sounds with real voices. Mock mode uses the browser's voice.
