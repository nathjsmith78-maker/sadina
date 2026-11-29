# SaDina Assistant V0.12 beta: what changed

From Nathan and Jodi's review of V0.11 beta (the 11 review notes), plus Whisper speech on the Mac.

1. **Receipts icon** is now a receipt (same cartoon coin style), on Home, the bottom bar and Vakasa's bucket 1.
2. **Clock times stay as tapped.** Staff cannot change them. A manager (or CEO/admin) can fix a time, add a missing one (forgot to clock out) or remove a wrong one, always with a reason. The change shows on the timesheet and in the Excel file, is kept in the audit log, and the person is told. Managers cannot fix their own times.
3. **No "‹ Home" button.** Tap the sand dollar to go back one screen (a chat to the chat list, any page to Home). Home in the bottom bar goes home.
4. **Receipts page:** "Take a photo" and "From photos" are two matching coin buttons. "No photo? Say or type it instead" is still there.
5. **Bottom bar with pictures**, Home is a house.
6. **Bottom bar matches the home page:** Home, Schedules and timesheets, Receipts, Notes, Settings (cog). Team, Ledger, Week, Review and More are gone; their contents moved:
   - Schedules and timesheets: clock in/out, this week, the main action list, my timesheet, Excel (Schedule and Timesheet sheets in one file). Managers also see the team, add shifts and fix times, and get a team Excel file.
   - Receipts: the expenditure ledger (reimbursements, petty cash), "To check" for managers and bookkeepers, the VAT estimate, Excel downloads.
   - Notes: see 7. Settings: see 8.
7. **Notes become a to-do list.** Each note is turned into short action items; SaDina's AI picks the category. Similar items are grouped ("Fix the fridge" and "The fridge is leaking again"). Tap ☆ to put an item on the main action list (shown on Schedules and timesheets), 📅 to put it on a day of the week, ✓ done, ✕ clear. Upload a list (Excel, CSV or text). Download it as Excel. When 15 or more pile up, or a week goes by, SaDina asks for a review. The send button is a keyboard coin.
   Voice only (bucket 3): Vakasa says a note, SaDina reads each item back and asks "Put it on the main list?".
8. **Settings:** people have first and last names. Only the admin adds or edits people. Admins and managers can download one full Excel file per person (schedule, timesheet, receipts, to-do). Speech status and the accent-learning switch are here.
9. **Roles:** Worker, Bookkeeper, Manager, CEO, Admin, plus Associate and Individual. The admin can add a role (for example "Cafe lead") and say what it can do (works like Worker, Bookkeeper, Manager or CEO).
10. **Speech and accents:**
    - Fixed: phone recordings got stuck in Whisper. SaDina sent a long list of hint words, which made Whisper loop forever. Now the hint is short (people's names first), SaDina stops waiting after 60 seconds and tries once more without hints, and Whisper runs without its "fallback" retries.
    - Whisper has no Fijian or Rotuman code, so SaDina no longer sends one; Whisper works the language out itself.
    - `npm run whisper` installs and starts Whisper on the Mac in one go.
    - Accent learning: each person can agree to their recordings being used (Settings). The admin can download the agreed recordings with what was heard, as a training set. Training the model itself is a later step.
11. **Organisations are separate.** Managers, bookkeepers and the CEO see only their own organisation's people and records (and VAT). The admin sees everyone. Chat works like WhatsApp: each organisation has its own group, and anyone can message anyone one-to-one across organisations.

Tests: 54 API tests (6 new for V0.12) and the unit tests pass.

## V0.12.1 beta: mic fix
- **Mic on Notes (and every other full-profile mic) works on iPhone again.** The phone now records as audio/mp4 (Safari's WebM could come out broken) and collects the sound every second, so a recording is never empty. Too-short recordings say "Nothing was recorded" instead of failing quietly.
- **SaDina turns each recording into a plain WAV with ffmpeg before Whisper hears it**, so Whisper's "Invalid data found when processing input" no longer happens. If ffmpeg is missing the recording is sent as it is; set `STT_CONVERT=0` to turn this off.

## V0.12.2 beta: Notes page (review notes 6 and 7)
- **Three buttons on Notes: mic, keyboard, sand dollar.** The "Tap the mic and talk…" line is gone.
- **Mic: your words appear in the box as you talk.** Every few seconds SaDina has Whisper write down what you have said so far; when you tap the mic again, the full words are written into the box. Nothing is added yet, so you can read and fix them.
- **Keyboard:** opens typing in the box.
- **Sand dollar: adds what is in the box to your to-do list.** A note always lands on the list: if SaDina's AI finds no clear action in it, the note itself becomes the item (under General). The kept recording stays linked to the note.
- Tests: 55 API tests pass (1 new).
