# SaDina V0.21.1: a receipt shows straight away (3 December 2026)

## What was wrong
A receipt sent in by staff did not show in the totals at the top of the Receipts page or on the Daily Report. There were two causes:
1. **The top of the Receipts page showed only your own receipts.** A manager saw "Mine" first, so a staff member's receipt only counted after tapping the team tab. It also showed one total, not spent / approved / waiting.
2. **A receipt is filed under the date printed on it.** Receipts in Fiji print the day first (03/12/26 is 3 December). If the photo reader takes it month first, a 3 December receipt is saved as 12 March and shows on no report for today.

## Fixed
- **Receipt dates are read day first.** The photo reader is told that receipts here put the day first, and it is told today's date.
- **Wrong dates are turned round.** If the date comes out after today, or more than a month old when swapping day and month would make it recent, SaDina swaps them. The person sees: "The date was read as … It is now … Check it." A receipt that is really dated after today is still flagged.
- **Receipts page, top bar:**
  - Managers, C-suite and bookkeepers now open on their organisation's receipts. "Mine" is one tap away.
  - The top shows **this month**: spent, approved, and waiting for approval.
  - Under it, the all-time total, the float balance (petty cash) and how many are still to check.
- **Daily Report (General):**
  - **Day at a glance** now shows **Approved** and **Waiting for approval** under Spent today. Approving a receipt moves it from waiting to approved straight away.
  - A new **Month to date** card shows spent, approved, waiting, paid back to staff, still to reimburse, and petty cash paid out.
  - A new **Sent in today, dated another day** list catches any receipt sent in today with a different date (an older receipt, or a date read wrong). Nothing sent in goes missing. Each one has an **Open day** button. These count on the date printed on them, so nothing is counted twice.
  - The Excel and PDF front page has the same three additions.
- **Home strip (manager):** spent today, **month to date**, to reimburse, working now.

## What did not change
- A receipt never needs anyone to be clocked in. That was already the case.
- The Hospitality type of Daily Report is unchanged.

## Tests
122 API tests pass. The 2 new ones follow a photo receipt from sending to approval, and a receipt sent in today with another date. The rule tests have new checks for dates and for spent / approved / waiting. Checked in a phone-sized browser: Home, the Daily Report and the Receipts page.

## Putting it on Railway
On GitHub, open the SaDina repository, then **Add file**, **Upload files**. Drag in everything inside the `sadina-v0.21.1` folder, then **Commit changes**. Railway redeploys by itself. Then close SaDina on the phone and open it again. Account should say 0.21.1.

## If a receipt still does not show
Open it on the Receipts page and look at the date. If the date is wrong, the person who sent it can fix it while it is waiting for approval (once approved, an approver unapproves it first), and it moves to the right day. If the date is right and it still does not show, send me the receipt's date and who sent it.
