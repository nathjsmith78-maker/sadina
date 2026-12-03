// V0.21.3: the type of work in "Tell me about your shift" (Jodi, Matanataki). Each organisation has its own list; managers, C-suite and
// the admin add to it. The person picks one, or SaDina reads it from what they said. It shows on the timesheet and the Daily Report.
export const DEFAULT_WORK_TYPES = ['Admin', 'Site visit', 'Meetings', 'Travel', 'Other'];
// Words that point to a type, for the default names (a type the manager added is found by its own name).
const HINTS = [
  ['Meetings', /\b(meeting|meetings|met with|catch[- ]?up|zoom|teams call|conference)\b/i],
  ['Travel', /\b(travel|travelled|traveled|drove|driving|drive to|flight|flew|boat|ferry|bus to|taxi|on the road)\b/i],
  ['Site visit', /\b(site visit|on site|onsite|at the site|visited the site|site inspection|inspected|inspection|out at|visit to)\b/i],
  ['Admin', /\b(admin|paperwork|emails?|filing|invoices?|data entry|spreadsheets?|reports?|accounts|bookkeeping|office work|typing|scanning|photocop)/i],
];
export function cleanWorkTypes(list) {
  const out = [];
  for (const raw of Array.isArray(list) ? list : String(list || '').split('\n')) {
    const t = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    if (t && !out.some(x => x.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  if (!out.length) throw new Error('Keep at least one type of work.');
  if (out.length > 20) throw new Error('Up to 20 types of work.');
  return out;
}
export const workTypesOf = (settings, org) => (settings.workTypesByOrg || {})[org || ''] || DEFAULT_WORK_TYPES;
// The type the person picked (matched to the list, any case), or one read from what they said, or ''.
export function pickWorkType(chosen, text, list) {
  const has = (n) => list.find(x => x.toLowerCase() === String(n || '').trim().toLowerCase());
  if (chosen) return has(chosen) || '';
  const t = String(text || '');
  for (const name of list) if (name.length > 3 && !/^other$/i.test(name) && new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(t)) return name;
  for (const [name, re] of HINTS) if (has(name) && re.test(t)) return has(name);
  return '';
}
