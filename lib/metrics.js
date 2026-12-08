// V0.21.6: Metrics, for the admin only: who signs in, how often, how long they use SaDina, from which country and device, which
// parts of the app they use, and sign-ins that failed. Pure functions; the server gathers the rows.
//
// How time is counted: while SaDina is open and on the screen, the phone checks in once a minute (POST /api/ping). Each check-in adds
// up to 2 minutes to that person's session; a gap of more than 10 minutes starts a new session. So "time in SaDina" is time with the
// app open in front of them, not time since they signed in (people stay signed in for weeks).

export const SESSION_GAP_MIN = 10;
const r1 = (n) => Math.round(n * 10) / 10;

// "iPhone · Safari · Home Screen app", from the browser's user agent
export function deviceOf(ua = '', standalone = false) {
  const u = String(ua);
  const dev = /iPad/.test(u) ? 'iPad' : /iPhone|iPod/.test(u) ? 'iPhone' : /Android/.test(u) ? (/Mobile/.test(u) ? 'Android phone' : 'Android tablet')
    : /Macintosh|Mac OS X/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : /Linux/.test(u) ? 'Linux' : 'Other';
  const br = /EdgA?\//.test(u) ? 'Edge' : /CriOS|Chrome\//.test(u) ? 'Chrome' : /FxiOS|Firefox\//.test(u) ? 'Firefox' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Safari\//.test(u) ? 'Safari' : '';
  return [dev, br, standalone ? 'Home Screen app' : ''].filter(Boolean).join(' · ');
}
// The address kept is cut short (the last part dropped), enough to tell places apart, not to point at one house
export function maskIp(ip = '') {
  const s = String(ip).replace(/^::ffff:/, '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(s)) return s.split('.').slice(0, 3).join('.') + '.0';
  if (s.includes(':')) return s.split(':').slice(0, 3).join(':') + '::';
  return '';
}
const regionName = (() => { try { const n = new Intl.DisplayNames(['en'], { type: 'region' }); return (c) => { try { return c ? n.of(c) : 'Unknown'; } catch { return c; } }; } catch { return (c) => c || 'Unknown'; } })();
export const countryName = (code) => (code ? regionName(code) : 'Unknown');
export const flagOf = (code) => (/^[A-Z]{2}$/.test(code || '') ? String.fromCodePoint(...[...code].map(c => 0x1F1E6 + c.charCodeAt(0) - 65)) : '🌐');

// users: [{ id, name, org, role, active }]; sessions: [{ user_id, started_at, last_seen_at, minutes, country, device, screens(JSON) }]
// logins: [{ user_id, name_tried, at, ok, country, device, reason }]; dayOf(iso) gives the local day; days: the days in the period
export function summarise({ users = [], sessions = [], logins = [], days = [], dayOf = (iso) => iso.slice(0, 10), now = new Date().toISOString() }) {
  const byUser = new Map(users.map(u => [u.id, { id: u.id, name: u.name, org: u.org || '', role: u.role, active: !!u.active, signIns: 0, failed: 0, sessions: 0, minutes: 0, days: new Set(), countries: new Set(), devices: new Set(), lastSeen: null, lastSignIn: null }]));
  const dayMap = new Map(days.map(d => [d, { day: d, people: new Set(), minutes: 0, signIns: 0 }])), countries = new Map(), screens = new Map();
  for (const s of sessions) {
    const p = byUser.get(s.user_id); if (!p) continue;
    const m = Number(s.minutes) || 0, d = dayOf(s.started_at);
    p.sessions++; p.minutes += m; p.days.add(d); if (s.country) p.countries.add(s.country); if (s.device) p.devices.add(s.device);
    if (!p.lastSeen || s.last_seen_at > p.lastSeen) p.lastSeen = s.last_seen_at;
    const dd = dayMap.get(d); if (dd) { dd.people.add(p.id); dd.minutes += m; }
    // A visit with no country (estimated from before tracking began) is left out of the country list, not counted as "Unknown".
    if (s.country) { const c = s.country, co = countries.get(c) || { code: c, name: countryName(c), flag: flagOf(c), people: new Set(), sessions: 0, minutes: 0, signIns: 0 };
      co.people.add(p.id); co.sessions++; co.minutes += m; countries.set(c, co); }
    let sc = {}; try { sc = typeof s.screens === 'string' ? JSON.parse(s.screens || '{}') : (s.screens || {}); } catch {}
    for (const [k, v] of Object.entries(sc)) { const o = screens.get(k) || { screen: k, minutes: 0, people: new Set() }; o.minutes += Number(v) || 0; o.people.add(p.id); screens.set(k, o); }
  }
  for (const l of logins) {
    const p = l.user_id ? byUser.get(l.user_id) : null, d = dayOf(l.at);
    if (l.ok) { if (p) { p.signIns++; if (!p.lastSignIn || l.at > p.lastSignIn) p.lastSignIn = l.at; } const dd = dayMap.get(d); if (dd) dd.signIns++;
      if (!l.country) continue; const c = l.country, co = countries.get(c) || { code: c, name: countryName(c), flag: flagOf(c), people: new Set(), sessions: 0, minutes: 0, signIns: 0 }; co.signIns++; if (p) co.people.add(p.id); countries.set(c, co); }
    else if (p) p.failed++;
  }
  const people = [...byUser.values()].map(p => ({ ...p, minutes: Math.round(p.minutes), daysActive: p.days.size, avgSession: p.sessions ? r1(p.minutes / p.sessions) : 0,
    countries: [...p.countries].map(c => ({ code: c, name: countryName(c), flag: flagOf(c) })), devices: [...p.devices], days: undefined, used: p.sessions > 0 || p.signIns > 0 }))
    .sort((a, b) => b.minutes - a.minutes || b.signIns - a.signIns || a.name.localeCompare(b.name));
  const used = people.filter(p => p.used), totalMin = Math.round(people.reduce((n, p) => n + p.minutes, 0)), totalSessions = people.reduce((n, p) => n + p.sessions, 0);
  const failed = logins.filter(l => !l.ok);
  return {
    tiles: { activePeople: used.length, people: people.filter(p => p.active).length, signIns: logins.filter(l => l.ok).length, failed: failed.length, minutes: totalMin, sessions: totalSessions,
      avgSession: totalSessions ? r1(totalMin / totalSessions) : 0, countries: [...countries.keys()].filter(Boolean).length,
      onlineNow: people.filter(p => p.lastSeen && (Date.parse(now) - Date.parse(p.lastSeen)) < 5 * 60000).length },
    people, neverUsed: people.filter(p => !p.used && p.active).map(p => ({ id: p.id, name: p.name, org: p.org, role: p.role })),
    days: [...dayMap.values()].map(d => ({ day: d.day, people: d.people.size, minutes: Math.round(d.minutes), signIns: d.signIns })),
    countries: [...countries.values()].map(c => ({ ...c, people: c.people.size, minutes: Math.round(c.minutes) })).sort((a, b) => b.minutes - a.minutes || b.signIns - a.signIns),
    screens: [...screens.values()].map(s => ({ screen: s.screen, minutes: Math.round(s.minutes), people: s.people.size })).sort((a, b) => b.minutes - a.minutes),
    failedByName: Object.values(failed.reduce((m, l) => { const k = (l.name_tried || '?').toLowerCase(); (m[k] ||= { name: l.name_tried || '?', count: 0, last: '' }).count++; if (l.at > m[k].last) m[k].last = l.at; return m; }, {})).sort((a, b) => b.count - a.count),
  };
}
