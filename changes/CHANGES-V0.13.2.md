# SaDina Assistant V0.13.2 beta: what changed

From Nathan's notes on testing V0.13.1 (23 November 2026). The numbers match the review list.

## Voices
1. **Six simple voices.** Settings, Voice: UK lady, UK man, American lady, American man, Australian lady, Australian man. Tap one to choose it and hear it. The choice is kept on each phone (UK lady to start).
2. **Hindi** is read by a Hindi voice, a lady or a man to match the choice. **Fijian and Rotuman** have no ready-made voice anywhere that we can use: for now they are read by the chosen English voice. Meta's MMS has a Fijian voice, but its licence does not allow commercial use, and there is no Rotuman one. The real fix is recordings from a native speaker, later.
3. **Natural voices, free, on the Mac: Kokoro.** Run `npm run voice` once in a new Terminal window and leave it open, like Whisper. It installs Kokoro the first time (a few minutes, about 1 GB), adds three lines to `.env`, then runs. Then restart SaDina. Kokoro voices: American af_heart and am_michael, UK bf_emma and bm_george, Hindi hf_alpha and hm_omega. Kokoro has no Australian voice, so the two Australian choices use the phone's own Australian voice. If Kokoro is not running, the phone's voice is used, so nothing stops working. SaDina keeps each spoken prompt for a while, so repeats are instant.

## Team chat
4. **The date is small plain text.** The big white box came from a mistake in V0.13.1: the new month calendar reused the same style name as the chat date.

## Notes and to-do list
5. **Every note is its own line.**
6. If it looks like an older item, SaDina asks: "… looks like …". **Add to that** puts it under the older item; **New item** keeps it separate.

## Schedule and timesheets
7. **Many shifts in one go.** Say or type "every weekday in December, 9 to 2" (also "Monday to Friday next week 8 to 4", "Mondays and Wednesdays this month", "every day from 1 to 15 December", "weekends in January"), then tap the ✓ coin. The days show as a list: tap a day to leave it out, check the times, then Save. A day that already has the same shift is skipped, so saving twice does not double up. If the quick reader misses, the AI is asked.
8. **No page title.** The switch says it.
9. **The Schedule / Timesheet switch is about as big as the clock bar.**
10. **The time now is in the clock bar** ("Now 12:49"), kept up to date. It is the Mac's time, not the phone's.
11. **Managers: Me / Team at the top.** Me is your own schedule and hours. Team is who is in today, hours to answer, and the team schedule to share.
12. **Team is shorter:** no heading, fewer words, and "Add a shift" folded away until you tap it.

## VAT
13. **A small "VAT" button at the bottom of Receipts** (bookkeepers, managers, admin). It opens the VAT estimate from the saved receipts, for the dates picked on Downloads and shares. It shows the VAT and the total. VAT is taken from each receipt where it was read or typed, otherwise worked out from the total when the receipt says VAT was charged.
14. **Export sales tax report:** one file of those receipts with the VAT and totals, in the format picked (Excel, CSV or PDF). The Xero import is folded away under "Xero".
15. The receipts spreadsheet and the full workbook already have the VAT column and its total.
16. Decided: behind the VAT button on Receipts, so the page stays simple.

## Downloads and shares
17. **From and To are days** (for example 1 December to 15 December).
18. **The month buttons are shortcuts** that fill in both days. Sign off covers each month in the dates picked.

## For whoever runs the Mac
- New: `npm run voice` (`scripts/voice.sh`), `/api/shifts/bulk`, `/api/vat/receipts`, `/api/export/vat`. `/api/tts` takes `voice`.
- Tests: 67 API tests (2 new; the grouping test changed for 5 and 6) and the unit tests pass. The screens were checked in a phone-sized browser in mock mode. Kokoro has not been tried on your Mac: if `npm run voice` stops with an error, send me what the window says.
