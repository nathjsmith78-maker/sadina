// V0.21.4: what's new in each version, shown once after an update ("What's new") and in Account. Newest first.
// Add an entry here with every version: the date it went out and a few short lines in plain words.
export const RELEASES = [
  { version: '0.22.4', date: '2026-12-29', notes: [
    'Log-in page: tap ✕ to take a name off this phone. The account is not touched.',
    'Small improvements to schedules and timesheets.',
  ] },
  { version: '0.22.3', date: '2026-12-29', notes: [
    'Small improvements to Chat and languages.',
  ] },
  { version: '0.22.2', date: '2026-12-29', notes: [
    'Small improvements to Chat.',
  ] },
  { version: '0.22.1', date: '2026-12-29', notes: [
    'Small fixes, and each organisation\'s lists are kept apart.',
  ] },
  { version: '0.22.0', date: '2026-12-18', notes: [
    'Timesheet: every day of the week shows. Forgot to clock in? Tap ＋ Put in my hours, or ＋ Add on the day.',
    'Hours you put in show as times, with ⏳ until your manager ticks them and ✓ after.',
    'Copy your hours like shifts: ⧉ on a day copies it to other days, and "Copy this week\'s hours to" copies the whole week.',
    'Managers: tick hours one day at a time, or ✓ Tick all for a person.',
    'Faster: chat messages arrive straight away, and the app opens quicker.',
  ] },
  { version: '0.21.8', date: '2026-12-12', notes: [
    'Before you use SaDina in the pilot, it asks for your consent (FPIC): the admin can see what is in your account, and you can say yes or no. Voice only: SaDina reads it out and you tap the tick or the cross.',
    'If someone says no, the admin gets a Chat message with their name and how to reach them.',
    'Each organisation now has its own chats and groups. You can message people in your own organisation and the admin.',
    'Managers and C-suite can switch people off, turn the assistant on or off, and see the audit log and speech recordings for their own organisation.',
  ] },
  { version: '0.21.7', date: '2026-12-11', notes: [
    'Save a photo or video from a chat: open it and tap ⬇ Save, or tap the message and Save. On a phone, choose Save Image or Save Video to put it in your Photos.',
    'Text size: Small, Medium or Large, in Settings or in a chat\'s ⋯ menu. It follows you to every phone you sign in on.',
    'Writing to someone who uses voice only? SaDina reads your message to them in their own voice, and now also tells them when you send a photo or video.',
    'Backups can now be encrypted, so nobody can open them without your key.',
  ] },
  { version: '0.21.6', date: '2026-12-08', notes: [
    'For the admin: a Metrics page in Settings. See who uses SaDina, how often and for how long, which country and device they use, and any failed sign-ins.',
    'Metrics go back before this update too: time and visits are estimated from what people did in SaDina.',
  ] },
  { version: '0.21.5', date: '2026-12-06', notes: [
    'Copy your own shifts: "Copy this week to" under your week, Copy on each day, and Copy in the pencil box.',
    'Say a run of days the way you would say it: "from Monday 1st December, 9 to 5, until Friday".',
    'Deleting a whole chat group now deletes its photos and videos too.',
  ] },
  { version: '0.21.4', date: '2026-12-06', notes: [
    'Send photos and videos in Chat, and add them to Notes.',
    'A bigger message box in Chat. The bottom bar hides while a chat is open, so nothing covers it.',
    'Swipe a chat left on the Chats list to archive it, like WhatsApp.',
    'SaDina now tells you when a new version is ready, with an Update button, and shows what\'s new.',
  ] },
  { version: '0.21.3', date: '2026-12-04', notes: ['Types of work on "Tell me about your shift".', 'Phone alerts for new chat messages (Settings).', 'At work now on the Daily Report.'] },
  { version: '0.21.2', date: '2026-12-04', notes: ['Managers and C-suite can delete receipts in their organisation.', 'Clear all my receipts.', 'Report a problem, in Settings.'] },
  { version: '0.21.1', date: '2026-12-03', notes: ['Receipts show on the Daily Report straight away.', 'Receipt dates are read day first.', 'Month to date on the Daily Report and Home.'] },
  { version: '0.21.0', date: '2026-12-03', notes: ['Two types of Daily Report: Hospitality and General.', 'Staff comments on the Daily Report.', 'The Monthly Report.'] },
];
export const releaseOf = (v) => RELEASES.find(r => r.version === v) || null;
