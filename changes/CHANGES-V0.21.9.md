# SaDina 0.21.9: faster, and chat is instant (14 December 2026)

The Matanataki team found SaDina too slow for everyday chat and went back to Threema. The cause was in SaDina itself, not Railway's capacity: the Hobby plan lets a service use up to 8 vCPU and 8 GB of RAM per replica, far more than SaDina needs.

## What was slow, and what changed

Measured on the same computer with 20,000 chat messages in the database:

| | 0.21.8 | 0.21.9 |
| --- | --- | --- |
| Chat list (`/api/chat/threads`), server time per request | about 700 ms | about 16 ms |
| Unread messages (`/api/chat/unread`) | about 650 ms | about 12 ms |
| A new message reaching the other person's open chat | up to 6 s (list: up to 15 s) | under 0.1 s |
| `app.js` sent over the network | 331 KB | 94 KB (compressed), then nothing: kept on the phone |

**1. Unread messages were counted the slow way.**
- Every time a phone refreshed the chat list, the server read every message the person had ever received, and ran two more database lookups for each one.
- With a few thousand messages that took most of a second. The server answers one request at a time, so several phones refreshing every 15 seconds kept it busy and everything else waited behind them.
- Now the database skips messages already read, and only the unread few are looked at.

**2. Chat was not live.**
- Phones asked "anything new?" every 6 seconds in an open chat (8 on Voice only) and every 15 seconds on the chat list.
- Now each open SaDina keeps one connection open (`/api/events`, server-sent events), and the server says which chat changed the moment something happens: a new message, a reaction, a delete, or a message being read (ticks).
- The phone then fetches just that chat. This works on the normal and the Voice only screens.
- If the connection drops, it reconnects after 5 seconds. The old checks still run in the background, but only every 20 to 30 seconds, so nothing is missed.
- A short heartbeat every 25 seconds keeps the connection open through Railway's proxy.
- People only hear about chats they are in. Nothing crosses organisations.

**3. The app's files were sent in full, every time.**
- Nothing was compressed, and the phone fetched every file from the network on each open.
- Now everything is compressed, and the app's files are kept on the phone and used straight away, so opening SaDina no longer waits on a slow connection.
- `sw.js` is always checked, so a new version still arrives. The **Update** banner clears the phone's copy and fetches fresh files.
- **Each release, change `C` at the top of `public/sw.js`** (now `sadina-0-21-9`).

## For Railway

- Deploy as before.
- One new package, `compression`, is in `package.json`, so Railway installs it by itself.
- No settings change is needed.
- If SaDina is still slow after this, look at the service's **Metrics** tab on Railway. High CPU there would point to something else.

## Tests

- 139 API tests pass, including two new ones:
  - a message reaches the other person at once, and never another organisation
  - the app is sent compressed, and `sw.js` is always checked
- Checked in two browsers: a message sent by Mere showed on Koto's open chat 0.07 s later, and on reopening, `app.js` came from the phone (0 bytes over the network).
