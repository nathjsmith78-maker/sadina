# SaDina V0.21.2: deleting receipts, and Report a problem (4 December 2026)

## Managers and C-suite can delete receipts
- A **manager** or **C-suite** can now delete **any receipt of anyone in their own organisation**, their own included. That covers receipts that are approved or paid.
- **On a person's page** (tap their photo on Home, then Receipts): the bin on each receipt and **Clear all of [name]'s receipts** now show for managers and C-suite of that organisation, not only the admin.
- **On the Receipts page:** swipe left on a receipt to delete it. Managers and C-suite can do this on approved and paid ones too, and SaDina says so before deleting.
- **Who can delete what:**

  | Who | What they can delete |
  |---|---|
  | Admin | Any receipt, as before |
  | Manager or C-suite | Any receipt in their own organisation |
  | Staff | Only their own, only while it's waiting for approval |
  | Bookkeepers, and managers of another organisation | Nothing new |

- **A month that has been signed off and closed stays as it is** for managers. Only the admin deletes from a closed month. If a manager's "Clear all" meets a closed month, those records stay, and SaDina says how many.
- Every delete is in the audit log, and the person whose receipt it was is told.

## Clear all my receipts
- On the Receipts page, tap **Mine**, then **🗑 Clear all my receipts** under the totals. It's for the admin, managers and C-suite.
- It deletes all your own receipts, reimbursements and petty cash, from every month, approved and paid too, with their photos.
- To confirm, type your first name. Tap **Back up now** in Settings first if you're not sure.

## Report a problem
- **Settings (cog) → 🐞 Report a problem**, for everyone.
- Say what went wrong. If you can, take a screenshot on your phone first, then tap **Add a screenshot**, then **Send report**.
- SaDina adds the rest by itself: which screen you were on, the version, the phone and browser, and the last error the app hit.
- **The admin gets it as a chat message from that person.** The Chat badge lights up.
- **Settings → Problems** (admin only) lists every report: open ones first, each with its screenshot (tap it to see it full size) and the details. **Mark fixed** sends the person a chat message, and you can add a note like "Fixed in 0.21.2, close and open SaDina". You can also **Reopen** or **Delete** a report.
- People see their own reports under **Your reports**, with Open or Fixed.
- Limit: 20 reports per person per day.
- Screenshots are kept in the `problems` folder next to the receipts, and backups now include it.
- A web app can't take a screenshot of itself, so people take one with their phone's normal screenshot buttons.

## Not done yet
- Voice-only staff can't report a problem by voice yet.

## Your data
Nothing in this update deletes anything. Receipts, passwords and everything else stay in the database on the Railway volume. This update adds one new table for problem reports.

## Tests
125 API tests pass. The 3 new ones cover manager and C-suite deletes, Clear all my receipts, and reporting a problem through to marking it fixed. An old test that said "a manager can't delete" now checks that a manager of another organisation can't. Checked in a phone-sized browser: the problem report card, the admin's Problems list, and Clear all my receipts.

## Putting it on Railway
On GitHub, open the SaDina repository, then **Add file**, **Upload files**. Drag in everything inside the `sadina-v0.21.2` folder, then **Commit changes**. Railway redeploys by itself. Then close SaDina on the phone and open it again. Account should say 0.21.2.
