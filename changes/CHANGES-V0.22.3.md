# SaDina 0.22.3: Matanataki in English only (29 December 2026)

Built from 0.22.2, and includes everything in 0.22.1 and 0.22.2. For Matanataki only; other organisations keep all their languages.

## What changes

- Matanataki's people speak, type and hear SaDina in English. The "I am speaking" row, the language row on Notes and Receipts, and the language step in the welcome screens are hidden.
- Nothing is translated.
- This covers voice-only users too: SaDina listens for English, so spoken Fijian will not be understood.
- Everyone's saved language is kept for later.

## Why

Speaking is the main way people use SaDina. The default speech model, Whisper, does not list Fijian. Meta's MMS model does, but its licence is for non-commercial use only (CC BY-NC 4.0) and Matanataki is a commercial business. Meta's Omnilingual ASR also lists Fijian and is under Apache 2.0, which allows business use; it needs its own server and has not been tested with real Fijian speech.

## Turning languages back on

Set `MATANATAKI_LANGUAGES=1` in `.env`, or in Railway's Variables, and restart. Chat then works as described in `CHANGES-V0.22.2.md`.

## Tests

148 API tests pass, one of them new.
