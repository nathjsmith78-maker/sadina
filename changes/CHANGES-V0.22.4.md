# SaDina 0.22.4: work planned on shifts, Petty Cash, and names off the log-in page (29 December 2026)

Built from 0.22.3, and includes everything in it. For Matanataki only, except the log-in page, which everyone shares.

## What changes

- **Petty Cash.** Matanataki's Receipts page is now called Petty Cash: on Home, on a person's page, in Shares, and on the downloaded file. The Reimbursements and Petty cash tabs are still inside it.
- **What will you be working on?** A shift has room for the work planned. It can be left blank. Managers write it for the team; people can write it for themselves. It shows on the schedule and in the Schedule download, and is copied with the shift. Writing in the work only does not undo a manager's confirmation; changing the times does, as before.
- **Timesheets.** After finishing for the day, or putting hours in later, SaDina shows what was planned: "Yes, I worked on that" (saved as "As planned: ...") or "Something different" (typed or spoken). If nothing was planned it asks "Tell me about your shift", as before. A day with hours and no note has a "What did you work on?" button.
- **Voice only.** The plan is read out with the schedule, and asked about after clocking out: yes saves it, no asks for the shift in their own words. New times said by voice keep the work planned for that day. The work planned cannot be set by voice yet; a manager writes it.
- **Log-in page, for everyone.** Each remembered name has a ✕ that takes it off that phone. The account is not touched. Signing in again on that phone puts the name back. For someone on voice only it asks first, because they will need a new phone link.

## Data

No new tables. The work planned is kept on the shift itself, and the answer with the timesheet notes. Going back to 0.22.3 is safe; the planned work just does not show.

## Tests

149 API tests pass, one of them new, and the screens were clicked through in a browser. Not tested on real phones.
