// V0.13: read a day and two times out of a short phrase, for adding a shift or hours by voice or by typing.
// "Saturday 8 to 4", "tomorrow 8.30am till 5pm", "21 November 07:00-15:30", "yesterday from 9 to 1".
// pastDays: true for hours worked (a bare weekday means the last one), false for shifts (the next one).
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const WORDNUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, noon: 12, midday: 12 };

// V0.20.1: a date said in words, "the fourth of December", "twenty-first", is written 4th, 21st (it was read as the whole month)
const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15,
  sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30 };
const sfx = (n) => (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
export function normDates(text) {
  const MONW = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
  const one = 'first|second|third|fourth|fifth|sixth|seventh|eighth|ninth';
  let t = String(text ?? '').replace(new RegExp(`\\b(twenty|thirty)[\\s-]+(${one})\\b`, 'gi'), (m, ten, u) => { const n = (ten.toLowerCase() === 'twenty' ? 20 : 30) + ORD[u.toLowerCase()]; return n <= 31 ? `${n}${sfx(n)}` : m; });
  // a single ordinal word only where it is a date: next to a month ("fourth of December", "December fourth") or after "the"
  const W = `(${Object.keys(ORD).join('|')})`;
  t = t.replace(new RegExp(`\\b${W}(?=\\s+(?:of\\s+)?${MONW}\\b)`, 'gi'), (m, w) => `${ORD[w.toLowerCase()]}${sfx(ORD[w.toLowerCase()])}`)
    .replace(new RegExp(`(\\b${MONW}\\s+(?:the\\s+)?)${W}\\b`, 'gi'), (m, a, w) => `${a}${ORD[w.toLowerCase()]}${sfx(ORD[w.toLowerCase()])}`)
    .replace(new RegExp(`(\\bthe\\s+)${W}\\b(?!\\s+(?:time|week|shift|day|one|thing|break))`, 'gi'), (m, a, w) => `${a}${ORD[w.toLowerCase()]}${sfx(ORD[w.toLowerCase()])}`);
  return t;
}
export function readDay(text, today, pastDays = false) {
  const t = ` ${normDates(text).toLowerCase()} `, base = new Date(today + 'T12:00:00');
  if (/\btoday\b|\btonight\b/.test(t)) return today;
  if (/\btomorrow\b/.test(t)) { base.setDate(base.getDate() + 1); return iso(base); }
  if (/\byesterday\b/.test(t)) { base.setDate(base.getDate() - 1); return iso(base); }
  let m = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(t); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]{3})[a-z]*\b/.exec(t) || null;
  let day = null, mon = null;
  if (m && MONTHS.includes(m[2])) { day = +m[1]; mon = MONTHS.indexOf(m[2]); }
  else { m = /\b([a-z]{3})[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/.exec(t); if (m && MONTHS.includes(m[1])) { day = +m[2]; mon = MONTHS.indexOf(m[1]); } }
  if (day == null) { m = /\b(\d{1,2})\/(\d{1,2})\b/.exec(t); if (m) { day = +m[1]; mon = +m[2] - 1; } }   // day/month, as in Fiji
  if (day != null && mon >= 0 && mon < 12 && day >= 1 && day <= 31) {
    const d = new Date(base.getFullYear(), mon, day, 12);
    if (pastDays && d > base) d.setFullYear(d.getFullYear() - 1);
    if (!pastDays && (base - d) > 60 * 86400000) d.setFullYear(d.getFullYear() + 1);
    return iso(d);
  }
  for (let i = 0; i < 7; i++) {
    if (!new RegExp(`\\b${DAYS[i]}\\b|\\b${DAYS[i].slice(0, 3)}\\b`).test(t)) continue;
    const now = base.getDay(); let diff = i - now;
    const last = /\blast\b/.test(t), next = /\bnext\b|\bthis coming\b/.test(t);
    if (last || (pastDays && !next)) { if (diff > 0) diff -= 7; if (diff === 0 && last) diff = -7; }
    else { if (diff < 0) diff += 7; if (diff === 0 && next) diff = 7; }
    base.setDate(base.getDate() + diff); return iso(base);
  }
  return null;
}

// V0.20.1 (review 0.20, "Monday to Friday, ten till four"): spoken times the way people say them, turned into the plain form
// the readers below know. "'til" is "till"; "nine thirty" is 9:30; "half nine" and "half past nine" are 9:30; "quarter past nine"
// 9:15; "quarter to five" 4:45; "10 in the morning" 10 am; "4 in the afternoon", "8 at night" pm; "10 a. m." 10 am; noon 12 pm.
// Only the times change, so the rest of the words (and where they are) stay as they were.
const HW = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve';
const HNUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const MW = { 'oh five': 5, ten: 10, fifteen: 15, twenty: 20, 'twenty five': 25, thirty: 30, 'thirty five': 35, forty: 40, 'forty five': 45, fifty: 50, 'fifty five': 55 };
const hn = (x) => HNUM[String(x).toLowerCase()] ?? +x;
export function normTimes(text) {
  let t = String(text ?? '');
  t = t.replace(/[’‘`']\s?til\b/gi, 'till').replace(/\buntill\b/gi, 'until').replace(/\bo['’]?\s?clock\b/gi, '');
  t = t.replace(new RegExp(`\\b(\\d{1,2}(?:[:.]\\d{2})?|${'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve'})\\s*a\\.?\\s?m\\b\\.?`, 'gi'), '$1am')
    .replace(new RegExp(`\\b(\\d{1,2}(?:[:.]\\d{2})?|${'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve'})\\s*p\\.?\\s?m\\b\\.?`, 'gi'), '$1pm');
  t = t.replace(/\b(?:12\s*)?(?:noon|midday)\b/gi, '12pm');
  const H = `(\\d{1,2}|${HW})`;
  t = t.replace(new RegExp(`\\bhalf\\s+past\\s+${H}\\b`, 'gi'), (m, h) => `${hn(h)}:30`)
    .replace(new RegExp(`\\bquarter\\s+past\\s+${H}\\b`, 'gi'), (m, h) => `${hn(h)}:15`)
    .replace(new RegExp(`\\b(?:a\\s+)?quarter\\s+to\\s+${H}\\b`, 'gi'), (m, h) => `${(hn(h) + 10) % 12 + 1}:45`)
    .replace(new RegExp(`\\bhalf\\s+${H}\\b(?!\\s*(?:hours?|hrs?|min))`, 'gi'), (m, h) => `${hn(h)}:30`);   // "half nine" (not "half an hour")
  // "nine thirty", "ten fifteen", "9 forty-five" (never "ten to four", which is the times either side of "to")
  t = t.replace(new RegExp(`\\b${H}[\\s-]+(oh[\\s-]five|twenty[\\s-]five|thirty[\\s-]five|forty[\\s-]five|fifty[\\s-]five|fifteen|thirty|forty|fifty|twenty)\\b`, 'gi'),
    (m, h, mm) => `${hn(h)}:${String(MW[mm.toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ')]).padStart(2, '0')}`);
  // the part of the day: "10 in the morning", "4 in the afternoon", "8 at night", "6 in the evening", "10 this morning"
  t = t.replace(new RegExp(`\\b(\\d{1,2}(?:[:.]\\d{2})?|${HW})\\s+(?:in\\s+the|this|of\\s+the)\\s+morning\\b`, 'gi'), (m, h) => `${/^\d/.test(h) ? h : hn(h)}am`)
    .replace(new RegExp(`\\b(\\d{1,2}(?:[:.]\\d{2})?|${HW})\\s+(?:(?:in\\s+the|this|of\\s+the)\\s+(?:afternoon|evening)|at\\s+night|tonight)\\b`, 'gi'), (m, h) => `${/^\d/.test(h) ? h : hn(h)}pm`);
  // a spoken hour with am or pm after it ("ten am") becomes a number, so the readers see one kind of time
  t = t.replace(new RegExp(`\\b(${HW})\\s*(am|pm)\\b`, 'gi'), (m, h, ap) => `${hn(h)}${ap.toLowerCase()}`);
  return t;
}

function oneTime(s) {
  const m = /^(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midday)(?:[:.h](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/.exec(s.trim()); if (!m) return null;
  let h = WORDNUM[m[1]] ?? +m[1]; const min = m[2] ? +m[2] : 0, ap = (m[3] || '').replace(/\./g, '');
  if (h > 23 || min > 59) return null;
  if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
  return { h, min, ap: !!ap };
}
export function readTimes(text) {
  const t = normTimes(text).toLowerCase().replace(/o'?clock/g, '').replace(/half past (\d{1,2})/g, '$1:30');
  const T = '(\\d{1,2}(?:[:.h]\\d{2})?\\s*(?:am|pm|a\\.m\\.|p\\.m\\.)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midday)';
  const m = new RegExp(`(?:from\\s+|start(?:ing|ed)?\\s+(?:at\\s+)?)?${T}\\s*(?:to|till|until|til|-|–|and)\\s*(?:finish(?:ed)?\\s+(?:at\\s+)?)?${T}`).exec(t);
  if (!m) return null;
  const a = oneTime(m[1]), b = oneTime(m[2]); if (!a || !b) return null;
  let sh = a.h, eh = b.h;
  if (!a.ap && sh >= 1 && sh <= 5) sh += 12;                       // "1 to 5" is the afternoon
  if (!b.ap && (eh * 60 + b.min) <= (sh * 60 + a.min) && eh < 12) eh += 12;   // "8 to 4" ends at 16:00
  if ((eh * 60 + b.min) <= (sh * 60 + a.min)) return null;
  return { start: `${pad(sh)}:${pad(a.min)}`, end: `${pad(eh)}:${pad(b.min)}` };
}
export function readWhen(text, today, pastDays = false) {
  const times = readTimes(text);
  return { date: readDay(text, today, pastDays), start: times?.start || null, end: times?.end || null };
}

// V0.13.2: many days in one sentence, for adding shifts. "Every weekday in December, 9 to 2", "Monday to Friday next week 8 to 4",
// "Mondays and Wednesdays this month", "every day from 1 to 15 December", "weekends in January". Returns the dates (oldest first) and
// the text with the date words taken out (so "1 to 15 December" is not read as the times), or null when it is about one day.
const DAYIX = (w) => DAYS.findIndex(d => w.startsWith(d.slice(0, 3)));
const lastOf = (y, m) => new Date(y, m + 1, 0, 12).getDate();
// V0.21.4: a run of days said with a start and an end, in any order of words:
// "add a shift from Monday 1st December from 9am to 5pm until Friday", "Monday 1 December to Friday 5 December 9 to 5",
// "starting the 3rd, 8 to 4, through to the 12th", "every weekday until the 12th". The start is a date (or "from"/"starting"
// and a day); the end comes after until / till / through / to / up to / ending. A date said wins over a weekday said with it that
// doesn't match ("Monday 1st December" when the 1st is a Tuesday); the note says so, for the read-back.
const RWD = '(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*';
const MONR = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
function readRange(t, base) {
  const Y = base.getFullYear();
  const DT = `(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONR}|${MONR}\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?`;   // a date with its month
  const ORDD = '(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)';                                                                    // "the 12th" (month from the other end)
  const mk = (day, mon, yearBase) => { let d = new Date(Y, mon, day, 12); if ((base - d) > 60 * 86400000) d = new Date(Y + 1, mon, day, 12); return d; };
  const nextWd = (from, w) => { const d = new Date(from); while (d.getDay() !== w) d.setDate(d.getDate() + 1); return d; };
  let start = null, sm = null, said = null;
  // the start: [weekday] date-with-month, or from/starting + [weekday] the Nth / today / tomorrow / weekday
  let re = new RegExp(`\\b(?:(?:from|starting|beginning)(?:\\s+(?:on|from))?\\s+)?(?:on\\s+)?(?:${RWD}\\s+)?(?:${DT})`);
  let m = re.exec(t);
  if (m) { const day = +(m[2] || m[5]), mon = MONTHS.indexOf((m[3] || m[4]).slice(0, 3)); start = mk(day, mon); said = m[1] || null; sm = m; }
  else if ((m = new RegExp(`\\b(?:from|starting|beginning)(?:\\s+(?:on|from))?\\s+(?:${RWD}\\s+)?${ORDD}`).exec(t))) { start = { ord: +m[2] }; said = m[1] || null; sm = m; }
  else if ((m = /\b(?:from|starting|beginning)(?:\s+(?:on|from))?\s+(today|tomorrow)\b/.exec(t))) { start = new Date(base); if (m[1] === 'tomorrow') start.setDate(start.getDate() + 1); sm = m; }
  else if ((m = new RegExp(`\\b(?:from|starting|beginning)(?:\\s+(?:on|from))?\\s+(?:this\\s+|next\\s+)?${RWD}\\b(?!\\s*(?:to|till|until|-|–|through|thru)\\s*${RWD})`).exec(t))) { start = nextWd(base, DAYIX(m[1])); if (/\bnext\s/.test(m[0]) && start - base < 7 * 86400000 && start.getDay() !== base.getDay()) start.setDate(start.getDate() + 7); sm = m; }
  // the end, after the start (or anywhere, when there is no start: "every weekday until the 12th" starts today)
  const after = sm ? sm.index + sm[0].length : 0, tail = t.slice(after);
  const endKw = sm ? '(?:until|till|til|up\\s+(?:un)?til+|through(?:\\s+to)?|thru|to|ending(?:\\s+on)?|finishing(?:\\s+on)?|and\\s+finish(?:ing)?\\s+on)' : '(?:until|till|til|up\\s+(?:un)?til+|through(?:\\s+to)?|thru|ending(?:\\s+on)?)';
  const em = new RegExp(`\\b${endKw}\\s+(?:on\\s+)?(?:(?:this|next)\\s+)?(?:${RWD}(?:\\s+(?:${DT}|${ORDD}))?|${DT}|${ORDD})(?=\\s|$)`).exec(tail);
  if (!em) return null;
  if (!sm && new RegExp(`${RWD}\\s*$`).test(tail.slice(0, em.index).trim())) return null;   // "Wednesday till Saturday": a set of weekdays, read below as before
  // em groups: 1 wd, 2 day (DT a), 3 mon (DT a), 4 mon (DT b), 5 day (DT b), 6 ord, 7 day (DT a), 8 mon, 9 mon, 10 day, 11 ord
  const g = em.slice(1);
  const eDay = +(g[1] || g[4] || g[6] || g[9] || g[5] || g[10] || 0) || null, eMonW = g[2] || g[3] || g[7] || g[8] || null, eWd = g[0] ? DAYIX(g[0]) : null;
  if (!start) start = new Date(base);
  if (start.ord) {   // "from the 3rd ... until the 12th of December": the month comes from the end, or this month
    const mon = eMonW ? MONTHS.indexOf(eMonW.slice(0, 3)) : base.getMonth(); start = mk(start.ord, mon); if (!eMonW && start < base && (base - start) > 86400000) start = mk(start.getDate(), (mon + 1) % 12);
  }
  let end;
  if (eDay) {
    const mon = eMonW ? MONTHS.indexOf(eMonW.slice(0, 3)) : start.getMonth();
    end = new Date(start.getFullYear(), mon, eDay, 12); if (end < start) { end = eMonW ? new Date(start.getFullYear() + 1, mon, eDay, 12) : new Date(start.getFullYear(), mon + 1, eDay, 12); }
  } else if (eWd != null) end = nextWd(start, eWd);
  else return null;
  if (end < start || (end - start) > 92 * 86400000) return null;
  let note = null;
  if (said != null && start.getDay() !== DAYIX(said)) note = `${start.getDate()} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][start.getMonth()]} is a ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][start.getDay()]}, so the days go by the date.`;
  // take the start and end words out, so the times are read from what is left
  let rest = t.slice(0, after) + tail.slice(0, em.index) + ' ' + tail.slice(em.index + em[0].length);
  if (sm) rest = rest.slice(0, sm.index) + ' ' + rest.slice(sm.index + sm[0].length);
  return { from: start, to: end, note, rest };
}
export function readDays(text, today) {
  let t = ` ${normDates(text).toLowerCase().replace(/[,;]/g, ' ')} `.replace(/\s+/g, ' ');
  const base = new Date(today + 'T12:00:00'), Y = base.getFullYear(), M = base.getMonth();
  const cut = (re) => { const m = re.exec(t); if (m) t = t.replace(m[0], ' '); return m; };
  const rng = readRange(t, base); if (rng) t = ` ${rng.rest} `.replace(/\s+/g, ' ');   // V0.21.4
  // which days of the week
  let set = null, m;
  // V0.19 (review 21): "every day except Wednesday", "weekdays but not Friday", "Monday to Saturday apart from Thursday"
  let skip = [];
  if ((m = cut(/\b(?:except(?:\s+for)?|but not|apart from|other than|excluding|not on|without)\s+((?:(?:on\s+)?(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*(?:and|or|,)?\s*)+)/))) skip = [...m[1].matchAll(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*/g)].map(x => DAYIX(x[1]));
  // most specific first: "Monday to Friday" wins over "every day" in the same sentence
  if ((m = cut(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*(?:to|till|until|-|–|through|thru)\s*(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/))) {
    const a = DAYIX(m[1]), b = DAYIX(m[2]); set = []; for (let i = a; ; i = (i + 1) % 7) { set.push(i); if (i === b || set.length > 7) break; }
  } else if (cut(/\b(week ?days?|work ?days?)\b/)) set = [1, 2, 3, 4, 5];
  else if (cut(/\b(week ?ends?|saturdays? and sundays?)\b/)) set = [0, 6];
  else {
    const names = [...t.matchAll(/\b(mon|tue|wed|thu|fri|sat|sun)(?:day|nesday|sday|urday|rsday)?(s)?\b/g)];
    if (names.length >= 2 || names.some(n => n[2]) || (names.length && /\b(every|each)\b/.test(t))) { set = [...new Set(names.map(n => DAYIX(n[1])))]; for (const n of names) t = t.replace(n[0], ' '); }
  }
  if (cut(/\b(every ?day|each day|daily|all days|all week|7 days a week|seven days a week)\b/) && !set) set = [0, 1, 2, 3, 4, 5, 6];
  if (skip.length) set = (set || [0, 1, 2, 3, 4, 5, 6]).filter(d => !skip.includes(d));
  t = t.replace(/\b(every|each)\b/g, ' ');
  // which dates
  let from = null, to = null;
  if (rng) { from = rng.from; to = rng.to; }
  const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
  const monthYear = (mi) => (mi < M ? Y + 1 : Y);
  if (rng) {}
  else if ((m = cut(new RegExp(`\\b(?:from\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:${MON}\\s*)?(?:to|till|until|-|–)\\s*(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?${MON}\\b`)))) {
    const mb = MONTHS.indexOf(m[4].slice(0, 3)), ma = m[2] ? MONTHS.indexOf(m[2].slice(0, 3)) : mb, y = monthYear(ma);
    from = new Date(y, ma, +m[1], 12); to = new Date(ma > mb ? y + 1 : y, mb, +m[3], 12);
  } else if (!new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}\\b|\\b${MON}\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?!\\s*(?:to|till|until|til|-|–|am|pm|a\\.m|p\\.m|[:.h]\\d))`).test(t)   // "21 November" is one day
    && (m = cut(new RegExp(`\\b(?:in|during|for|all of|throughout|the whole of|all)?\\s*${MON}\\b`)))) {
    const mi = MONTHS.indexOf(m[1].slice(0, 3)), y = monthYear(mi); from = new Date(y, mi, 1, 12); to = new Date(y, mi, lastOf(y, mi), 12);
  } else if (cut(/\b(this|the rest of (?:the|this)) month\b/)) { from = new Date(base); to = new Date(Y, M, lastOf(Y, M), 12); }
  else if (cut(/\bnext month\b/)) { from = new Date(Y, M + 1, 1, 12); to = new Date(from.getFullYear(), from.getMonth(), lastOf(from.getFullYear(), from.getMonth()), 12); }
  else if ((m = cut(/\b(this|next)\s+(\d+|two|three|four|five|six)?\s*weeks?\b/))) {
    const n = { two: 2, three: 3, four: 4, five: 5, six: 6 }[m[2]] || +m[2] || 1, mon = new Date(base); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
    if (m[1] === 'next' && !m[2]) mon.setDate(mon.getDate() + 7);
    // V0.19 (review 21): "this week, Monday to Friday" is the whole of this week, Monday too, even when said on a Thursday
    from = m[1] === 'this' && !m[2] ? new Date(mon) : m[1] === 'this' || m[2] ? new Date(base) : mon; to = new Date(mon); to.setDate(to.getDate() + 7 * n - 1);
  } else if (set) { from = new Date(base); to = new Date(base); to.setDate(to.getDate() + 27); }   // "Mondays 8 to 4": the next four weeks
  if (!from) return null;
  if (!set) set = [0, 1, 2, 3, 4, 5, 6];
  const days = [];
  for (const d = new Date(from); d <= to && days.length < 62; d.setDate(d.getDate() + 1)) if (set.includes(d.getDay())) days.push(iso(d));
  return days.length > 1 ? { days, rest: t.trim(), ...(rng?.note ? { note: rng.note } : {}) } : null;
}

// V0.14: one sentence, several things at several times, becomes separate schedule items.
// "Tomorrow at 2 o'clock I'm going to feed the chickens, 3 o'clock collect the eggs, then at 4.30 lock up" ->
// 14:00 Feed the chickens, 15:00 Collect the eggs, 16:30 Lock up. Also "feed the chickens at 2, collect eggs at 3".
// A number only counts as a time when it looks like one (at 2, 2pm, 2 o'clock, 2:30, half past 2), so "feed 20 chickens" is safe.
// Returns [] unless there are at least two items. Each ends when the next starts (at most 3 hours), the last after an hour.
const TNUM = '(\\d{1,2}(?:[:.]\\d{2})?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon|midday)';
const TAMP = '(?:\\s*(am|pm|a\\.m\\.?|p\\.m\\.?))?';
const LEAD = /^(?:and then|and|then|after that|after|next|later|also|so|ok(?:ay)?|i'?m going to|i am going to|i'?m gonna|i'?ll|i will|i need to|i have to|i must|i want to|i should|we'?re going to|we will|we'?ll|going to|gonna|need to|have to|i'?m|i|to|at|by|on|in the (?:morning|afternoon|evening)|today|tomorrow|tonight|on (?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:mon|tues|wednes|thurs|fri|satur|sun)day|o'?clock)\b\s*/i;
const TRAIL = /\s+(?:and then|and|then|at|by|from|around|about|o'?clock)\s*$/i;
function tidy(seg) {
  let t = String(seg || '').trim(), prev;
  do { prev = t; t = t.replace(/^[\s,.;:!?-]+/, '').replace(LEAD, '').replace(TRAIL, '').replace(/[\s,.;:!?-]+$/, '').trim(); } while (t !== prev);
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}
const toMin = (x) => x.h * 60 + x.min, fromMin = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export function readPlan(text, today) {
  // the same length in both, so a place found in one is the same place in the other
  const raw = String(text || '').replace(/[“”"]/g, '').replace(/half past (\w+)/gi, '$1:30').replace(/quarter past (\w+)/gi, '$1:15');
  const t = raw.toLowerCase();
  const re = new RegExp(`(\\b(?:at|by|from|around|about)\\s+)?\\b${TNUM}${TAMP}(\\s*o'?\\s?clock)?(?:\\s*(?:to|till|until|-|–)\\s*${TNUM}${TAMP}(\\s*o'?\\s?clock)?)?(?![\\w:])`, 'gi');
  const marks = [];
  for (const m of t.matchAll(re)) {
    const [all, pre, n1, ap1, oc1, n2, ap2, oc2] = m;
    const looks = !!(pre || ap1 || oc1 || /[:.]/.test(n1) || /noon|midday/.test(n1) || (n2 && (ap2 || oc2 || /[:.]/.test(n2) || pre)));
    if (!looks) continue;
    const a = oneTime(`${n1.replace('.', ':')}${ap1 ? ' ' + ap1.replace(/\./g, '') : ''}`), b = n2 ? oneTime(`${n2.replace('.', ':')}${ap2 ? ' ' + ap2.replace(/\./g, '') : ''}`) : null;
    if (!a) continue;
    marks.push({ i: m.index, j: m.index + all.length, a, b });
  }
  if (marks.length < 2) return [];
  // the words for each time: after it ("at 2 feed the chickens") or, if nothing follows the last time, before it ("feed the chickens at 2")
  const after = tidy(raw.slice(marks[marks.length - 1].j)), before = tidy(raw.slice(0, marks[0].i));
  const forward = !!after || !before;
  const items = marks.map((mk, k) => ({ ...mk, title: tidy(forward ? raw.slice(mk.j, k + 1 < marks.length ? marks[k + 1].i : raw.length) : raw.slice(k ? marks[k - 1].j : 0, mk.i)) }));
  // hours without am or pm: 1 to 6 is the afternoon, and each time comes after the one before
  let last = -1;
  for (const it of items) {
    let s = toMin(it.a);
    if (!it.a.ap && it.a.h >= 1 && it.a.h <= 6) s += 12 * 60;
    if (!it.a.ap && s <= last && s + 12 * 60 < 24 * 60) s += 12 * 60;
    it.s = s; last = s;
    if (it.b) { let e = toMin(it.b); if (!it.b.ap && e <= s && e + 12 * 60 < 24 * 60) e += 12 * 60; it.e = e > s ? e : null; }
  }
  const date = readDay(raw, today, false) || today;
  const out = items.map((it, k) => {
    const nextS = items[k + 1]?.s, end = it.e ?? (nextS > it.s && nextS - it.s <= 180 ? nextS : Math.min(it.s + 60, 23 * 60 + 45));
    return { date, start: fromMin(it.s), end: fromMin(end), title: it.title };
  }).filter(x => x.title);
  return out.length >= 2 ? out : [];
}

// V0.17: a whole working week said in one go, possibly in parts: "Monday to Friday 8 to 4 and Saturday 9 to 12".
// Each part is a set of days with its own times. A part with days but no times ("Monday, Wednesday") takes the times said after it.
// Returns [{ days: ['2026-11-24', ...], start: '08:00', end: '16:00', weekdays: [1,2,3,4,5] }, ...] or [] when nothing is clear.
const DAYW = '(?:on\\s+)?(?:every\\s+|each\\s+)?(?:mon|tues?|wed|thur?s?|fri|sat|sun|week ?days?|week ?ends?|work ?days?)';
// V0.17.3: a break said with the schedule. "with a break at 12", "lunch from 12 to 12.30", "an hour's lunch at 1", "30 minute break at 12".
// Returns { start: '12:00', min: 30, said: true|false (false: the length was not said, so half an hour is assumed and read back) } and the
// text with the break taken out (so "12 to 1" is not read as the working hours). A break at 1 to 5 o'clock without am or pm is the afternoon.
const BREAKW = '(?:break|lunch(?:\\s*break)?|smoko|tea\\s*break|rest)';
const LEN = '(?:(half\\s+an?\\s+hour|an?\\s+hour(?:\\s+and\\s+a\\s+half)?|one\\s+hour|\\d{1,3}\\s*(?:min(?:ute)?s?|hours?|hrs?))(?:\\s*(?:\'s|s))?\\s*(?:long\\s*)?)';
const lenMin = (s) => { if (!s) return null; s = s.toLowerCase(); if (/half\s+an?\s+hour/.test(s)) return 30; if (/hour\s+and\s+a\s+half/.test(s)) return 90; if (/^(an?|one)\s+hour/.test(s)) return 60;
  const m = /(\d{1,3})\s*(min|hour|hr)/.exec(s); return m ? (m[2] === 'min' ? +m[1] : +m[1] * 60) : null; };
export function readBreak(text) {
  text = normTimes(text || '');
  let t = String(text || '').replace(/o'?\s?clock/gi, '').replace(/half past (\d{1,2})/gi, '$1:30');
  const T = '(\\d{1,2}(?:[:.]\\d{2})?\\s*(?:am|pm|a\\.m\\.?|p\\.m\\.?)?|noon|midday|twelve|one|two|three)';
  const re = new RegExp(`(?:,?\\s*(?:with|and|plus|having|taking|i\\s+have|i\\s+take|i\\s+get))?\\s*(?:a|an|my|the|one)?\\s*${LEN}?\\s*${BREAKW}\\s*${LEN}?\\s*(?:(?:at|from|is at|starts at|around|about)\\s*)?${T}(?:\\s*(?:to|till|until|-|–)\\s*${T})?\\s*(?:for\\s+${LEN})?`, 'i');
  const m = re.exec(t); if (!m) return { brk: null, rest: text };
  const [all, len1, len2, a, b, len3] = m;
  const one = (x) => { if (!x) return null; x = x.toLowerCase().replace(/\./g, (c, i, str) => (/\d\.\d/.test(str.slice(i - 1, i + 2)) ? ':' : '')).trim();
    const w = { noon: 12, midday: 12, twelve: 12, one: 1, two: 2, three: 3 }[x]; let h, mi = 0, ap = '';
    if (w) h = w; else { const k = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(x.replace(/\s+/g, ' ')); if (!k) return null; h = +k[1]; mi = +(k[2] || 0); ap = k[3] || ''; }
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; if (!ap && h >= 1 && h <= 6) h += 12; if (h > 23 || mi > 59) return null; return h * 60 + mi; };
  const s0 = one(a); if (s0 == null) return { brk: null, rest: text };
  let min = lenMin(len1 || len2 || len3), said = min != null;
  const e0 = one(b); if (e0 != null && e0 > s0) { min = e0 - s0; said = true; }
  if (!min || min > 180) { min = 30; said = false; }
  return { brk: { start: `${pad(Math.floor(s0 / 60))}:${pad(s0 % 60)}`, min, said }, rest: t.replace(all, ' ').replace(/\s+/g, ' ').trim() };
}
export function readSchedule(text, today) {
  const { brk: oneBreak, rest } = readBreak(normTimes(normDates(text)));
  // V0.20.1: "Monday, 4 December, 9 to 10" is that one day, not every Monday (only a date with st/nd/rd/th was seen before)
  const oneDate = (s) => /\b(today|tomorrow|tonight|yesterday|next|this)\b|\d{1,2}(st|nd|rd|th)\b|\b\d{1,2}\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b|\b\d{1,2}\/\d{1,2}\b|\d{4}-\d{2}-\d{2}/i.test(s);
  const t = String(rest || '').replace(/[“”"]/g, '');
  const parts = t.split(new RegExp(`(?:[,;.]|\\band\\b|\\bthen\\b|\\balso\\b|\\bplus\\b)\\s*(?=${DAYW}[a-z]*\\b)`, 'i')).map(s => s.trim()).filter(Boolean);
  const out = []; let carry = '';
  for (const p of parts) {
    const whole = carry ? `${carry}, ${p}` : p;
    const times = readTimes(p);
    if (!times) { carry = whole; continue; }
    carry = '';
    // in a schedule, "Saturday 9 to 12" means every Saturday, like "Saturdays"
    let r = readDays(whole, today) || (/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/i.test(whole) && !oneDate(whole) ? readDays('every ' + whole, today) : null);
    if (!r) { const one = readDay(whole, today); if (one) r = { days: [one] }; }
    if (r && times.start && times.end && times.end > times.start) out.push({ days: r.days, start: times.start, end: times.end });
  }
  if (!out.length) {   // one part only, or the split went wrong: read the sentence as a whole
    const r = readDays(t, today) || (/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/i.test(t) && !oneDate(t) ? readDays('every ' + t, today) : null), times = r ? readTimes(r.rest) || readTimes(t) : null;
    if (r && times?.start && times?.end && times.end > times.start) out.push({ days: r.days, start: times.start, end: times.end });
  }
  // a day said twice keeps the first part's times. V0.17.3: the break goes with every part whose hours it falls in.
  const seen = new Set(), inHours = (g) => oneBreak && oneBreak.start > g.start && oneBreak.start < g.end;
  return out.map(g => ({ ...g, days: g.days.filter(d => !seen.has(d) && seen.add(d)), ...(inHours(g) ? { breakStart: oneBreak.start, breakMin: oneBreak.min, breakSaid: oneBreak.said } : {}) })).filter(g => g.days.length)
    .map(g => ({ ...g, weekdays: [...new Set(g.days.map(d => new Date(d + 'T12:00:00').getDay()))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) }));
}
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const spokenT = (x) => { let [h, m] = x.split(':').map(Number); const ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return m ? `${h} ${pad(m)} ${ap}` : `${h} ${ap}`; };
export function sayWeekdays(w) {
  const k = w.map(d => (d + 6) % 7).sort((a, b) => a - b);   // Monday first
  const run = k.length > 2 && k.every((x, i) => !i || x === k[i - 1] + 1);
  const names = k.map(x => WD[(x + 1) % 7]);
  if (run) return `${names[0]} to ${names[names.length - 1]}`;
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
const LENW = { 15: 'a 15 minute', 30: 'a half-hour', 45: 'a 45 minute', 60: 'a one-hour', 90: 'an hour and a half' };
export const sayBreak = (g) => (g.breakStart ? `, with ${LENW[g.breakMin] || `a ${g.breakMin} minute`} break at ${spokenT(g.breakStart)}` : '');
export function sayScheduleBack(groups) {
  // V0.19 (review 21): every day of the first week read back on its own ("Monday 30 November, 9 am to 6 pm. Tuesday 1 December, ..."),
  // so a wrong day is easy to hear; when it goes on for more weeks, then "the same each week until ...".
  const all = groups.flatMap(g => g.days).sort(), long = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const byDay = new Map(); for (const g of groups) for (const d of g.days) if (!byDay.has(d)) byDay.set(d, g);
  const firstWeekEnd = (() => { const x = new Date(all[0] + 'T12:00:00'); x.setDate(x.getDate() + 6); return iso(x); })();
  const shown = all.filter(d => d <= firstWeekEnd), more = all.length > shown.length;
  const lines = shown.map(d => { const g = byDay.get(d); return `${long(d)}, ${spokenT(g.start)} to ${spokenT(g.end)}${sayBreak(g)}`; });
  return `${lines.join('. ')}.${more ? ` Then the same each week, until ${long(all[all.length - 1])}.` : ''} That is ${all.length} shift${all.length === 1 ? '' : 's'}.`;
}
