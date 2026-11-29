# SaDina V0.20.1: Nathan's notes on 0.20 (27 November 2026)

**Needs a restart.** Stop SaDina, start the new one (steps at the end), then on each phone close SaDina and open it again.

## Saying a week of shifts
- **"Monday to Friday, ten till four"** works on the Schedule (voice only and the full screens). SaDina reads back each day and asks once.
- These also work now: "10 'til 4", "10 in the morning till 4 in the afternoon", "ten a.m. till four p.m.", "nine thirty till four", "half nine till quarter to five", "4 in the afternoon till 10 at night".
- **One day with its date is that one day.** "Monday, fourth of December, 9 a.m. to 10 p.m." was read as the whole of December, and "Monday, 4 December, ..." as every Monday. Both are now just 4 December.

## "Is this correct?" answered in a full sentence
- **"Yes, it is correct"**, "That's right", "Yes, no problem", "Io, sa dina", "Haan, sahi hai" all count as yes.
- **A turned-round yes is a no.** "That's not right" and "It is not correct" used to count as *yes*, because of the words "right" and "correct". They are now no. "Sega ni dina" is no.
- Yes and no together ("No, it is correct") is unclear, so SaDina asks again instead of guessing.
- SaDina listens a little longer for the answer (6 seconds, was 4.5), and the speech recogniser is told to expect a yes or a no.

## Managers change people's shifts
- **Time, Team: each person now has ✎ Shifts**, next to Fix times. It opens their Schedule on that week, with the day open to change: times, break, take a shift off, add one, copy the day or the week.
- Under **＋ Add a shift**, **✎ Change this person's shifts** does the same for anyone, even someone not on that day.
- The person is told about each change. A manager's change counts as confirmed.

## "Tell me about your shift"
- After **Finish for the day**, SaDina asks **"Tell me about your shift"** (it was "What did you work on today?"). People can say where they worked and what they did in one go.
- **If they don't say where, SaDina asks "Where were you working?"** Skip is fine, because the note is already saved.
- The place is saved with the note and shows in front of it ("Bakery: made the pies and cleaned up") on the Timesheet, the person's page and the downloads. It isn't added twice if the words already say it ("I was in the kitchen making the bread").
- The place is read from the words. With a real model, the model is asked when the words don't make it clear.

## The admin deletes group chats
- **Settings, Group chats** (admin only): every group, including ones the admin isn't in, with who is in it and how many messages. **Delete** removes the group for everyone.
- An admin who is in a group also has **Delete group** at the top of that group.
- Every message and recording in the group is removed. The members are told ("Jodi Smith deleted the group ..."), and it is in the audit log. It can't be undone.
- Only the admin can do this, not managers or C-suite. Managers can still delete single messages (0.20).

## Not done yet
- The voice-only screens have no Delete group (the admin uses Settings).
- Place names are read with simple rules in mock mode. Unusual names said without "at" or "in" may be missed, in which case SaDina just asks.
- A day off is still done by taking the shift off (swipe left), as agreed.

## Tests
112 API tests pass (5 new for 0.20.1, using the exact phrases from the notes), plus the rule tests. In a phone-sized browser: ✎ Shifts on Time, Team opening the person's Schedule; Finish for the day, then "Tell me about your shift", then "Where were you working?"; Settings, Group chats. Not yet tried on real phones or with real voices. Please try "Monday to Friday, ten till four" and "Yes, it is correct" on a phone.

## Updating (with SaDina-data set up)
1. Stop SaDina (Control-C in its Terminal window).
2. Unzip `sadina-v0.20.1.zip`. In Terminal type `cd ` (with a space), drag the `sadina-v0.20.1` folder in, press Return, then `npm install`.
3. `npm run share`. Terminal should say "Data: /Users/nathansmith/SaDina-data" and show `>>> Phones anywhere: https://...`.
4. On each phone, close SaDina and open it again.
