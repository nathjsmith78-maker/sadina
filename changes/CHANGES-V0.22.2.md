# SaDina 0.22.2: chat in each person's own language (29 December 2026)

Built from 0.22.1, and includes everything in it. For Matanataki only; Chat in other organisations works as before.

## What changes

- **You get messages in your own language.** If your usual language is English, every message reaches you in English, whatever language it was spoken or typed in. If it is Vakaviti, messages reach you in Vakaviti, and so on for Fiji Hindi and Rotuman. People set to "All four" get messages as they were sent.
- This also covers the chat list, phone alerts and what voice-only users hear.
- **The sender sees their own words.** Everyone else can tap "Translated from" to see them, and play the recording.
- **"I am speaking"** is a new row above the message box: English, Vakaviti, Hindi, Rotuman. It tells the mic what to listen for, and is remembered on that phone. It does not change the language you read in, so someone who reads English can speak Vakaviti.

## How to set it

- Your own: Settings > Profile and language. This sets the language you read in.
- Someone else's: Settings > Users > Edit > Usual language.

## Good to know

- SaDina does not work out the spoken language by itself. The right one must be lit in "I am speaking". Voice-only users are heard in their usual language.
- A typed message is taken to be in the sender's usual language. Vakaviti typed by someone set to English is not translated for English readers.
- Messages sent before 0.22.2, or before someone changes their language, stay as they were.
- A message waits up to 8 seconds for its translation. After that it goes in the words that were sent, and the translation is put in when it comes. If translation is not working, it still goes.
- Each message is translated once for each language its readers use, so the AI service is used a little more.
- Vakaviti and Rotuman translations are marked "may not be exact". They have not been tried with real speakers yet.

## Deploying

Deploy as before. The database updates itself.

## Tests

147 API tests pass. Slow and failed translations, and a chat between two people in a browser, were also checked with a stand-in for the speech and translation services.
