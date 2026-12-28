# SaDina 0.22.1: Matanataki launch fixes (29 December 2026)

Built from 0.22, for Matanataki's launch on 4 January 2027. These changes are for Matanataki only. Other organisations look and work as before. "Matanataki" means any organisation with Matanataki in its name.

## On Home

- The top line is now **Spent today, Spent month to date, To reimburse, Pending approval**. Pending approval replaces Working now.
- **Pending approval** is the number of receipts and petty cash records waiting for a yes, from any date. Tap it to open Receipts.
- The line "Everyone: tap someone to see their timesheets..." is gone. The people are still there to tap.
- **To reimburse** is the month to date: personal money spent on this month's receipts and not paid back yet, approved or not. It was today's receipts only. Unpaid receipts dated in an earlier month are not in it. The Daily report shows the same figure under Spent month to date, on screen and in the Excel and PDF.
- An admin sees the organisation under each person's name. Everyone else does not, because they only see their own.
- Spent today and Spent month to date are worked out as before.

## No VAT

- The VAT tile, the VAT screen, the VAT part of Receipts and the VAT fields on a receipt are gone, and so are the VAT checks.
- New receipts are saved without VAT. The receipts spreadsheet has no VAT column.
- The admin opens another organisation's VAT from its Daily report.
- The Excel template (`template/MPL_template.xlsx`) is not changed, so its VAT headings are still there, left empty.

## Speaking in chat

A message spoken in Vakaviti, Fiji Hindi or Rotuman now arrives in English. Tap "Translated from" to see what was said; the recording is kept and can be played. The speaker's language must be set to the one they speak (Settings > Profile and language). If translation is not working, the message goes in the words that were said. Voice-only users are still asked which language to send in. Typed messages are not translated. The words shown depend on the speech service, which may mishear Vakaviti and Rotuman.

## Nothing shared with other organisations

These were still shared, and are now separate:

- Names given to the speech recogniser.
- Rocks. If Matanataki is the main organisation, the old shared list becomes Matanataki's, and the others start with an empty list.
- Roles somebody added. A manager cannot see or change one used only on the other side.
- Duplicate receipt checks.
- Settings sent to each phone, which held every organisation's setup.
- The organisation name on another organisation's workbook, and in the assistant.

**An admin who belongs to Matanataki** now sees Matanataki only on Home, Receipts, hours, new chats and downloads. Their month sign-off closes the month for Matanataki only. The other organisations are reached on purpose, from **Settings > Users** and the organisation picker on the **Daily report**. Metrics, reported problems, the audit log and the list of group chats still cover every organisation, for the admin only. People elsewhere can still message the admin.

## Removing a person

**Settings > Users > Remove**, for the admin, on Matanataki people. They cannot sign in and come off every list. Hours they worked stay in past reports until you start from zero.

## Starting from zero

**Settings > Matanataki launch > Start Matanataki from zero**, for the admin. It shows how much there is, and you type Matanataki to confirm. If you need past hours for pay, download them first.

- **Only once.** After it is used, the button goes and the server refuses to do it again. "Clear all receipts" for one person stops working for Matanataki too. See Archive, below.
- **Wiped:** receipts, reimbursements and petty cash (approved and paid too), chats, groups, conversations with the assistant and the habits it learned, notes, to-dos, hours, schedules, daily reports, Matanataki's own sign-offs, Rocks and imported VAT, with their photos and recordings.
- **Kept:** people and their sign-ins, setup (logo, report type, roles), reported problems, sign-in and usage records, and the audit log, which still lists each cleared receipt's amount and shop.
- **Kept:** chats with someone in another organisation, because they are that organisation's too. A month the admin signed off for every organisation stays closed.
- **A backup is made first.** If it fails, nothing is cleared. A second copy goes in the live data folder (the volume, on Railway), in `before-matanataki-launch-...`, with the cleared photos and recordings. Delete that folder when you are sure you do not need the old records.

## Archive

After the start from zero, nothing of Matanataki's is deleted for good. Taking off a receipt, note, shift, daily report line, chat message or group puts it in **Settings > Archive**, with its photos and recordings, and **Put back** returns it. The same people can do this as could delete before. The admin sees the whole archive; Matanataki's managers and C-suite see everything but chat messages and groups. Before the start from zero, and in other organisations, Delete works as before.

## Deploying

1. Deploy as before. The database updates itself when SaDina starts.
2. Remove Sybil in Settings > Users.
3. Start Matanataki from zero, once. Records added after that, tests too, can only be archived.

## Tests

147 API tests pass, eight of them new. Older tests that expected VAT for Matanataki, or the admin to see everyone in the lists, were updated.
