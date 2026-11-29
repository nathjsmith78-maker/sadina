# SaDina V0.17.2: fixes from the 0.17 review (Isaac's phone, 25 November 2026)

**Goes live without a restart.** Everything below except the last section is in the app's screen files, which SaDina serves fresh, so the running SaDina and its link stay as they are. On each phone, close SaDina and open it again (or pull down to reload) to get it.

## Voice only
- **Stuck on the tick (Notes, "Main list?").** When one sentence was cut off by the next, SaDina waited for ever for the first to finish. Now stopping always finishes it, and no sentence can wait longer than it could take to say.
- **Yes or no questions** say how to answer: "Say yes or no, or tap the tick or the cross." If SaDina can't tell what was said, it says that line and listens again (before, it just sat there).
- **Notes read-back:** one short line. "Added: Feed the chickens. Main list? Yes or no." For several: "Added 2 things. First, ... Main list?" then "Next, ...". Lead-in words such as "Create a note to" or "Remind me to" are dropped from the saved note.
- **Receipts list refreshes itself** every few seconds while it's open, and SaDina says it out loud when a manager acts: "Your Timeless Eats receipt was approved." / "...was paid back." / "...was sent back to you. Tap the arrow on it to answer."
- **Answering a sent-back receipt:** tap › on it. SaDina reads the manager's question, then "Tap the microphone to answer." Speak, hear "You said: ... Is this correct, Isaac?", and yes sends it. The receipt is marked answered and the manager is told. For **Resubmit**, a camera is there too: the new photo is read back, and yes replaces the old one.
- **Back arrow** (not Home) on the receipt, Timesheet and Schedule screens.
- **Dates said as words** in everything SaDina speaks: "Wednesday 23 September", not "2026 to 9 to 23".
- **Schedule by voice fills the whole week:** said on a Tuesday, "Monday to Friday" now includes this Monday (unless there's a shift there already).
- **A bit faster:** screen prompts heard once play straight away after that.

## Manager
- Home team line: "tap someone to see their timesheets, schedule, receipts and **notes**".
- A person's page: **Notes** is the fourth tab, showing what's on their list (★ main list first) and what they've ticked off in the last two weeks.
- The person page opens on **Week** (Monday to Sunday, ‹ › to move week by week, dates at the top). In a week, the **Timesheet shows all seven days**, with "not clocked in" on empty ones, like the Schedule.
- **Approve anyway** says plainly that a reason is needed, and that it's kept in the audit log.

## Takes effect the next time SaDina is started: the link stays the same
- The secure link now runs on its own. **Stopping and starting SaDina (an update) keeps the same link**, so phones stay signed in. It changes only if the Mac restarts, or if you ask for a new one with `npm run share:new`.
- The link SaDina is using right now is the old kind: it will change once, the next time you stop SaDina. After that it stays.

## Not done yet
- Speed: most of the wait is speech-to-text and the AI reply, not the app. Next step: measure each step on a real phone.
