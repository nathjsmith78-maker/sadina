# SaDina V0.20.3: changing a shift made simpler (27 November 2026)

**Needs a restart and `npm install`** (steps at the end).

## Shifts: a pencil and a bin, like everywhere else
- **Each shift has a pencil (change it) and a bin (take it off) on its right.** On your own Schedule, workers get this for their own shifts.
- **Managers and the admin get the same on a person's page** (Time, Team, ✎ Shifts, or tap the person). The pencil opens that day to change it, and the bin takes the shift off. The person is told either way.
- The bin asks first ("Take off the shift on Fri 27 Nov, 10:00–16:00?").
- The voice-only screens already had the pencil and bin (swipe left), so they're unchanged.

## The Add a shift / Change this shift box
- **No more example lines** ("For example Saturday 8 to 4, every weekday in December ..."). The box now says "Tap the mic and say it, or type".
- **No sand dollar button.** The mic fills in the times by itself, and typed words fill them in when you press Return or leave the box.
- **No "Remove this shift" button.** Use the bin on the shift.
- The same goes for the Add or change hours box on the Timesheet (no examples, no sand dollar).

## Tests
113 API tests pass, plus the rule tests. In a phone-sized browser: the pencil and bin on your own Schedule and on a person's page, typing "Saturday 8 to 4" and pressing Return, and the bin taking a shift off. Not yet tried on real phones.

## Updating
1. Stop SaDina (Control-C in its Terminal window).
2. Unzip `sadina-v0.20.3.zip`. In Terminal type `cd ` (with a space), drag the `sadina-v0.20.3` folder in, press Return.
3. `npm install`, then `npm run share`.
4. On each phone, close SaDina and open it again.
