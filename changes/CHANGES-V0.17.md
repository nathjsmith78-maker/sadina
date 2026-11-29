# SaDina V0.17: what changed (sadinaOS 0.17.0)

From Nathan's 0.16 review notes (testing Voice only, 24 November 2026).

## Bugs fixed
- **Receipts missing from the manager's page.** A receipt is filed under its own date, so one dated 23 September (Coral Coast Divers, $1,290, sent in by Isaac today) was hidden in the November view. Now a receipt still waiting for a decision always shows on the person's page, and others show by their date or by the day they were sent in. The "second receipt that didn't save" (Grace Garden, 20 September) was the same thing: it was saved, but dated in September.
- **Read-back only worked some of the time.** On iPhone, sound that starts after a wait (reading a receipt) can be blocked, and SaDina then said nothing. Now the first tap unlocks one sound player that is used for everything, and if the Mac's voice still can't play, the phone's own voice says it.
- **Notes not read back.** Each new item was read out twice at once: the second cut the first off and started the microphone while SaDina was still talking. Now it is read once, then SaDina listens for yes or no.
- **"Nothing was recognised" on shifts.** The Time microphone sent your schedule to the money-and-notes reader. Schedule now has its own reader (see below). When SaDina can't make sense of something, it says what it heard.
- **No way back to Voice only.** After "Switch to voice and text", Home now has a big **Back to voice only** button, and Settings has **Switch to voice only**.

## Voice only
- **Settings cog** at the top right, next to the name. It opens the full Settings, with **Back to voice only** at the top. The sand dollar goes back.
- **Faces are full circles** everywhere (they went oval when squeezed into a row).
- **Messages:** the team along the top with first names. The person you're writing to is highlighted there and shown **big at the bottom** with their name.
- **Group names:** a name in the group name is matched to the team, so "Isack" or "Izak" becomes **Isaac**. Then: "The group is called Isaac. Is that right?" No: say it again. Names that sound alike also match when choosing who is in the group.
- **Time** now has three buttons: the **clock** (clock in and out only; green dot when you're in, orange on a break), **Timesheet** and **Schedule** (the same coins as the manager's pages). There is no microphone on the Time screen, so talking can't clock you in or out.
  - Clock: "Clock in?", "Clock in for your break?", "Clock back in from your break?", "Clock out for the day?". Big Yes and No buttons, or say yes or no.
  - Timesheet: this week's hours are said when it opens. Tap a day to hear it.
  - Schedule: **Week** (Monday to Sunday) or **Month** (a calendar). Tap the microphone and say your whole schedule, e.g. "Monday to Friday 8 to 4, and Saturday 9 to 12". SaDina reads it back ("Monday to Friday, 8 am to 4 pm. Saturday, 9 am to 12 pm. From Tuesday 24 November to Monday 21 December. That is 24 shifts. Is this correct, Isaac?") and saves it only after yes. A new schedule **replaces** your shifts on those days rather than adding to them, and the read-back says so.
- **Receipts** are listed like notes, newest first, each with its status: **⏳ waiting**, **✓ accepted**, **✓✓ paid back**, **↩ sent back**. Tap to hear it. **›** shows the photo, big, and reads it all out. **Swipe left to delete**, but only while it's waiting. Once accepted, SaDina says it can't be deleted.
- **Receipt order:** take the photo, SaDina reads the details out, asks anything the receipt doesn't show (how you paid), then **"Is this correct, Isaac?"**. Yes (said or the tick): **"Thank you. Saved."**, back to the list with the new receipt on it. No: **"Do you want to retake the photo?"**.
- **Notes:** ticked-off notes stay on the list with a **tick** and are crossed out. **Swipe left** to take one off the list. After a note is added you go back to the list, not Home.

## Not changed
- Spoken records still need a yes before anything is saved.
- The manager's pages work as in 0.16, apart from the receipts fix above.

## Updating (with SaDina-data set up)
Stop SaDina (Control-C), unzip, `cd` into the new folder, `npm install`, `npm start`. Terminal should say "Data: /Users/nathansmith/SaDina-data". Nothing to copy.
