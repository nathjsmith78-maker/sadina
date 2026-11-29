# SaDina V0.17.1: invite links that work on a phone

## The problem
Invite links said `http://localhost:3000/...`. On a phone, "localhost" means the phone itself, so the link showed "This site can't be reached".

## What changed
- **Invite and reset links never say localhost.** They use the best address a phone can reach:
  1. `PUBLIC_URL` from `.env`, if you've set one (a fixed address of your own).
  2. The **secure link** from `npm run share` (below): works on any phone, anywhere, and the iPhone microphone works.
  3. Otherwise your Mac's **Wi-Fi address**, e.g. `http://192.168.1.20:3000`. This works only on phones on the same Wi-Fi, and an iPhone may block the microphone because it isn't https. The invite box says so, in yellow.
- **`npm run share`** starts SaDina with a secure public address from Cloudflare (`https://something.trycloudflare.com`). No account needed. Terminal shows it as `>>> Phones anywhere: https://...`, and invites use it straight away.
- On start, Terminal also shows `Phones on this Wi-Fi: http://192.168.x.x:3000`.

## To send Varx (or Isaac) a link that works anywhere
1. Once only, in Terminal: `brew install cloudflared`
2. Stop SaDina (Control-C), unzip 0.17.1, `cd sadina-v0.17.1`, `npm install`.
3. `npm run share`, and wait for the line `>>> Phones anywhere: https://...`.
4. In SaDina: cog > Users > their card > **Send invite** (or **Copy the link** and send it on WhatsApp).
5. They tap the link on their phone. It signs them straight into Voice only.

## Know this
- The trycloudflare address is **new every time SaDina starts**. A phone signed in on yesterday's address is signed out on today's, so send a new invite after a restart. Keep the Terminal window open and the Mac awake while people use it.
- For a permanent address (the real rollout), set up a named Cloudflare tunnel or a server, and put its address in `PUBLIC_URL`.
- Anyone with the address can reach the sign-in page. Sign-in still needs a one-time invite link or a password.
