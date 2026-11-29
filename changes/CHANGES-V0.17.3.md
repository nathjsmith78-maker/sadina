# SaDina V0.17.3: fixes from the 0.17.2 voice test (Nathan, 25 November 2026)

**Needs a restart.** This version changes the server, not only the screens. Stop SaDina, start the new one (steps at the end), then on each phone close SaDina and open it again.

## Receipts
- **Long receipts.** After each photo SaDina asks: "Is there more of this receipt? Say yes or no, or tap the tick or the cross." Yes (tapped) opens the camera for the next part; a spoken yes says "Tap the camera..." No reads all the photos together as one receipt (up to 8). If no total is found on any of them, SaDina asks: "I could not find the total. Take a photo of the bottom of the receipt, with the total on it?"
- **Currency from the location.** SaDina reads the shop's address, phone number and tax number. New World Newmarket, Auckland is New Zealand dollars; a Suva or Nadi address is Fiji dollars. A receipt that prints "NZ$" or "FJD" is taken at its word. A shop name alone never decides, because New World trades in both countries. The places are listed in `lib/currency.js` (Auckland suburbs, main New Zealand towns, Fiji towns): add more there as people travel.
- **Read back with the currency:** "...forty-seven dollars eighteen cents, in New Zealand dollars..."
- **When it isn't clear,** SaDina asks "Is this in Fiji dollars or New Zealand dollars? Tap one, or say it." Two big money coins: **FJ$** (light blue) and **NZ$** (navy, with stars).
- Each receipt keeps its currency. Lists show **NZ$47.18**. The receipts spreadsheet has a **Currency** column. Fiji VAT and TIN checks are skipped for a New Zealand receipt (it has 15% GST, not Fiji VAT), and it is left out of the VAT estimate.
- **Questions name the receipt.** A manager's "Resubmit" or "Ask to explain" now reads: "A question about your New World Newmarket receipt, NZ$47.18, Wednesday 25 November: Is this New Zealand dollars? Tap the arrow on it to answer."
- **Answering is clear.** Tap › on the sent-back receipt. SaDina reads the question, then the answers are on screen:
  - a question about the money: the **FJ$** and **NZ$** coins. Tap one, hear "It is in New Zealand dollars. Is this correct, Isaac?", and yes sends the answer and sets the receipt's currency.
  - any other question: **Yes** (that's correct) and **No**. No asks you to say what is right.
  - the **microphone** to say any answer. For **Resubmit**, the camera is there too.
- Managers get quick questions to tap when sending one back: "Is this in New Zealand dollars?", "Is this in Fiji dollars?", "What was this for?", "The photo is hard to read...".

## Delete and correct, the same everywhere
- **Swipe a line left** on Notes, Receipts or the Schedule and it stays open on two buttons: the **pencil** (correct it) and the **bin** (take it off). Both ask first and say what they did, as Notes did ("Taken off your list.").
- **Pencil on a receipt** (while it waits): "Tell me what to change. For example: the amount is 47 dollars 18 cents, or it is New Zealand dollars." SaDina reads the receipt back with the change and saves it after yes. The receipt's › page has the pencil and bin too.
- **Pencil on a note:** say it again; "You said: ... Is this correct?"; yes changes it.

## Schedule
- **Arrows under the days** go to the week before and after (and the month before and after in Month). The week's dates are at the top. Saying a schedule while looking at a later week fills that week.
- **Each day shows ⏳ until a manager confirms it, then ✓.** Tap a day to hear it ("...waiting for your manager to confirm"). A manager confirms on the person's **Schedule** tab with **✓ Confirm N shifts this week**; the person is told. If the person changes a confirmed day, it waits again.
- **Pencil on a day:** "Say the times for Wednesday 25 November. For example: 8 to 4, with a break at 12. Or say day off." It replaces that day only, even a day already gone. **Bin on a day:** "Take this day off your schedule?"
- **Breaks are saved.** "I work Monday to Friday, 8 a.m. till 4 p.m. with a break at 12 o'clock" is read back as "...with a half-hour break at 12 pm". If the length isn't said, SaDina assumes half an hour and says so, so a no catches it. "Lunch from 12 to 1" and "an hour's lunch at 1" work too. The break shows on the day (☕ 12:00) and on the manager's page, and the schedule spreadsheet takes it off the hours.

## Screen
- **Messages:** no box around the person at the top. The big face and name at the bottom show who you're writing to.

## Not done yet
- **Exchange rate.** New Zealand amounts are kept in New Zealand dollars and labelled, not converted. Totals such as "spent" on a manager's page still add them as if they were Fiji dollars. Converting to FJD is the next step.
- **Speed.** Measure each step on a real phone (unchanged from 0.17.2).

## Tests
89 API tests pass (3 new: currency, sent-back answers and corrections, schedule breaks and confirmation). The voice-only screens were also driven in a phone-sized browser: two-photo receipt, currency choice, swipe, answering with the NZ$ coin, schedule with a break, week and month arrows, one-day change, the manager's Confirm. Real phones, real voices and a real receipt reader have not been tried with this version.

## Updating (with SaDina-data set up)
1. Stop SaDina (Control-C in its Terminal window).
2. Unzip `sadina-v0.17.3.zip`, then `cd sadina-v0.17.3` and `npm install`.
3. `npm run share`. Terminal should say "Data: /Users/nathansmith/SaDina-data" and show `>>> Phones anywhere: https://...`.
4. This is the first restart since 0.17.2, so **the link changes once** (0.17.2's note). Send Isaac and Varx a new invite (cog > Users > their card > Send invite). After this, stopping and starting SaDina keeps the same link.
