# SaDina V4: what changed (20 November 2026)

From Nathan's review of V3. Numbers match the V3 review notes.

| # | Note | What V4 does |
|---|---|---|
| 1 | Sign in with email | The sign-in box asks for an email (capitals don't matter). Add each person's email under More, People, Edit. Anyone without an email can still sign in with their name. Optional: `ADMIN_EMAIL=` in `.env` gives the first admin an email. |
| 2 | Forgot PIN | "Forgot PIN?" on the sign-in screen. If email is set up (`SMTP_*` and `MAIL_FROM` in `.env`), it emails a one-time link (works once, for one hour) that signs the person in and asks for a new PIN. Without email set up, it tells the admin and CEO in the app. Everyone can also use "Change my PIN" on More. |
| 3 | Rename the button | "Understand it" is now the sunflower badge, labelled "SaDina". |
| 4 | Mic sends by itself | When you stop talking, the record is filled in with no extra tap. |
| 5 | Can't switch profiles | Switching worked in testing, but the sign-in screen only offered people who had already used that phone, and voice-only people had no way back without a new link. Now voice-only people (🎤 Vakasa) stay saved on the phone: tap their name to switch back. Their ⏻ button switches user instead of signing out for good. |
| 6 | Mic not working | Three ways, tried in order: (1) a speech service if one is set up in `.env` (works on every phone, recommended: OpenAI Whisper, see `.env.example`); (2) the browser's own listening; (3) if the phone can't, a clear note on screen to use the keyboard's 🎤 and then tap the sunflower. |
| 7 | Mic button look | Big bright-orange microphone with black symbol, and a pulsing ring while it listens. |
| 8 | Orange and black | Buttons, chips, tabs and highlights are orange with black writing. Delete stays red so it stands out. |
| 9 | Tap the logo to go home | The sunflower at the top left goes back to a clear Capture screen, asking first if anything is unsaved. |
| 10 | Bigger Capture screen | Capture fills the screen down to the bottom bar, with big buttons. |
| 11 | English and Vakaviti only | Hindi is gone from "Speaking" and from Vakasa's language button. |

## Good to know
- On iPhone, the app's own mic is only reliable with a speech service set up. Without one, use the keyboard's 🎤.
- Vakasa's voice-only screen needs a speech service to understand him at all.
- Tested in mock mode with 41 automated tests and a phone-sized browser. Not yet tested with a real speech service or real email.

## Updating from V3
Stop both Terminal windows, unzip, copy `.env` and the `data` folder from `sadina-v3` into `sadina-v4`, then `cd ~/Desktop/sadina-v4`, `npm install`, `npm start`, and restart the tunnel.
