// Proactive reminders (autonomy level 3 only). The agent never acts on its own: a nudge is just a spoken notification.
// Rules are fixed code, not model decisions, and each fires at most once per person per day.
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function runNudges(db, now = new Date()) {
  const today = ymd(now), made = [], weekday = now.getDay();
  const once = (u, rule, text) => {
    const kind = `nudge:${rule}:${today}`;
    if (db.get('SELECT 1 x FROM notifications WHERE user_id=? AND kind=?', u.id, kind)) return;
    db.notify(u.id, text, kind); db.audit(u.workspace_id, 'agent-nudge', u.id, { rule }, 'assistant'); made.push({ user: u.id, rule });
  };
  for (const u of db.all("SELECT * FROM users WHERE active=1 AND autonomy>=3")) {
    // 1. No hours logged today, after 4pm on a weekday
    if (weekday >= 1 && weekday <= 5 && now.getHours() >= 16 && u.role !== 'ceo' &&
        !db.listEntries(u.workspace_id, { ownerId: u.id, kind: 'event' }).some(e => e.date === today))
      once(u, 'log-hours', `${u.name.split(' ')[0]}, you have not told me about today yet. Want to do it now?`);
    // 2. Approvers: claims waiting more than 3 days
    if (['bookkeeper', 'manager', 'ceo'].includes(u.role)) {
      const cutoff = new Date(now.getTime() - 3 * 86400000).toISOString();
      const n = db.listEntries(u.workspace_id, {}).filter(e => e.state === 'submitted' && e.createdAt < cutoff && e.ownerId !== u.id).length;
      if (n) once(u, 'stale-approval', `${n} ${n === 1 ? 'record has' : 'records have'} been waiting more than three days for approval.`);
    }
  }
  return made;
}
