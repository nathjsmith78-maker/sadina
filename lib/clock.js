// V1.0: clock in and out. Each tap is one event: in, break_start, break_end, out.
// The day's status and hours come from the events; the schedule comes from that person's "Shift" events.
export const CLOCK_KINDS = ['in', 'break_start', 'break_end', 'out'];
const NEXT = { none: ['in'], in: ['break_start', 'out'], break: ['break_end'], out: ['in'] };   // "in" after "out" allows a split shift
export const LABEL = { in: 'Clocked in', break_start: 'Started break', break_end: 'Back from break', out: 'Finished' };

const mins = (hhmm) => (hhmm ? +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5) : null);
const dur = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m` : `${Math.round(m)} min`);
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;

export function stateOf(events) {
  const last = events[events.length - 1];
  if (!last) return 'none';
  return { in: 'in', break_end: 'in', break_start: 'break', out: 'out' }[last.kind];
}
export const allowedNext = (events) => NEXT[stateOf(events)];

// events: one person's events for one day, oldest first, each { kind, local: 'HH:MM' }.
// shifts: that person's Shift events for the day [{ start, end }]. nowLocal: 'HH:MM' if the day is today, else null.
export function summarise(events, shifts, nowLocal, S = {}) {
  const state = stateOf(events), now = nowLocal ? mins(nowLocal) : null;
  let worked = 0, breaks = 0, since = null, breakSince = null;
  for (const e of events) {
    const t = mins(e.local);
    if (e.kind === 'in') since = t;
    if (e.kind === 'break_start') { if (since != null) worked += t - since; since = null; breakSince = t; }
    if (e.kind === 'break_end') { if (breakSince != null) breaks += t - breakSince; breakSince = null; since = t; }
    if (e.kind === 'out') { if (since != null) worked += t - since; since = null; }
  }
  if (now != null && since != null) worked += Math.max(0, now - since);
  if (now != null && breakSince != null) breaks += Math.max(0, now - breakSince);
  const firstIn = events.find(e => e.kind === 'in')?.local || null, lastOut = [...events].reverse().find(e => e.kind === 'out')?.local || null;
  const shift = shifts.length ? { start: shifts.map(s => s.start).filter(Boolean).sort()[0] || null, end: shifts.map(s => s.end).filter(Boolean).sort().pop() || null } : null;
  const flags = [], grace = S.clockGraceMinutes ?? 10;
  if (shift?.start && firstIn && mins(firstIn) > mins(shift.start) + grace) flags.push({ id: 'late', msg: `Arrived ${dur(mins(firstIn) - mins(shift.start))} after the shift started (${shift.start}).` });
  if (shift?.start && !firstIn && now != null && now > mins(shift.start) + 30) flags.push({ id: 'not-in', msg: `Not clocked in; shift started at ${shift.start}.` });
  if (shift?.end && lastOut && state === 'out' && mins(lastOut) < mins(shift.end) - grace) flags.push({ id: 'left-early', msg: `Finished ${dur(mins(shift.end) - mins(lastOut))} before the shift ended (${shift.end}).` });
  if (shift?.end && state !== 'out' && state !== 'none' && now != null && now > mins(shift.end) + 60) flags.push({ id: 'not-out', msg: `Still clocked in, an hour after the shift ended (${shift.end}).` });
  if (!nowLocal && state !== 'out' && state !== 'none') flags.push({ id: 'no-finish', msg: 'Never clocked out that day.' });
  if (breaks > (S.maxBreakMinutes ?? 60)) flags.push({ id: 'long-break', msg: `Breaks added up to ${dur(breaks)}.` });
  const scheduled = shift?.start && shift?.end ? mins(shift.end) - mins(shift.start) : null;
  if (scheduled != null && worked > scheduled + 30) flags.push({ id: 'over', msg: `Worked ${hhmm(worked)} against ${hhmm(scheduled)} scheduled. Check overtime.` });
  if (!shift && events.length) flags.push({ id: 'no-shift', level: 'info', msg: 'No shift was scheduled.' });
  return { state, firstIn, lastOut, workedMinutes: Math.round(worked), breakMinutes: Math.round(breaks), shift, scheduledMinutes: scheduled, flags, events };
}
export const fmtHours = (m) => (m == null ? '' : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`);
