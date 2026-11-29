# SaDina Assistant V0.14: what changed (sadinaOS 0.14.0)

From Nathan's notes on setting up 0.13.2 (23 November 2026). The numbers match the review list.

## Setup and access
1. **Permanent link: not done yet.** It needs a named Cloudflare tunnel on your Cloudflare account and a web address. We'll set it up together. Until then, the quick tunnel gives a new trycloudflare.com link each time it restarts.
2. **`npm run voice` is fixed.** It now installs Kokoro's add-ons itself (`uv sync --extra cpu`, the step that fixed it on 23 November) before starting.

## Log in
3. The sign-in screen says **"Log in"**.
4. **Forgot PIN stays.** The line "No email yet? Your name works too…" is gone. The box is now labelled "Email or name", so typing your name still works.

## Voices
5. Settings says **"Voices"**.
6. **Names:** April (US), Jennifer (UK), James (US), David (UK). David now uses Kokoro's bm_lewis voice. Every Kokoro request also says which accent to use (British or American), which should stop the UK voices sounding American. If David still doesn't sound right, try another in `.env`, for example `TTS_VOICE_UK_M=bm_george` or `bm_daniel`.
7. **The Australian voices are gone.** April (US) is the voice on every phone until someone picks another, Vicus's included.

## Bottom bar and Home
8. **Bottom bar: Home, Chat, Shares.** **Home: three big buttons:** Notes, Schedule & timesheets, Receipts. Settings stays at the top right. New messages show as a red number on the Chat button. While you are in Notes, Schedule or Receipts, Home stays lit.

## For whoever runs the Mac
- Tests: 67 API tests and the unit tests pass. The screens were checked in a phone-sized browser in mock mode.

---

# Second round (24 November 2026): the V0.14 change list

From the change list agreed with Nathan on 24 November 2026. The version shows in **Account, General** as **sadinaOS 0.14.0**; it comes from `package.json`, so bump it there with every change.

## Log-in page
- The whole page is orange, with the sand dollar and **SaDina** in black in the middle, and the white log-in box. No small logo at the top. Forgot password and the new-password page look the same. Inside pages stay light.

## Passwords (instead of PINs)
- At least 8 characters: letters, numbers or signs. Very easy ones (12345678, password, one letter repeated) are refused. Stored scrambled (scrypt), as the PINs were.
- **Nobody is locked out.** A PIN from before still logs in once; the app then asks the person to choose a password. Voice-only people keep their phone sign-in link and are never asked.
- `.env`: `ADMIN_PASSWORD` (the older `ADMIN_PIN` still works). The command-line script takes a password too.
- "Forgot PIN" is now "Forgot password", and its email says password.

## Bottom bar: Home, Chat, Shares, Account
### Account (new)
- **Personal info:** first and last name, date of birth, and a photo (Add a photo, Change, Remove). The photo shows in Chat instead of your initials.
- **Sign-in & security:** email, mobile, Change password, and a note on your data: where it is kept, who can see it, that passwords are scrambled, the tamper-evident log, which AI service reads your words, receipts and recordings (it names the one actually set up, for example Claude, run by Anthropic in the United States), and whether your recordings help SaDina learn.
- **General:** sadinaOS 0.14.0, who you are signed in as, your organisation.

## Settings (the cog, top right), in this order
1. Your name (and photo) at the top.
2. Speak questions out loud.
3. Voices: **April (US), Joanna (UK, was Jennifer), James (US), David (UK), Priya (Hindi), Ravi (Hindi).** Priya and Ravi use Kokoro's Hindi voices (hf_alpha, hm_omega). They read Hindi the Hindi way and the English prompts in their own voice. On a phone without Kokoro they use the phone's Indian English voice. **Not heard yet on the Mac: check how they sound.**
4. Use recordings to help SaDina learn.
5. Profile and language (changing your password is now in Account).
6. **Users** (was People), for managers and the admin: the list, Add user, Roles, Add a role. Users show their photo.
7. Sign out.

## Roles: three levels
- **User** (Worker and roles like it), **manager** (Bookkeeper, Manager and C-suite all work at this level) and **admin**.
- Managers can now add and edit users and roles in their own organisation.
- Tied to the role: only the **Bookkeeper** marks reimbursements paid; only **C-suite** signs off the month. The admin can do both.
- **Admin only:** making or removing admins (and changing an admin), switching a user off, the assistant switch, the speech training download, deleting someone else's unapproved receipt, and the full audit log. Managers still see "Hash chain intact".

## Chat
- **Groups, like WhatsApp.** Anyone can tap **New group**, name it and pick people (from any organisation). In a group: the members at the top, **Add people**, **Rename**, **Leave**. "Nathan made the group", "added Jodi" and "left" show as small lines. Only members see a group and its voice messages.
- **Avatars:** initials (JS, NS) until the person adds a photo.
- **Voice only, Create group:** the round "people +" button in Messages. SaDina asks for the name, then who is in it. The names are matched only to people in SaDina, and a close mishearing still finds the right person ("Akasa" finds Vakasa). It reads the group back ("Chicken team, with Vakasa and Jodi. Is that right?") and says which names it was not sure about. Nothing is made until yes.
- **Voice only, translation:** someone whose language is Vakaviti, Fiji Hindi or Rotuman is asked **"Send in Vakaviti or English?"** after recording. Tap a button, or say "English", "Vakaviti", "Hindi" (or "vakavalagi"). English is translated by the text model and read back ("In English: ... Send it?"); it is sent only after yes. The message keeps what was said, and readers see "Translated from Vakaviti, may not be exact". **Vakaviti translation is the weak spot** (see Parked); Hindi should be better.
- **Voice only, photo:** the new person button on the voice home asks "Take your photo?" and opens the front camera.

## Scheduling
- One sentence with several times becomes separate items: "Tomorrow at 2 o'clock feed the chickens, 3 o'clock collect the eggs, then at 4.30 lock up" becomes 2:00 to 3:00 Feed the chickens, 3:00 to 4:30 Collect the eggs, and 4:30 to 5:30 Lock up.
  - On **Schedule, Add a shift**: the items come up as a list. Tap one to leave it out, then **Save** puts them all on your schedule (as To-do). Saving twice makes no second copy.
  - On **Voice only**, in the Schedule bucket: SaDina reads them all back and one yes saves them all.
  - A plain number is not read as a time ("feed 20 chickens" is safe). Times without am or pm from 1 to 6 are the afternoon, and each time comes after the one before. An item without an end runs until the next one starts (at most 3 hours), and the last one runs for an hour.

## Spreadsheets and exports
- **Totals show everywhere.** Before, the totals were Excel formulas, and phones, Numbers and the preview do not work formulas out, so they looked empty. Now the total is written as a number, on a highlighted line: hours on the schedule; break minutes, hours and h:mm on the timesheet; cash in, spent and VAT on receipts; total and VAT on the sales tax report. CSV and PDF files have the same Total line.
- **Company logo:** managers and the admin add it on **Shares** (Company logo, Add logo from photos). It goes at the top right of every spreadsheet and PDF for their organisation; each organisation has its own. **On the Mac the Excel logo needs Pillow:** run `pip3 install pillow` once. Without it the Excel file is still made, just with no logo. PDFs need nothing extra.

## Parked for later
- A Fijian (Vakaviti) voice: Kokoro has none.
- Better Vakaviti understanding and translation: needs the kept recordings, correct transcripts, and training a speech model.
- The permanent link: a named Cloudflare tunnel with your own web address.

## Housekeeping
- Rotate the Anthropic API key that was in the uploaded `.env`.
- Future zips: leave out `.env`, `data/`, the `_backup-*` folders and the `.wav` files.

## For whoever runs the Mac
1. Unzip over the old folder (keep `data/` and `.env`), then `npm install` and `pip3 install pillow`.
2. `npm test`: 75 API tests and the unit tests pass (mock mode).
3. `npm start`. Everyone with a PIN is asked for a password the next time they log in.
- Tested here in mock mode (no real AI, speech or voices). Screens were checked in a phone-sized browser, and the voice flows were run with a fake microphone. Nathan's 0.13 database (a copy) upgraded cleanly: the old PIN logs in, then asks for a password, and all records are there.
- **Not tried yet:** real Whisper on the group names, real translation, Priya and Ravi on Kokoro, and the logo on a real Mac.

---

# 0.14.1 (24 November 2026)
- **Chat works like WhatsApp:** a **New chat** button opens everyone in SaDina, with a search box. Tap one person to message just them, or **New group** at the top of the list to pick several. New chat and New group sit side by side on the chat page. If nobody else is in SaDina yet, the chat page says so (and managers are told to add people in Settings, Users).
- Settings: "Voices" is now **Voice**.
- Why the chat showed only the team group on the Mac: SaDina was running on a new, empty database, not the one in the old `data` folder. The people and messages were not lost. See the steps to bring the old data back.
