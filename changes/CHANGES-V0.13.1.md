# SaDina Assistant V0.13.1 beta: what changed

From Nathan's review of V0.13 beta (23 November 2026). One rule for the whole app: fewer words, and let the pictures do the work.

## Home and the bottom bar
1. **New order: Team chat, Notes, Schedule and timesheets, Receipts, Downloads and shares.** Each tile has a short line or none.
2. **Downloads and shares is new**, with its own picture (a folder with an arrow down).
3. **The bottom bar matches:** Home, Chat, Notes, Schedule, Receipts, Shares.
4. **Settings is the cog at the top right**, next to your name. Tapping your name shows Settings and Sign out.

## Schedule and timesheets
5. **Week and Month.** A switch next to the ‹ › arrows. Month is a calendar with up to two shifts a day, then "+1 more". Tap a day to see all of it, and "Add shift" then adds on that day. The Timesheet follows the same switch: the week's or the month's hours, with the total.
6. The Share button shares the week or month on screen.

## Receipts
7. **Long receipts, one part at a time.** Take a photo, then "Add next part" for the next piece, as many times as needed (up to 8). Small pictures show the parts, and ✕ takes one out. Done reads them together as one receipt. "From photos" still lets you choose several at once.

## Notes
8. **The words appear while you talk.** Besides the full recording, the mic records a short piece every 3 seconds. Each piece is written down quickly and added to the box. When you stop, the whole recording is written down carefully once more and replaces the quick words. Without Whisper, the phone's own dictation now keeps listening until you tap the mic again.
9. **The ✓ button replaces the sand dollar on Notes.** Each tap adds what is in the box to the to-do list and empties the box for the next one.

## Downloads and shares
10. **Months at the top:** quick buttons for last month, this month and next month (Oct 26, Nov 26, Dec 26), or From and To for several months.
11. **Format: Excel, CSV or PDF.** Your choice is kept, and every file on the page uses it. The small Share buttons on each page use it too.
12. **One line each:** Schedule, Timesheets, Receipts and To-do list, each with a share button. Below them is **Share all: full workbook**, all four sheets in one file. This replaces "Older format: MPL workbook".
13. **Mine or team.** Managers can pick their organisation.
14. **Sign off the month** is here (admin and C-suite). Picking several months signs off each one.

## Settings
15. Only: your name, "Speak questions out loud", the voice, Change my PIN, Profile and language, and Sign out. Switch user, the email note, Rocks, the Excel list and the explanations are gone.
16. **Speech: one switch, "Use recordings to help SaDina learn", on.** Everyone who never chose is switched on once, when the app upgrades. Anyone who turned it on or off themselves keeps their choice, and new people start on. The recordings download moved to Downloads and shares (admin only).
17. **People: the assistant is a switch, On or Off**, not four levels. On gives the full assistant.
18. "Where data goes" is shown to the admin and C-suite only.

## Voice only
19. **No language button** on the voice home screen. The language is the person's usual one.
20. **A nicer voice.** Without a speech service on the Mac, the phone reads aloud with its own voices. SaDina now picks a British woman's voice when the phone has one, in this order: Serena, Kate, Stephanie, Martha, then others. Settings has a Voice list (★ = the shortlist) with ▶ to hear it, kept for each phone. On iPhone, the "Premium" voices sound best: Settings, Accessibility, Spoken Content, Voices, English, then download Serena or Kate. If a speech service is added later (TTS_* in .env), its default voice is now "shimmer" (female) rather than "alloy".
21. **Yes ticks it off.** Each yes shows a big ✓ straight away. On the Notes bucket, tapping a to-do asks "… Is it done?". Yes ticks it off and says "Done. Order more ice, ticked off." A starred note says "On the main list."

## Fixes
- The spinning sand dollar on "One moment" screens was blank. The line that draws it had slipped into a comment.

## For whoever runs the Mac
- The database upgrades itself on first start: a `speech_chosen` column (see 16).
- New: `/api/export/all` (the full workbook). Every export takes `format=xlsx|csv|pdf` and `from`/`to`. A CSV with more than one sheet comes as a zip. PDFs are made by SaDina itself (`lib/pdf.js`), with nothing extra to install.
- Tests: 65 API tests (2 new, and the accent-learning test changed for 16) and the unit tests pass. The screens were checked in a phone-sized browser in mock mode. They have not been tried on an iPhone or with real Whisper. Please try the live words on Notes on the iPhone, because they depend on Safari keeping two recordings at once.
