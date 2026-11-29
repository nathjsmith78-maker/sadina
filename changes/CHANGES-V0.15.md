# SaDina V0.15: what changed (sadinaOS 0.15.0)

From the v0.14 review notes (24 November 2026) and Nathan's "Naivuatolu Cafe Daily Report" draft (v2).

## Home: three buttons for users, five for managers
- **Users (workers):** 1 Notes, 2 Schedule & timesheets, 3 Receipts, as before.
- **Managers** (Bookkeeper, Manager, C-suite) **and the admin:** the same three, plus **4 VAT** and **5 Daily report**. The order is the same for everyone, so nothing moves when someone becomes a manager.
- **Today's money strip** at the top of a manager's Home: takings today, costs, the difference, and VAT so far today. Tap it to open the Daily report.
- The voice-only screen is unchanged (Receipt, Clock, Notes).

## 5 Daily report
One report per organisation per day, following the draft: day at a glance, staff attendance, dishes cooked and drinks served, takings and the cash check, costs, guest complaints, accidents, the manager's comments and sign-off.
- **Fills itself where SaDina already knows:**
  - **Staff attendance** comes from clock-in and clock-out. Rostered times come from the schedule, or the standard day in Setup when nobody is rostered. Late (after the grace minutes), left early and absent are shown.
  - **Costs** include every receipt for that day (petty cash, or own money to pay back), marked if not approved yet.
- **The manager adds the rest:**
  - **Takings** by payment type (cash, EFTPOS, M-PAiSA / MyCash, on account, other), the opening float, the cash counted at close, who counted it, opening and closing times, and the weather.
  - **Extra costs** with what they were paid from.
  - **Kitchen** made and sold.
  - **Complaints** (tap "Mark resolved").
  - **Accidents.**
  - **Comments.**
- **Say or type:** "Cash 520, EFTPOS 300, M-PAiSA 85, counted 598. Beef curry made 20 sold 18…" fills in rows to check, then **Save all**. It understands takings and kitchen lines without the AI too. With the AI on, it also picks up costs, complaints and accidents. There's a **Talk** button.
- **The cash check works as in the draft:** opening float + cash sales − costs paid from **Till cash** = expected in the till, compared with the cash counted (over or short). Tested on the draft's 19 November example ($5.00 short).
- **Sign-off:** "Prepared by" (the first manager) and "Reviewed by" (a different person). It can't be taken back, and it's kept in the audit log.
- **Downloads:** Excel and PDF, with one sheet per section, the totals and the company logo.
- **Setup** (at the bottom): cafe name, manager and title, late after (minutes), standard float, standard start, finish and break, the menu (Food or Drink), cost categories, complaint types, VAT registered, and whether menu prices include VAT. The draft's placeholders (menu, categories, complaint types) are filled in to start with.
- Takings and the cash-up are one row a day: saving again changes that day's figures. Any line can be removed (✕). Every change is in the audit log.
- The admin can switch between organisations at the top.

## 4 VAT
- **Today, this week (from Monday) and month to date:** sales (takings from the Daily report) and the VAT in them, purchases (receipts) and their VAT, and the **VAT to pay so far**. It notes days with takings entered and receipts with no VAT shown.
- Uses the VAT rate in settings (12.5%). The VAT in sales assumes menu prices include VAT; change that in Daily report, Setup. If the cafe isn't VAT registered, sales VAT is 0.
- It's an estimate to watch day by day. The button at the bottom opens VAT on receipts and the Xero replay, as before.

## 0.14.1 (earlier today)
- Chat: **New chat** (everyone in SaDina, with search) next to **New group**. In Settings, "Voices" is now "Voice".

## For whoever runs the Mac
1. Stop SaDina (Control-C). Unzip, copy the **data** folder and **.env** from the folder you use now into the new one, then `npm install` and `npm start`.
2. `npm test`: 78 API tests, the unit tests and the daily report checks pass (mock mode).
- **Not tried yet:** the AI reading costs, complaints and accidents from speech (mock mode only reads takings and kitchen lines), on a real Mac.

---

# 0.15.1 (24 November 2026): see each person's records
- **Your team** on a manager's Home, under the money strip: everyone in **your own organisation**, with their photo or initials. Tap someone to open their records. (The admin's Home also shows only the admin's own organisation; everyone else is in Settings, Users.)
- **One page per person:**
  - Their name, job and organisation, and where they are today ("In since 7:02", "On a break", "Finished at 5:00").
  - The month at a glance: hours and days worked, shifts rostered, money spent, and receipts still to approve. Use ‹ and › to change the month.
  - **Timesheet:** each day's rostered times, in and out, breaks, hours, problems in red (late, left early, never clocked out), and what they worked on.
  - **Schedule:** shifts and other items for the month.
  - **Receipts:** amount, who was paid, type, category, VAT, the photo, and status (to approve, approved, paid).
  - Buttons: **Approve receipts**, **Fix times**, **their full Excel file** and **Message**.
- Also reached from **Records ›** next to each person in Settings, Users, and from the names in the Daily report's staff attendance.
- **Same organisation only:** a manager sees only the people in their organisation, which the server checks every time. Opening someone's records is written in the audit log.

# 0.15.2
- The **admin's Home shows everyone**, on one scrolling row, with each person's organisation in small print under their name. Managers still see only their own organisation.
- Check the organisation names in Settings, Users: in the current data, Vakasa's organisation is "Matanataki", while Nathan and Jodi are in "Matanataki Pte Ltd". SaDina treats those as two organisations: separate team chats, daily reports, VAT and manager access. The admin can fix this in Users, ✎ Edit, Organisation.

# 0.15.3: your data in one fixed place
- **`npm run keep-data`** (once, in the SaDina folder that has your people) copies your **data** and **.env** to **SaDina-data** in your home folder. Every version uses that folder from then on, so updating is: unzip, `npm install`, `npm start`, with nothing to copy. The old folder is left alone as a backup.
- When SaDina starts, Terminal shows which data it is using ("Data: /Users/…/SaDina-data").
- **No more starting empty by mistake:** if a new version finds no data, but there is data in another SaDina folder next to it, it doesn't start. It says where the data is and what to do. (`FRESH_START=1 npm start` starts empty on purpose.)
- `npm start` no longer needs a `.env` in the folder: the one in SaDina-data is used.
