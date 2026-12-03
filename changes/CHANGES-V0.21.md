# SaDina V0.21: two kinds of daily report (3 December 2026)

## Each organisation picks its type of daily report
Both types are called **Daily Report** on screen, on Home and on the Excel and PDF files. The type decides what is in it.
- **Hospitality**: the daily report from V0.15 to V0.20.6, unchanged. Sales and the cash check, kitchen, costs, complaints, accidents, VAT. For Koto's co-op restaurant.
- **General**: new. For Matanataki Pte Ltd and any organisation that is not a cafe or restaurant. **No VAT and no takings.**
- Matanataki starts on General. Every other organisation stays on Hospitality.
- To change it: **Settings (cog) > Daily report and spreadsheets > Type of daily report**, then **Save**. The admin picks the organisation first. The same choice is also at the bottom of the Daily Report, under **Setup**. Only C-suite of that organisation or the admin can change it. Switching back and forth loses nothing.

## The Daily Report, General type
- **Day at a glance**: spent today, petty cash paid out, company card / bank, owed to suppliers, still to reimburse, staff hours, comments.
- **Comments**: anyone in the organisation can write one, workers too. Each comment shows the person's name and the time. Workers open **Today's report** on Home. They see today's comments and add their own, but not the money. Managers can also comment on earlier days. The writer, a manager or the admin can delete a comment. Every comment and delete goes in the audit log.
- **Who worked**: each person's times from clock-in and clock-out (split shifts show as two times), their break, hours, and whether they finished, are still working or did not clock out. It also shows what they said they worked on. Tap a name to see their records.
- **Payments made**: every receipt for that day shows up **by itself**, with no typing twice:
  - Petty cash paid out → **Petty cash**
  - Reimbursement (my own money) → **Personal funds: [name] (to reimburse)**
  
  Each line shows the shop, what it was for, the category, the receipt number, whether it is approved or paid, and a link to the receipt photo. The manager can also add a payment that has no receipt in SaDina: **Company card / bank**, **Owed to supplier (on credit)** or **Other**. Personal money can't be added this way. It goes through Receipts so it is approved and paid back as usual.
- **Totals** by how it was paid, and the total spent. Money in other currencies is listed but not added to the totals.
- **Reimburse personal funds**: one line per person showing what they claimed, what has been paid back, and what is still owed. When the bookkeeper marks a claim paid, it comes off.
- **Petty cash**: cash put in today, paid out today, the month so far, and petty cash on record (all cash put in less all paid out).
- **Outstanding**: people to pay back, petty cash receipts to approve, money owed to suppliers, and receipts with no photo.
- **Sign-off**: prepared by and reviewed by, the same as before.
- **Excel and PDF**: a front page (the day, who worked, payments, reimburse, petty cash, outstanding, comments, signed), then Staff, Payments and Comments sheets.
- On Home, a manager's strip shows: spent today, petty cash out, to reimburse, working now.

## The Monthly Report (General type)
- Open it from the **Monthly Report** button under the Daily Report. **Only the manager, C-suite or the admin can open it.** Bookkeepers and workers can't.
- It shows: total expenditure, how it was paid, reimbursements (claimed, waiting, approved, paid back, still owed, per person), petty cash, spending by category, staff hours per person, each day (tap a day to open it), and everything outstanding.
- **Excel and PDF**: a front page, then By day, Reimbursements, Staff hours, Categories, Suppliers and Comments.

## Not done yet
- Voice-only staff can't add comments yet. The comment box is in the full app only.
- The Hospitality type has no monthly report yet.
- The VAT tile still shows on Home for Matanataki managers. Say if you want it hidden.
- Comments can't be edited. Delete the comment and write it again.

## Tests
120 API tests pass (5 new for 0.21), plus the rule tests (new checks for the General daily and monthly totals). Checked in a phone-sized browser: the manager's Home strip, the Daily Report, the Monthly Report, a worker adding a comment, and the type in Settings.

## Putting it on Railway
On GitHub, open the SaDina repository, then **Add file**, **Upload files**. Drag in everything inside the `sadina-v0.21` folder, then **Commit changes**. Railway redeploys by itself. When it's done, close SaDina on the phone and open it again. Account should say 0.21.0.
