# SaDina Assistant V1.1 beta: what changed

From Jodi and Nathan's review of V1.0.

## Home page
- Four big buttons: **Schedules and timesheets**, **Receipts**, **Notes**, **Team chat**. Each opens its own page with "‹ Home" to go back.

## Schedules and timesheets
- Clock in and out fills in your own timesheet (last 14 days).
- After finishing for the day SaDina asks "What did you work on today?". Say it or type it; it is saved with that day and shows in the timesheet and in the manager's CSV ("Work done" column).
- Anyone can add shifts to their own schedule. Managers can still set shifts for others.

## Receipts
- After the photo, the first question is "Whose money was it?": **My own money** (reimbursement) or **Petty cash**.

## Notes
- Type and tap the seacoin, or tap the mic and talk and it fills itself in.

## Team chat (new)
- "Whole team" room, plus one-to-one messages. Private messages are seen only by the two people.
- Type, or tap the mic and talk. Spoken messages are written down and the recording is kept, with a ▶ button to play it.
- New-message counts on the home page and in the chat list.

## First-use setup
- A short welcome, then choose **Voice and text** or **Voice only** (Text only removed), then a language.
- Languages: English, Vakaviti, Hindi, Rotuman, or All four. Change any time from More.

## Voice-only screen (Vakasa)
- Three numbered buttons (buckets): **1** money and receipts (photo or talk), **2** schedule and time (clock or talk), **3** notes (talk).
- After clocking out, it asks out loud what you worked on.
- Chat coin: shows a number when messages are waiting, reads them out (playing the sender's own voice when there is one), then the mic replies.
- Every button is now an orange cartoon coin: language, chat, switch user, yes, no, hear again, skip, try again, home.

## Speech
- Vakaviti and Hindi recognition is sturdier: the speech service is primed with common Fijian and Fiji Hindi words, and if a transcript comes back empty or garbled it listens again with automatic language detection.
- The AI expects regional dialects, Fiji Hindi and mixed languages, and asks rather than guesses an amount, date or name.
- This needs a real speech service (STT_BASE_URL, STT_API_KEY, STT_MODEL in .env) and testing with native speakers.

## Fixes
- Timesheet, Week view and "yesterday" used UTC dates, so in Fiji time days could be one off. Now local dates.

## Not yet (next round)
- Translated screens and spoken prompts in Vakaviti, Hindi and Rotuman.
- Translation of chat messages between languages.
- Managers' own claims going to an owner or board member; the accountant's monthly sample; pilot measures.
