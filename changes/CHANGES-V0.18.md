# SaDina V0.18: fixes from the 0.17.3 review (26 November 2026)

**Needs a restart.** This version changes the server and the screens. Stop SaDina, start the new one (steps at the end), then on each phone close SaDina and open it again.

## Who can do what (review 1 to 4)
- **Nobody changes their own role** except the admin. Only the admin makes someone **C-suite** or **Bookkeeper**, or takes it away. (Before, a bookkeeper could make herself C-suite, approve her own claim, switch back and mark it paid.)
- **A manager cannot set a password for another manager or C-suite**, and never sees their sign-in link. Send invite still works: the link goes to that person's own email or phone. Workers are as before.
- **A new password signs the person out on every other phone.** Users has a new **Sign out everywhere** button on each person's card, and Account has **Sign out my other phones**.
- **One stranger can no longer lock everyone out.** Wrong passwords are counted per phone (Cloudflare passes on each phone's own address), and also per name or email.

## Money (review 5 and 6)
- **Fiji and New Zealand dollars are never added together.** Totals show both: "$12.50 and NZ$47.18" (receipts lists, a person's page, the month sign-off). Spreadsheets with both currencies total the Fiji dollar rows and say what was left out. The petty cash float counts Fiji dollars only.
- Messages say the currency: "Your reimbursement of NZ$47.18 was approved."
- **A signed-off month is closed.** Its receipts cannot be added, changed, unapproved or deleted, and its clock times cannot be changed. **Reopen** (under Sign off, in Downloads & shares) opens it again, with a reason in the audit log; it then needs signing off again. The admin's sign-off closes the month for everyone; C-suite's closes it for their organisation. Sign-offs from before 0.18 close the month for everyone.
- A claim can only use your own receipt photo (review 7).

## Data safety (review 8 to 10)
- **Backup, every day by itself** while SaDina runs, and with **Back up now** in the admin's Settings or `npm run backup` in Terminal. It keeps one database copy per day (the newest 30) and every receipt photo, voice note and photo. It goes to `SaDina-backups` in your home folder unless `BACKUP_DIR` is set in `SaDina-data/.env`. **Set BACKUP_DIR to an external drive or an iCloud Drive folder**, or the backup is on the same Mac. Settings shows the last backup and warns after 2 days without one. The `.env` file is not copied: keep your own safe copy of it.
- Opening the app checks only the new lines of the audit log; the full check runs on the admin's Audit page and once a night.
- Photos, receipts and voice notes open with a **file key** that only opens files and lasts 12 hours, not with the sign-in key. The usual protective headers are added for the public link.

## Screens (review 11 to 15, Nathan)
- **The clock dot:** green while working, yellow on a break (the moment yes is tapped), and **no dot** once the shift ends. A word sits beside it: **Working** or **On break**. Also on the full screens' clock bar and the manager's team list.
- **Manager's tabs:** Timesheet, Schedule, Receipts and Notes now fit their boxes, tapped or not, on small phones too.
- **Manager's Timesheet: tap a day to change it there.** Started, each break, finished and the hours show first; below, each clock time can be changed or taken off, and a time added, with a reason (quick choices: Forgot to clock in, Forgot to clock out, Wrong time tapped, Break not recorded). Any earlier week, with the arrows. The person is told, as before.
- **Manager's Schedule: tap a day to change it there:** start, end, break and its length, take a shift off, or add one. The arrows go into later weeks too.
- **Off the bottom of all four tabs:** Fix times, Their full Excel file and Message. The full Excel file is only in **Downloads & shares** now (also off the Users cards).
- **Downloads & shares:** everyone you look after is listed at the top. Tap one or more names, or **Everyone**, then Schedule, Timesheets, Receipts, To-do or Full workbook. Staff see only their own.
- **Tapping a day on a timesheet shows the whole day:** started, each break, finished, and the hours worked with breaks taken off. Voice-only people hear it: "Thursday 26 November: started 8 a m, break 12 p m to 12 30 p m, finished 4 p m. 7 hours 30 minutes."

## Not done yet
- **Exchange rate:** NZ amounts are still kept in NZ dollars, now shown apart rather than added in.
- **Speed** on a real phone (unchanged).

## Tests
100 API tests pass (11 new for 0.18), plus the rule tests. The new screens were driven in a phone-sized browser (390 and 320 pixels wide): a day's times changed and saved on the Timesheet, a shift changed and saved on the Schedule, the people picker, the clock dot, the backup card. Real phones, real voices and the real secure link have not been tried with this version.

## Updating (with SaDina-data set up)
1. Stop SaDina (Control-C in its Terminal window).
2. Unzip `sadina-v0.18.0.zip`, then `cd sadina-v0.18.0` and `npm install`.
3. Optional but strongly advised: open `SaDina-data/.env` and add a line such as `BACKUP_DIR=/Volumes/YourDrive/SaDina-backups` (an external drive) or `BACKUP_DIR=~/Library/Mobile Documents/com~apple~CloudDocs/SaDina-backups` (iCloud Drive).
4. `npm run share`. Terminal should say "Data: /Users/nathansmith/SaDina-data", show `>>> Phones anywhere: https://...`, and say where the last backup is.
5. Everyone is still signed in. Managers who are not the admin can no longer change roles to C-suite or Bookkeeper: the admin does that now.
