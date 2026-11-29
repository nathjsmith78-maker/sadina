# SaDina V0.20.4: deleting done notes (27 November 2026)

**Needs a restart and `npm install`** (steps at the end).

## Done (crossed-out) notes can be deleted for good
- **The person** deletes their own notes with the bin under **Done** on the Notes page. They could already clear notes not yet done with ✕.
- **A manager or the admin** deletes a done note on the person's page, in the Notes tab. Only the crossed-out notes have a bin there.
- **A note not done yet is the person's own.** A manager or the admin can't delete or clear it (SaDina says "Only Wora Ker can delete a note that is not done yet").
- **Done notes delete themselves 30 days after they were done.** Both screens say so under the done list.
- Every delete, and each 30-day tidy-up, is in the audit log, with who did it and the note's words.

## Not done yet
- The voice-only screens don't show done notes, so there is nothing to delete there. The 30-day tidy-up covers them too.

## Tests
114 API tests pass (1 new for 0.20.4), plus the rule tests. In a phone-sized browser: the bin on a done note on a person's page, which deletes it. Not yet tried on real phones.

## Updating
1. Stop SaDina (Control-C in its Terminal window).
2. Unzip `sadina-v0.20.4.zip`. In Terminal type `cd ` (with a space), drag the `sadina-v0.20.4` folder in, press Return.
3. `npm install`, then `npm run share`.
4. On each phone, close SaDina and open it again.
