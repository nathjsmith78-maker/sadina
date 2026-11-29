# SaDina V0.20.5: each voice its own again, with OpenAI's voices (29 November 2026)

On Railway, SaDina speaks with OpenAI's voices; Kokoro on the Mac can't be reached from there. Before this version, `TTS_VOICE=alloy` made April, James, Joanna, David, Priya and Ravi all sound the same.

## The voices
| In SaDina | OpenAI voice | Sounds like |
| --- | --- | --- |
| April (US) | nova | bright, friendly lady |
| James (US) | echo | calm man |
| Joanna (UK) | shimmer | soft lady |
| David (UK) | fable | the most British man |
| Priya (Hindi) | coral | warm lady |
| Ravi (Hindi) | onyx | deep man |

- Each phone picks its voice in Account, as before. Fiji Hindi is read by Priya or Ravi.
- `TTS_VOICE` no longer changes them all at once. To change one, add for example `TTS_VOICE_UK_M=ash` in Railway (US_F, US_M, UK_F, UK_M, HI_F, HI_M).

## Accents (recommended)
OpenAI's `tts-1` has no accents, so Joanna and David still sound American. Set **`TTS_MODEL` to `gpt-4o-mini-tts`** in Railway's Variables to fix that. Each voice then speaks with its accent (American, British or Indian, as in Fiji), and says Fijian words like Bula and Vinaka the Fijian way.

## Kokoro on the Mac
Unchanged. With `TTS_MODEL=kokoro`, the Mac's voices are used as before.

## Tests
114 API tests pass, and a new rule test checks each name's voice. Not yet listened to on a phone.

## Putting it on Railway
Upload or push this version the same way as before. In **Variables**, set `TTS_MODEL` to `gpt-4o-mini-tts` (recommended). You can delete `TTS_VOICE`, because it no longer does anything on OpenAI. Railway redeploys by itself. Then close SaDina on the phone, open it again, and pick a voice in Account.
