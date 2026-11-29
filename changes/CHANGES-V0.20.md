# SaDina V0.20: sheets per organisation, Day at a glance wording, messages like WhatsApp (26 November 2026)

**Needs a restart.** Stop SaDina, start the new one (steps at the end), then on each phone close SaDina and open it again.

## Sheets per organisation (review 23)
- **Settings, Spreadsheets** (C-suite for their own organisation; the admin for any organisation):
  - **Colours**: SaDina orange and yellow, Ocean blue, Forest green, Charcoal grey or Berry red. Used in the Excel files and the PDFs.
  - **Timesheet and Schedule columns**: tap a column to leave it out (Name and Date always stay).
  - **Daily report front page**: tap a part to leave it out (for example Guest complaints, for a business without guests).
- Every download for that organisation uses it straight away. Each change is in the audit log.
- First use: set the restaurant up the way it works. Other businesses can be set up when they join.

## Day at a glance (review 24)
- "Takings" is now **Daily sales**, "Takings less costs" is **Sales less costs**, and "Staff" is **Staff hours** (in hours and minutes). On the Daily report screen, the Home strip ("Sales today") and every download.
- **Who is on and who is off**: today, who is clocked in now (or on a break, and since when) and who is off (finished, absent, not in yet). Another day: who worked and who did not. On the screen and on the report's front page.

## Messages (review 25 and 27)
- **Reactions**: tap a message, then 👍 👎 ❤️ 😂 or 🙂. One each, like WhatsApp: tap another to change it, the same one again to take it off. They show under the message with how many.
- **Delete**: only managers, and they can delete anyone's message. It shows as "Message deleted by ..." for everyone (on the voice screens too), and the recording is removed. Each delete is in the audit log.
- **The message box**: the box, then the microphone, then the keyboard, then the paper airplane to send, on the far right.

## On the list for later (review 26)
- Alerts when laws or pension fund rules change ("Change detected, please check with your accountant / pension fund"). Not built.

## Not done yet
- Reacting from the voice-only screens (they show reactions as words only, through the screen reader).
- The full workbook built from the MPL template keeps its own design and colours.

## Tests
107 API tests pass (3 new for 0.20), plus the rule tests. In a phone-sized browser: reacting and changing a reaction, the Delete button for a manager, the new message box, the Spreadsheets card (colours, columns, daily parts), and who is on and off. Not yet tried on real phones.

## Updating (with SaDina-data set up)
1. Stop SaDina (Control-C in its Terminal window).
2. Unzip `sadina-v0.20.0.zip`. In Terminal type `cd ` (with a space), drag the `sadina-v0.20.0` folder in, press Return, then `npm install`.
3. `npm run share`. Terminal should say "Data: /Users/nathansmith/SaDina-data" and show `>>> Phones anywhere: https://...`.
4. On each phone, close SaDina and open it again.
5. Then, as Jodi or the admin: Settings, Spreadsheets, to set up the restaurant.
