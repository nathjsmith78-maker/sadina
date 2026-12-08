# SaDina 0.21.6 — Metrics for the admin (8 December 2026)

## What's new

**📊 Metrics: Settings → Metrics (only the admin sees it)**

- **Period:** the last 7, 14, 30 or 90 days.
- **Top tiles:**
  - how many people used SaDina, out of everyone;
  - total time in SaDina, with the number of visits and the average visit length;
  - sign-ins and failed sign-ins;
  - who is on right now, and the number of countries.
- **Each day:** a bar chart of the time spent each day, with the number of people.
- **People** (most time first):
  - the number of sign-ins, visits and days used, and when they were last seen;
  - total time, with the country flags.
  - Tap a person to see the average visit, failed sign-ins, countries, devices (e.g. "iPhone · Safari · Home Screen app") and last sign-in. It also shows how much of their time is estimated.
- **Not used in this period:** the people who haven't opened SaDina.
- **Countries:** time, people and sign-ins per country, with flags.
- **Parts of SaDina used:** time per area (Chat, Notes, Receipts, Schedule & timesheets, Daily Report…).
- **Recent sign-ins:** the last 60, with time, country and device. Failed ones are in red, with the reason (wrong password, too many tries). There's also a count of failed sign-ins by name.
- **⬇ Excel / ⬇ PDF:** the same figures as a download (Overview, People, By day, Parts used, Sign-ins).

## History from before this update

- **Estimated from earlier activity:** SaDina already holds a record of what people did: receipts, clock in/out, clock notes, chat messages, to-dos, notes, Daily Report entries and the audit log. Metrics uses these to estimate time and visits from before the update. Actions 30 minutes apart or less count as one visit. This history goes back as far as the data does, so two weeks or more is no problem.
- **Clearly marked:** the page says from which date figures are estimated, and each person shows how much of their time is estimated.
- **What can't be recovered:** countries and devices were never recorded, so they start from this update.

## How it is counted (from this update on)

- **Check-ins:** while SaDina is open on screen, it checks in once a minute with the part being used. Nothing is sent while the app is hidden or the phone is locked.
- **Visits:** a gap of more than 10 minutes starts a new visit.
- **Sign-ins:** every sign-in is recorded, failed ones too, including sign-in links and attempts blocked for too many tries.
- **Country:** looked up on SaDina's own server from the internet address, so nothing is sent to an outside service. A VPN shows the VPN's country.

## Privacy

- **Who sees it:** only the admin; managers, C-suite and staff get no access.
- **Addresses:** internet addresses are kept cut short (e.g. 202.62.17.0), never in full.
- **How long:** sign-in and visit records are kept for 400 days, then removed automatically. Nothing else is touched.
- **Tell your staff:** it's worth letting staff know that sign-ins and time in the app are recorded.
- **Data attribution:** country data comes from GeoLite2, created by MaxMind (https://www.maxmind.com).

## Safe to update

- **No data deleted:** no receipts, passwords, chats, notes or other data are changed or removed. The update only adds two new tables (sign-ins and visits).
- **New package:** `geoip-country` (offline country lookup, about 8.5 MB). Railway installs it automatically from package.json.

## Tests

- **Rule checks:** device names, shortened addresses, flags, and the totals for people, days, countries, parts used and failed sign-ins.
- **API test:** sign-ins and failed sign-ins are recorded with country and device; check-ins build visits; managers and staff get "not allowed"; downloads work.
- **Result:** all 133 API tests pass.
