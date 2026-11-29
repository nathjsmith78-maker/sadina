# SaDina V1.0: first prototype for the pilot (21 November 2026)

Built from Part 5 of Jodi's combined review ("Version 1 and next steps"). This release takes the pilot essentials;
team chat, Vakaviti screens, the accountant's monthly sample and pilot measures come in V1.1.

| Change | What V1.0 does |
|---|---|
| First-use screens | The first time someone signs in: five screens, one picture and one line each (what SaDina is, Clock in, receipt photo, mic, Save). Skip any time; replay from More, "How SaDina works". |
| Clock in and out | A clock bar at the top of Capture: Clock in, Start break, End break, Finish. Choose, confirm ("Clock in now, at 07:58?"), get a receipt, like M-PAiSA. Wrong order is refused. Vakasa has a big cartoon clock: tap it, hear the question, tap yes or no, hear the time. |
| Manager live view | New Team tab for managers: who is in, on break or finished, hours worked against the shift, and flags (late, not in, left early, still clocked in after the shift, long break, over the scheduled hours). Refreshes every 30 seconds. Pick another day to look back. |
| Shifts | Managers add a shift for any person on the Team tab. Shifts are calendar events in the new "Shift" category. |
| Timesheet | Download a CSV per person per day: shift, first in, last out, breaks, hours worked, flags. For the wages and time record. |
| VAT estimate | On the Team tab, import the Xero Sales Tax report (CSV or Excel). SaDina finds the date and tax columns, splits sales from purchases, and shows VAT owing for today, the month and the quarter, as of any day in the data. An old export replays from its last day. "Move it to the tax account" prompt with the VAT in that day's sales. Enter what was actually filed for each period to see the gap. Always labelled an estimate; never a filing. |
| Rocks | Managers' bottom bar now reads Capture, Team, Ledger, Week, Review, More; Rocks is a button under More. |

## Notes
- VAT is only as accurate as the VAT coding in Xero. Calendar quarters (Jan–Mar and so on) are used; tell us if the cafe's quarters start in another month.
- Shift times snap to the quarter hour, as other calendar events do.
- Vakasa's clock questions are spoken in English for now.
- Tested with 44 automated tests and on a phone-sized screen in mock mode, with a made-up year of cafe sales. Not yet tried with a real Xero export.

## Updating from V0.9
Stop both Terminal windows, unzip, copy `.env` and the `data` folder from the folder you last ran into `sadina-v1.0`, then `cd ~/Desktop/sadina-v1.0`, `npm install`, `npm start`, and restart the tunnel.
