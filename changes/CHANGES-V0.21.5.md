# SaDina V0.21.5: copy your own shifts, and say a run of days (6 December 2026)

## Copy your own shifts, like a manager does for staff
On **Schedule & timesheets → Schedule**, Week view:
- **⧉ Copy** under each day that has a shift. Tap it, tap the days to copy to (the next 7 days are shown), then **Copy to N days**.
- **The pencil on one of your shifts** (Change this shift) also has **Copy [day] to** at the bottom, the same as on a staff member's page.
- **Copy this week to** under the week: Next week, Next 2, 4 or 8 weeks. Shifts already on those days are replaced, so copying twice doesn't double up.
- Your copied shifts **wait for your manager to confirm them**, the same as shifts you add yourself. Your manager is told. C-suite and the admin don't wait.

## Say a run of days the way you'd say it
The Add a shift box (typed or said) and the voice-only Schedule now understand a start and an end:
- "Please add a shift from Monday 1st December from 9am to 5pm until Friday"
- "Monday 1st December to Friday 5th December, 9am to 5pm"
- "Starting Monday 1 December, 9 to 5, through to Friday"
- "From tomorrow until Thursday, 7am to 3pm"
- "Every weekday until the 12th, 8 to 4" (before, "until the 12th" was ignored)
- "From 3 December to 10 December except Sunday, 8 to 4"

**A weekday that doesn't match its date:** 1 December 2026 is a Tuesday, so "Monday 1st December" goes by the date, and SaDina says so in a yellow note above the days ("1 December is a Tuesday, so the days go by the date"). Tap a day to leave it out, as before.

Before this, "from Monday 1st December … until Friday" was read as every Monday and Friday for four weeks.

**Unchanged:** "Monday to Friday 9 to 5", with no dates, still means the next four weeks. "Saturday 8 to 4" is still one day.

## Also in this version
- Deleting a whole chat group (admin) now deletes its photos and videos too, so they don't take up space.
- This is the first version after 0.21.4, so **anyone with SaDina open gets the "A new version of SaDina is ready" bar**, then What's new after tapping Update.

## Tests
132 API tests pass (1 new for copying your own shifts), plus the rule tests (new checks for the run-of-days sentences, and the old scheduling sentences still read the same). Checked in a phone-sized browser: copying a day on your own Schedule, and the sentence above read as Tue 15 to Fri 18 December, 9 to 5.

## Putting it on Railway
On GitHub, open the SaDina repository, then **Add file**, **Upload files**. Drag in everything inside the `sadina-v0.21.5` folder, then **Commit changes**. Railway redeploys by itself. Phones already on 0.21.4 show the update bar within 5 minutes, or as soon as SaDina is opened again.
