# SaDina V0.21.3: types of work, chat alerts, and who is at work now (4 December 2026)

## Types of work
- **Tell me about your shift** (after clocking out) now has buttons for the type of work: **Admin, Site visit, Meetings, Travel, Other**.
- Tap one, then say or type what you did. If nobody taps one, SaDina tries to work it out from the words. For example, "had a meeting" becomes Meetings, "drove to Lautoka" becomes Travel, and "sorted the invoices" becomes Admin. If it can't tell, the note is saved with no type.
- The type shows in front of the note, for example "Site visit · Checked the fence at the Nadi block". It appears on the timesheet, the timesheet spreadsheet, a person's page, and **Who worked** on the Daily Report.
- **Managers, C-suite and the admin can change the list**: **Settings → Types of work**, one per line, then **Save**. The admin picks the organisation first. Each organisation has its own list, with up to 20 types. **Back to the usual list** puts the five back.
- Voice-only staff: SaDina works the type out from what they say.

## Chat alerts on the phone
- **Settings → Alert me when a chat message comes in.** Turn it on, then allow notifications when the phone asks.
- When a chat message comes in, the phone shows who it's from and the first line, even when SaDina is closed. Tap the alert to open that chat.
- This covers direct messages, groups and the team group.
- **Muted or archived chats send no alert**, and you're never alerted about your own message.
- **Send a test alert** (under the switch) checks it's working.
- It's set on each phone separately. Signing out turns it off on that phone, so the next person to sign in there doesn't get your messages.
- **iPhone:** alerts only work when SaDina is on the Home Screen. In Safari, tap **Share**, then **Add to Home Screen**, then open SaDina from the Home Screen and turn the switch on there. This needs iOS 16.4 or later. Android works in Chrome as it is.
- The alert keys are made once and kept with the data on the Railway volume, so they survive updates. Nothing new to set up on Railway.

## Daily Report (General)
- **At work now** is a new card near the top, on today's report. It lists who's working right now, when they started ("On since 08:05"), whether they're on a break, and the hours each has worked. The summary line reads, for example, "3 people at work · 14h 20m worked so far today".
- **Month to date** is now just the total spent so far this month, on one line.
- The Excel and PDF front page show both.

## Tests
128 API tests pass. The 3 new ones cover types of work, chat alerts (who gets one, muted chats, signing in on someone else's phone), and At work now. Checked in a phone-sized browser: the type buttons, the Settings switch, the Types of work card, and the Daily Report.

## Putting it on Railway
On GitHub, open the SaDina repository, then **Add file**, **Upload files**. Drag in everything inside the `sadina-v0.21.3` folder, then **Commit changes**. Railway redeploys by itself. Then close SaDina on the phone and open it again. Account should say 0.21.3.

This update adds the `web-push` package. Railway installs it by itself from `package.json`. Nothing is deleted. The update adds a type column to work notes and a table for the phones that want alerts.
