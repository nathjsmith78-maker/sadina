# SaDina V3: what changed (20 November 2026)

From Nathan's review of V2. Numbers match the V2 review notes.

| # | Note | What V3 does |
|---|---|---|
| 1 | PIN box won't take numbers | Fixed. The code that signs you in when you press Enter was blocking every other key. Typing now works on phone and Mac. |
| 2 | Profile name | Nathan Smith stays as himself and becomes the admin (note 7). Jodi Smith is the CEO. Names can now be changed under More, People, Edit. |
| 3 | Colours | Jodi's sunflower palette, brightened: bright orange #FF6B1A, bright yellow #FFE21A, Burnt Henna #7E392F (buttons), Deep Rust #5A2420 (text on orange). The sunflower SD badge is the logo and home-screen icon. |
| 4 | Edit people | More, People, Edit: name, organisation, title, role, profile, usual language, new PIN, and "Can sign in". Names must be unique. The app always keeps at least one admin or CEO. |
| 5 | All languages | Everyone can use English, Vakaviti or Hindi. Pick "Speaking:" on Capture; Vaks has a 🗣 button on his screen that switches and says the language. The "usual language" is just the starting choice. |
| 6 | Group people | People are listed by organisation. On upgrade everyone is put in your workspace's organisation; use Edit to move Koto to Naivuatolu Cafe. |
| 7 | Admin role | New "admin" role with the CEO's powers. On first start of V3, the person in ADMIN_NAME (Nathan) changes from CEO to admin. |
| 8 | Sunflower spinner | The petals turn around the SD while it is thinking, on both profiles. |
| 9 | VAT misread | The AI is told to copy the printed VAT line, never calculate it. New "VAT ($)" box on each receipt so you can correct it. VAT lower than 12.5% of the total is normal when some items are zero-rated and is no longer a warning. The app now adds up the items itself, so a wrong "does not add up" from the AI no longer fails a receipt. |
| 10 | Override switch | When a receipt check failed, "Before you approve" shows an "Override and accept" switch with quick reasons (Checked against paper receipt, Small difference, accepted, Photo unclear, paper receipt seen, VAT checked by hand) or your own. The reason goes in the audit log. |
| 11 | Button wording | "✓ Check and approve" (and "✓ Override and approve" when a check failed). |

## Updating from V2
Same as last time: stop both Terminal windows, unzip, copy `.env` and the `data` folder from the V2 folder into the new one, `npm install`, `npm start`, restart the tunnel. Close and reopen the home-screen app; delete the old icon and add the new one.

## Not changed yet
- SaDina Daily Report for Naivuatolu Cafe.
- Tested in mock mode only. Try the receipt that showed VAT $6.24 again with your key.
