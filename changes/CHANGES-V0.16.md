# SaDina V0.16: what changed (sadinaOS 0.16.0)

From Nathan's 0.15 review notes (24 November 2026).

## Receipts on a person's page (manager or admin)
- **Each receipt has its own buttons:** **✓ Approve**, **↩ Resubmit**, **? Ask to explain**.
  - Resubmit and Ask open a box for what needs fixing or what you want to know. It is sent to the person, shows on their receipt ("please resubmit" / "please explain"), and also goes into your Chat with them.
  - The person answers on the receipt (Receipts, open it, "Send answer"), or fixes it with ✎ Fix details, which counts as resubmitted. The manager is told either way. Voice-only people hear it in Chat and can reply there.
  - A flagged receipt shows why (⚠ lines) and asks "Have you checked it?" before approving. One that failed the checks asks for a reason.
- **Tap the receipt photo to see it full size** on a dark screen. Tap the photo to zoom in (or pinch), use the page buttons for receipts with several photos, ✕ to close. This also works for receipt photos everywhere else in the app.

## Schedule: week and month
- On a person's page, **Week** and **Month** at the top (they apply to the timesheet and receipts too).
- **Week:** Monday to Sunday, every day listed, empty days shown as "–".
- **Month:** a calendar; days with items show their start times (shifts in orange). Tap a day to see what is on.

## Company logo
- **Centred at the top** of every spreadsheet and PDF, with the title and subtitle centred under it.

## SaDina icons
- The stock ⏱ 📅 🧾 icons are replaced by SaDina coins: the clock for **Timesheet**, a new sand-dollar **calendar** for **Schedule**, and the receipt for **Receipts**. On the person page, on Schedule & timesheets, and in the voice-only **Money** and **Time** lists.

## Housekeeping
- The libraries npm warned about are updated (multer 2, nodemailer 10, sharp 0.35): `npm audit` reports 0 vulnerabilities.
- When a new version cannot find your data, it now points to a folder that has people in it, not one that started empty. (With SaDina-data set up, this does not come up.)

## Updating (with SaDina-data set up)
Stop SaDina (Control-C), unzip, `cd` into the new folder, `npm install`, `npm start`. Terminal should say "Data: /Users/nathansmith/SaDina-data". Nothing to copy.
