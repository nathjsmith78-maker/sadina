# SaDina 0.22: timesheets work like schedules, and chat is fast again (18 December 2026)

Built from 0.21.8, because the 0.21.9 zip is not available. The 0.21.9 speed work is redone here (part 2), so nothing from it is lost.

## 1. Timesheets work like schedules (review 0.22)

### Staff: My hours

- **Every day of the week shows**, blank days too. A blank day has a **＋ Add** button, so it is clear you can put in hours for it.
- **＋ Put in my hours** is a big button at the top of the Timesheet, with one line under it: "Forgot to clock in? Put in your start and finish times, and your manager ticks them."
- **Hours you put in show as real times**, in bold, on a light yellow row, with ⏳ until a manager ticks them. Before, the day showed "–…" and a small grey line.
  - ✓ shows after the manager ticks them.
  - ✕ shows if the manager says no, as before.
- **Waiting for a tick** shows under the Total, with the hours still waiting.
- **The timer (Clock in) is unchanged.** Clock times stay exactly as tapped.

### Copying hours

- **⧉ on a day** copies its hours to other days: pick any of the 7 days before or after it, up to today.
- **Copy this week's hours to** (under the week) copies the whole week to another week: two weeks back, one week back, or the next week as far as today.
- Copying works like copying shifts, with three rules:
  - **Days still to come** are left alone. Hours are only for days that have happened.
  - **Days you clocked in on** are left alone, so real clock taps are never covered over.
  - **Signed-off months** are left alone.
- The message after copying says how many days were copied and how many were left alone, and why.
- Copied hours wait for a manager's tick, like hours you type in. Each one says "Copied from Mon 14 Dec".
- The admin and C-suite, who may fix their own times, get their copies saved straight away.

### Managers: Hours to tick

- On the Team page, **Hours to answer** is now **Hours to tick**. Hours are grouped by person.
- Each day has **✓** (tick) and **✕** (say no).
- **✓ Tick all** ticks every day waiting for that person at once.
- The person gets one message ("Koto ticked your hours on 5 days"), not one per day.

### For the server

- `POST /api/time/requests/copy` `{ source: 'day' | 'week', date, targets: [...] }` files the copies. Its answer is `{ added, saved, days, skipped: [{ day, why }] }`.
- `POST /api/time/requests/approve` `{ ids: [...] }` ticks many at once, for managers. Its answer is `{ approved, skipped }`.
- `GET /api/clock/mine?from=&to=` now returns every day in the range, and `waiting` (hours still to tick). Ticked requests come back with `ask.status = 'accepted'`.

## 2. Speed: the 0.21.9 work, redone

Measured on the same data, with 20,000 chat messages:

| | 0.21.8 | 0.22 |
| --- | --- | --- |
| Chat list, one request | about 200–290 ms | about 50–70 ms |
| `app.js` over the network | 339 KB every time | 98 KB compressed, then from the phone |
| New message reaching the other phone | up to 6 s (list: 15 s) | straight away |

- **Unread counting** asks the database for unread messages only, not every message ever received.
- **Chat is live.** Each open app keeps one connection (`/api/events`). When a message, reaction or read tick changes, the server tells the phones in that chat at once. Polling stays as a fallback, every 30 seconds in a chat and every 60 seconds on the list.
- **Files are compressed** (the `compression` package). Fonts and icons are kept on the phone for a month.
- **App files come from the phone** (service worker), and are refreshed in the background. **Change `C` in `public/sw.js` with each release.** It is now `sadina-0-22`.

## Deploying

Deploy as before. Railway installs the one new package (`compression`) by itself. The database needs no changes.

## Tests

139 API tests pass, two of them new: one for copying and ticking hours, and one for live chat and compression. Two older tests were updated:

- An empty month now returns every day, blank.
- The version check accepts 0.22.
