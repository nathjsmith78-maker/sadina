# SaDina V0.19: the new look, shifts in bulk and the photo fix (26 November 2026)

**Needs a restart.** Stop SaDina, start the new one (steps at the end), then on each phone close SaDina and open it again.

## Spreadsheets and PDFs (review 16 to 18)
- **Every download has the new look** you approved: an orange band with the logo and a big title, a yellow line saying whose and which dates, bigger writing (12 point), taller rows, cream on every other row, no grid lines and an orange total line. Printing fits the page width, with the heading row on every page.
- **The PDFs match**: the same band, colours and bigger writing. Long writing now wraps onto up to 3 lines instead of being cut off, and each column is as wide as what is in it.
- **Daily report front page** ("Day at a glance"): the day in four big-number boxes (staff on, hours worked, dishes made, drinks sold), opened and closed times, the money as ruled lines ("Takings less expenses" in yellow, a short till in red), a box for each guest complaint (green Resolved or red Not resolved, with the action taken), a box for each accident, the manager's comments in a box, and who signed. The tables that were there before follow it, in the new look. In the PDF and when printing the Excel file, a box is never split across two pages.
- Not changed: the full workbook built from the MPL template keeps its own design.

## Screens (review 19 and 20)
- **Week arrows under the days**, as big round orange buttons with the yellow arrow, like Back on the voice screens: on the manager's Timesheet, Schedule, Receipts and Notes tabs for a person, on your own Schedule and Timesheet, and on the voice Timesheet, which now goes week by week (it showed the last 14 days before).
- **The languages are one row along the bottom** of Receipts and Notes: English, Vakaviti, Hindi, Rotuman, All. Tap one: it lights up, and on spoken profiles SaDina says its name in that language.

## Many shifts at once (review 21)
- **Copy this week**: on a person's Schedule (manager), "Copy this week to" Next week, Next 2, 4 or 8 weeks. Shifts already on those days are replaced, so copying twice does not double up.
- **Copy this day**: tap a day on the Schedule; under its shifts, tap the days to copy it to, then Copy.
- A manager's copies are confirmed and the person is told; your own wait for a manager, as before.
- **Saying a whole week** ("This week, Monday to Friday, 9 a.m. to 6 p.m.") now:
  - makes all five shifts, Monday too, even when said on a Thursday (before, it only made the days from today);
  - understands "every day except Wednesday" and "weekdays but not Friday" (before, "except Wednesday" made Wednesdays only);
  - reads back every day on its own: "Monday 23 November, 9 am to 6 pm. Tuesday 24 November, 9 am to 6 pm. ..." and, when it runs for more weeks, "Then the same each week, until ...". One yes saves them all.
- A schedule said without a week ("Monday to Friday 9 to 6") still means the next four weeks, as before.

## Photos (review 22)
- **Photos that would not upload**: newer iPhones make photos of 20 MB and more, over SaDina's limit, and the error never showed, so Add a photo did nothing. Now the phone makes the photo smaller before sending it (your photo; receipt photos only when over 8 MB, so their writing stays sharp), the limit is 40 MB, and SaDina always says why a photo cannot be used.
- iPhone HEIC photos are turned into JPEG on the Mac. Choosing the same photo again after a problem works now.

## Tests
104 API tests pass (4 new for 0.19), plus the rule tests. In a phone-sized browser: copying a week and a day, the arrows at the bottom, the language row, and the new Excel and PDF files drawn and checked page by page. Not yet tried on a real iPhone (photo sizes, HEIC) or with real voices saying a week.

## Updating (with SaDina-data set up)
1. Stop SaDina (Control-C in its Terminal window).
2. Unzip `sadina-v0.19.0.zip`, then in Terminal: `cd ~/Desktop/sadina-v0.19.0` (or wherever you unzipped it) and `npm install`.
3. `npm run share`. Terminal should say "Data: /Users/nathansmith/SaDina-data" and show `>>> Phones anywhere: https://...`.
4. On each phone, close SaDina and open it again.
