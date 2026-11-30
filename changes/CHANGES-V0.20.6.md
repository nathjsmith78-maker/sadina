# SaDina V0.20.6: the admin deletes any record (1 December 2026)

## The admin cleans up
- **On a person's page, in Receipts, every record has a bin**, for the admin only. That includes approved and paid ones, and ones in a month that has been shut. SaDina asks first and says if it's approved or paid. The receipt photo is deleted too.
- **"Clear all of [name]'s receipts"** at the top of that tab gives a clean slate. It deletes all of that person's receipts, reimbursements and petty cash, from every month, with their photos. To confirm, the admin types the person's first name.
- Every delete is in the audit log, with the amount, the shop, the date and whether it was approved or paid. A clean slate is also logged as one line with the count. The person is told ("Jodi Smith cleared your old receipts (12)").
- **Everyone else's rules are the same as before.** People delete their own records only while they wait for approval. Managers can't delete receipts. Approved and paid records stay locked for everyone except the admin.

## Fixed: receipts sent early on the 1st of the month
On a person's page, a receipt sent in the first 12 hours of a month (Fiji time) was counted in the month before, because the server used the UTC date. It now uses the Fiji date. The same fix applies to the dates in the Notes download.

## Not done yet
- Timesheet (clock) records, shifts and notes have their own delete rules (0.20.3, 0.20.4). Clear all only covers money records.

## Tests
115 API tests pass (1 new for 0.20.6), plus the rule tests. In a phone-sized browser: the bins on a person's receipts, an approved one included, and Clear all after typing the name.

## Putting it on Railway
On GitHub, open the SaDina repository, then **Add file**, **Upload files**. Drag in everything inside the `sadina-v0.20.6` folder, then **Commit changes**. Railway redeploys by itself. When it's done, close SaDina on the phone and open it again. Account should say 0.20.6.
