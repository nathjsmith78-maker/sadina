# SaDina V2: what changed (20 November 2026)

From Nathan's first phone trial. Numbers match the change list.

| # | Change | What V2 does |
|---|---|---|
| 1 | Paid with was blank | The receipt's payment line (CASH, EFTPOS, VISA...) now fills Paid with. A reimbursement with no Paid with is flagged. Mobile money and cheques are asked about, not guessed. |
| 2 | Long receipts not read | A tall photo is cut into overlapping strips the AI can read; several photos of one receipt are read together; the answer limit was raised (long receipts used to fail as "incomplete JSON"). |
| 3 | Thinking animation | A spinning SD badge with "Reading your receipt..." while it works, on both profiles. |
| 4 | More detail, several photos | Reads address, time, cashier, each item with quantity, discount, VAT, cash given and change, card ending. Shown under "Receipt details". "Add photo of the rest" adds pages to the same receipt. Description is filled from the items. |
| 5 | Log out or switch users | Tap your name at the top right: Switch user or Sign out. The sign-in screen lists names used on this phone (never PINs). |
| 6 | Why a record is flagged | Each record says why it needs a second look and how to clear it. Approve opens a "Before you approve" check; one tap confirms and approves. Owners can "Fix details" on their own record. |
| 7 | Download Excel button | A proper Excel card and a full-width download button on More, with the spinner while it builds. |
| 8 | Voice notes fill gaps | With a receipt open, a spoken or typed note is added to that receipt: it sets category, how it was paid and what it was for. The receipt stays in charge of the total, date and shop. |
| 9 | Prompt for missing info | Missing fields are highlighted and asked for in plain English on screen, with quick-pick buttons, and read out loud (switch off under More). The voice-only profile asks out loud, listens to the answer, and fills the record, up to three questions. |
| - | New look | Mango colour, Baloo 2 font (bundled in `public/fonts`, Open Font Licence, so nothing loads from Google), SD badge logo and home-screen icon. Header text is dark brown because white text on mango is hard to read in sunlight. |

## Not changed yet
- The three user profiles (Vaks, Jodi, the co-op General Manager) and the separate SaDina Daily Report for Naivuatolu Cafe.
- Tested in mock mode and with a stand-in model only. Try real long receipts with your Anthropic key before relying on it.

## Updating from V1
Keep your `.env` and `data` folder. Replace the other files with these, run `npm install`, then `npm start`. On the phone, close and reopen the home-screen app once so it picks up the new look.
