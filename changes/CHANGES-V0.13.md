# SaDina Assistant V0.13 beta: what changed

From Nathan's review of V0.12 beta (21 November 2026). Notes 4 to 7 were done in V0.12.1 and V0.12.2; this version does the other 16.

## Voice only
1. **A way back to Voice and text.** The voice home screen has a new coin (a mic with a keyboard). Tap it, hear "Switch to voice and text?", then say or tap yes. The admin can also switch anyone back in Settings, People: a voice-only person has a "Switch to voice and text" button.
2. **The sand dollar works on Voice only.** It goes back to the voice home screen.
17. **Messages work like WhatsApp.** The chat coin opens one conversation at a time, with every message in order (yours on the right). Tap a message to hear it, in the sender's own voice if it was spoken. The faces at the top are the people: tap one to hear their name and open your messages with them. The mic sends a spoken message. One-to-one messages show ✓ when sent and ✓✓ (blue) when read. Voice and text shows the same ticks.
19. **Each bucket shows what is saved.** Receipts: your recent receipts and amounts. Time: your shifts, your hours and the total. Notes: your to-do list. Tap a line to hear it, the speaker to hear them all, and the new share coin to send the Excel file. Saying "read my notes", "what are my shifts" or "how many hours" does the same.
20. **"Message Jody that the house weeding is all complete" sends a message to Jodi.** SaDina finds the person (it allows for spelling, so Jody finds Jodi), says "Jodi: the house weeding is all complete. Send it?", and on yes sends it inside SaDina (not by email or SMS) and opens the conversation, so you can see it went and when it is read. On no, it offers to put it on the to-do list instead. "Message the team ..." goes to the group. On Voice and text, typing or saying the same on Notes shows "Send this to Jodi?" with Send, or "Put it on my list instead".
18. **Clock in asks "Clock in now?" and you can answer by voice.** The question is written above the buttons, the buttons say No and Yes, and after asking, SaDina listens for about four seconds by itself, so saying "yes" (or io, or haan) works without tapping first. The same goes for every yes/no question on Voice only. Voice and text now asks "Clock in now?" with Yes and No (it said Cancel before).

## Navigation and Settings
3. **The sand dollar goes home from Notes.** It now also stops the mic and closes the keyboard first, and answers the first tap on iPhone. (Tested in a browser; please check on the iPhone, as I could not reproduce the original problem.)
8. **"Add user".** The button is renamed, and there is a Mobile field. Adding someone sends their sign-in link by text message and email, with this line: "Bula Mere! Jodi Smith has added you to SaDina, the app for your hours, receipts and notes. Tap this link on your phone to sign in. It works once, within 7 days: <link>". "Send invite" on any person does it again. Email goes from the Mac when email is set up (SMTP, as for Forgot PIN). Text messages go from the Mac when Twilio is set up (`TWILIO_*` in `.env`). Without them, a button opens Messages or Mail on the admin's phone with the words filled in.
9. **"CEO" is now "C-suite".** Same permissions. Anyone who had CEO keeps it under the new name.

## Schedules and timesheets
10. **One person's page with two buttons at the top: Schedule and Timesheet.** One view at a time (the app remembers which). The clock in/out bar stays under the buttons. The main action list moved off this page: it is the ★ Main list on Notes.
   - **Schedule:** your week with your shifts. One "Add shift" button. Say it ("Saturday 8 to 4") or type it, tap the sand dollar and the boxes fill in, or just fill them in, then Save. Tap a shift to change or remove it. "Share my schedule (Excel)".
   - **Timesheet:** your hours for the last 14 days with a total. "Add or change hours" works the same way (voice, typing or the boxes), plus a "Why?" line. Tap ✎ on a day to change it. "Share my timesheet (Excel)".
   - **Clock times still only change when a manager says yes** (the V0.12 rule). A worker's hours go to their manager as a request, shown as "⏳ Waiting for a manager". Managers see "Hours to answer" in the Team part of the page, with Yes and No. Yes makes the change as a manager fix, with the person's reason; No tells them. The admin and C-suite can save their own hours straight away.
13. **Share instead of download, everywhere.** Every Excel button opens the iPhone share menu (WhatsApp, email, Files and so on). On a computer that cannot share files, the file is saved instead.

## Receipts
11. **The app only talks by itself on Voice only.** Voice and text stays quiet unless you turn on "Speak questions out loud" in Settings. The speaker buttons still read one question when tapped.
12. **Adding a note to a receipt.** The note box has the same three buttons as Notes: mic (your words appear in the box), keyboard, then the sand dollar to add the note to the receipt.
14. **Swipe left to delete a receipt.** A red Delete button shows; tapping it asks first. You can delete your own records that are not approved yet. The admin and C-suite can also delete other people's (the owner is told, and it is kept in the audit log).
15. **"To check" has an orange badge** with the number in white. The list now shows receipts only (shifts no longer appear there).
16. **The receipt note and the Notes box are separate.** Text typed for a receipt stays with the receipt; the Notes box starts empty.

## For whoever runs the Mac
- The database upgrades itself on first start: a `phone` column, a `time_requests` table, and the CEO role renamed to C-suite.
- New settings (optional): `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`. In sovereign mode, texts only go if `api.twilio.com` is in `SOVEREIGN_HOSTS`.
- Tests: 63 API tests (8 new for V0.13) and the unit tests pass. The screens were checked in a phone-sized browser in mock mode, not yet on an iPhone or with real Whisper.
