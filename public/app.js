// SaDina Assistant front end (V2). Vanilla JS, no build step.
import { startVoiceHome } from '/voice.js';
import { sayIt, VOICES, voiceKey, setVoiceKey } from '/voices.js';
// V0.21.7: text size, small, medium or large. Every size in style.css is multiplied by --fs. Kept with the person (any phone they use)
// and on this phone, so the first screen is already the right size.
const TEXT_SIZES = [['s', 'Small', 0.88], ['m', 'Medium', 1], ['l', 'Large', 1.4]];
function applyTextSize(k) { const t = TEXT_SIZES.find(x => x[0] === k) || TEXT_SIZES[1]; document.documentElement.style.setProperty('--fs', t[2]); document.documentElement.dataset.fs = t[0]; try { localStorage.setItem('sadina_fs', t[0]); } catch {} return t[0]; }
try { applyTextSize(localStorage.getItem('sadina_fs') || 'm'); } catch {}
async function setTextSize(k) { applyTextSize(k); if (me) { me.textSize = k; try { await api('/me/prefs', { method: 'POST', json: { textSize: k } }); } catch (e) { toast(e.message); } } }
const textSizeChips = () => `<div class="fsgrid">${TEXT_SIZES.map(([k, l]) => `<button class="chip fs-${k} ${(me?.textSize || 'm') === k ? 'on' : ''}" data-fs="${k}" aria-label="${l} text"><span class="fsa">A</span>${l}</button>`).join('')}</div>`;
function wireTextSize(root = document, after) { root.querySelectorAll('[data-fs]').forEach(b => b.onclick = async () => { await setTextSize(b.dataset.fs); root.querySelectorAll('[data-fs]').forEach(x => x.classList.toggle('on', x === b)); after?.(); }); }
import { shrinkPhoto, shrinkAll } from '/photo.js';
import { seacoin, micCoin, cameraCoin, clockCoin, noteCoin, chatCoin, speakerCoin, receiptCoin, photosCoin, keyboardCoin, planeCoin, cogCoin, homeCoin, star, shareCoin, filesCoin, yesCoin, noCoin, accountCoin, groupCoin, vatCoin, reportCoin, calendarCoin } from '/logo.js';
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let cfg = null, me = null, tab = 'home', drafts = [], questions = [], noteText = '', rcptText = '', voiceCtl = null;
// V0.13 (review note 16): the Notes box and the Receipts box each keep their own words.
const boxText = () => tab === 'receipts' ? rcptText : noteText;
const setBoxText = (v) => { if (tab === 'receipts') rcptText = v; else noteText = v; };
const rxName = () => (cfg?.noVat ? 'Petty Cash' : 'Receipts');   // V0.22.4: what Matanataki calls the Receipts page
const KIND = { reimbursement: 'Reimbursement (my money)', petty_cash_out: 'Petty cash – paid out', petty_cash_in: 'Petty cash – cash in', event: 'Calendar event', rock_update: 'Rock update' };
const STATUSES = ['Not started', 'On track', 'Off track', 'Done'];
const PAID_WITH = ['Personal card', 'Personal cash', 'Personal bank transfer'];
const token = () => localStorage.getItem('mpl_token') || '';
const BOSS = ['bookkeeper', 'manager', 'ceo', 'admin'];
// V0.14: three levels (user, manager, admin). Bookkeeper, Manager and C-suite are all managers; paying out stays with the bookkeeper
// and month-end sign-off with C-suite (and the admin). The server checks all of this again; these only decide what is shown.
const can = { seeAll: () => BOSS.includes(me.role), review: () => BOSS.includes(me.role),
  approve: () => BOSS.includes(me.role), markPaid: () => !!me.perms?.markPaid, admin: () => !!me.perms?.admin, signOff: () => !!me.perms?.signOff, rocks: () => BOSS.includes(me.role),
  orgAdmin: () => !!me.perms?.orgAdmin };   // V0.21.8: the admin, and managers and C-suite for their own organisation
// V3: everyone can speak any of the three languages. The one picked on Capture is remembered on this phone.
// V0.19 (review 20): the languages in one row along the bottom of the screen. Tap one: it lights up and SaDina says its name in it.
const LANG_SAY = { en: 'English', fj: 'Vosa Vakaviti', hif: 'Hindi', rtm: 'Fäeag Rotuạm', all: 'All four languages' };
const langBar = () => cfg?.englishOnly ? '' : `<div class="langbar" role="radiogroup" aria-label="${isText() ? 'Writing in' : 'Speaking'}"><small>${isText() ? 'Writing in' : 'Speaking'}</small><div>${Object.entries(LANG_SHORT).map(([k, l]) => `<button class="lchip ${curLang() === k ? 'on' : ''}" role="radio" aria-checked="${curLang() === k}" data-lang="${k}">${k === 'all' ? 'All' : l}</button>`).join('')}</div></div>`;
const pickLang = (k, again) => { localStorage.setItem('sadina_lang_' + me.id, k); again(); if (!isText()) sayIt(LANG_SAY[k], { lang: k === 'all' ? 'en' : k, token: token(), server: !!cfg?.providers?.tts?.configured }).catch(() => {}); toast(`${isText() ? 'Writing' : 'Speaking'} ${LANG_SHORT[k]}`); };
const LANG_SHORT = { en: 'English', fj: 'Vakaviti', hif: 'Hindi', rtm: 'Rotuman', all: 'All four' };   // V1.1: Hindi back, Rotuman added, and "All four"
const DICTATE = { en: 'en-GB', fj: 'en-GB', hif: 'hi-IN', rtm: 'en-GB', all: 'en-GB' };
const isText = () => me?.profile === 'text';   // V1.1: typing only, no mic
const curLang = () => { if (cfg?.englishOnly) return 'en'; const l = localStorage.getItem('sadina_lang_' + me.id); return LANG_SHORT[l] ? l : LANG_SHORT[me.lang] ? me.lang : 'en'; };

// V0.21.2: for Report a problem: the last screen before Settings, and the last error the app hit
let lastScreen = 'home', lastProblem = '';
window.addEventListener('error', (e) => { lastProblem = `${e.message || 'error'}${e.filename ? ' (' + String(e.filename).split('/').pop() + ':' + e.lineno + ')' : ''}`; });
window.addEventListener('unhandledrejection', (e) => { lastProblem = String(e.reason?.message || e.reason || 'error'); });
async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (token()) headers.authorization = 'Bearer ' + token();
  if (opts.json) { headers['content-type'] = 'application/json'; opts.body = JSON.stringify(opts.json); }
  const r = await fetch('/api' + path, { ...opts, headers });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && token() && !path.startsWith('/login')) { localStorage.removeItem('mpl_token'); showLogin(); throw new Error('Please sign in again'); }
  if (r.status === 428 && j.fpic && me) setTimeout(boot);   // V0.21.8: the consent has to be answered first (new words, or not yet answered)
  if (!r.ok) { const e = new Error(j.error || r.statusText); e.data = j; e.status = r.status; lastProblem = `${opts.method || 'GET'} ${path.split('?')[0]}: ${r.status} ${e.message}`; throw e; }
  return j;
}
// V0.18 (review 10): pictures, receipts and recordings open with a file key (only opens files, 12 hours), not the sign-in key
const fileQ = () => 'k=' + encodeURIComponent(cfg?.fileKey || '');
const tokenQ = () => '?' + fileQ();
setInterval(async () => { if (cfg && token()) try { cfg.fileKey = (await api('/filekey')).fileKey; } catch {} }, 3600000);
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3200); }

// ---------- change 3: thinking animation ----------
// busy('Reading your receipt') shows the spinning seacoin until the returned function is called.
function busy(msg, sub = '') {
  const b = $('#busy'); $('#busy-msg').textContent = msg; $('#busy-sub').textContent = sub;
  b.classList.add('show');
  const slow = setTimeout(() => { if (b.classList.contains('show') && !sub) $('#busy-sub').textContent = 'Long receipts take a little longer.'; }, 9000);
  return () => { clearTimeout(slow); b.classList.remove('show'); };
}
async function withBusy(msg, fn, sub) { const done = busy(msg, sub); try { return await fn(); } finally { done(); } }

// ---------- change 9: spoken prompts (English) ----------
// V0.13 (review note 11): only the Voice only profile talks by itself. On Voice and text the app stays quiet unless the person
// turns on "Speak questions out loud" in Settings, or taps a speaker button (force) to hear one question.
const speakOn = () => me?.profile === 'voice' || localStorage.getItem('sadina_speak13') === '1';
function speak(text, force = false) {
  if (!text || !(force || speakOn())) return;
  sayIt(text, { lang: curLang(), token: token(), server: !!cfg?.providers?.tts?.configured }).catch(() => {});   // V0.13.2: the chosen voice (voices.js)
}
// Mirrors lib/receipt.js missingFor so the prompt updates as soon as a field is typed or picked.
const ASK = { amount: ['Amount', 'How much was it?'], date: ['Date', 'What day was it?'], party: ['Paid to', 'Which shop or person did you pay?'],
  category: ['Category', 'What was it for? For example fuel, food or office supplies.'], paid_with: ['Paid with', 'How did you pay: cash, card or bank transfer?'], description: ['Description', 'What did you buy?'] };
function missingFor(d) {
  if (!['reimbursement', 'petty_cash_out'].includes(d.kind)) return [];
  const keys = ['amount', 'date', 'party', 'category', ...(d.kind === 'reimbursement' ? ['paid_with'] : []), 'description'];
  return keys.filter(k => d[k] === null || d[k] === undefined || d[k] === '').map(k => ({ key: k, label: ASK[k][0], ask: ASK[k][1] }));
}

// ---------- voice input (full profile) ----------
// V0.12.1: every mic records the same way. iPhone Safari records reliably as audio/mp4 (its WebM can come out broken),
// and asking for the audio every second means a short or interrupted recording is never empty.
const REC_TYPES = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
function newRecorder(stream) {
  const type = REC_TYPES.find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '';
  return new MediaRecorder(stream, type ? { mimeType: type } : undefined);
}
const recBlob = (chunks, mr) => new Blob(chunks, { type: mr.mimeType || 'audio/mp4' });
const tooShort = (blob) => { if (blob.size >= 1000) return false; toast('Nothing was recorded. Tap the mic, speak, then tap it again.'); return true; };
// Preferred: record on the phone and send to the server's speech model. Fallback: the browser's own dictation,
// which usually sends audio to the browser maker's cloud, so it is switched off when sovereign mode is on.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let dict = null, recorder = null;
// V4 mic: one tap to start, and it fills in the record by itself when you stop.
// 1. With a speech service set up (STT_* in .env): records on the phone and the server turns it into text. Works on every phone.
// 2. Without one: the browser's own speech recognition, which stops when you stop talking and then sends automatically.
// 3. If the browser can't (common on iPhone home-screen apps): shows how to use the keyboard's own 🎤 instead.
let listening = false;
function micState(on, label) {
  listening = on; const b = $('#mic'); if (!b) return;
  b.classList.toggle('rec', on); b.setAttribute('aria-label', on ? 'Stop listening' : 'Talk');
  const h = $('#cap-hint'); if (h) h.textContent = on ? 'Listening… tap the mic again when you finish' : '';
}
function micHelp(why) {
  micState(false);
  const el = $('#michelp'); if (!el) return;
  el.innerHTML = `${why ? esc(why) + '<br>' : ''}<b>Talk with your keyboard instead:</b> tap in the box above, tap the 🎤 on the keyboard, speak, then tap the seacoin.`;
  el.hidden = false; $('#note').focus();
}
async function toggleMic() {
  $('#michelp') && ($('#michelp').hidden = true);
  if (listening) { if (recorder) { const r = recorder; recorder = null; micState(false); return r.finish(); } if (dict) { dict.stop(); } micState(false); return; }
  if (cfg.providers.stt.configured) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [];
      const mr = newRecorder(stream);
      mr.ondataavailable = e => e.data.size && chunks.push(e.data); mr.start(1000);
      recorder = { finish: () => new Promise(res => { mr.onstop = async () => { stream.getTracks().forEach(t => t.stop()); const b = recBlob(chunks, mr); if (!tooShort(b)) await sendVoice(b); res(); }; mr.stop(); }) };
      micState(true);
    } catch { micHelp('The app could not use the microphone. On iPhone: Settings, Apps, Safari, Microphone, Allow.'); }
    return;
  }
  if (cfg.providers.sovereign) return micHelp('Speech recognition is not set up on the Matanataki platform yet.');
  if (!SR) return micHelp('This browser cannot listen by itself.');
  let started = false, heard = false;
  dict = new SR(); dict.lang = DICTATE[curLang()] || 'en-GB'; dict.interimResults = true; dict.continuous = tab === 'notes';   // V0.13.1: on Notes, keep listening until the mic is tapped again
  const base = $('#note').value ? $('#note').value.trim() + ' ' : '';   // (dictation: the browser's own speech recognition)
  dict.onstart = () => { started = true; };
  dict.onresult = (e) => { heard = true; $('#note').value = base + [...e.results].map(r => r[0].transcript).join(' '); setBoxText($('#note').value); };
  dict.onerror = (e) => { dict = null; if (['not-allowed', 'service-not-allowed', 'audio-capture'].includes(e.error)) micHelp(e.error === 'not-allowed' ? 'The microphone is blocked. On iPhone: Settings, Apps, Safari, Microphone, Allow.' : ''); else if (e.error !== 'no-speech' && e.error !== 'aborted') micHelp(''); else micState(false); };
  dict.onend = () => { dict = null; micState(false); if (heard) noteHint(tab === 'receipts' ? 'Check the words, then tap the sand dollar to add them.' : 'Check the words, then tap ✓ to add it.'); };   // V0.13: never sends by itself
  try { dict.start(); micState(true); } catch { return micHelp(''); }
  setTimeout(() => { if (listening && !started) { try { dict?.abort(); } catch {} dict = null; micHelp(''); } }, 3000);   // nothing happened: the browser can't do it here
}
// The receipt draft a note will add to (change 8): the newest money draft that came from a receipt.
const activeReceiptDraft = () => tab === 'receipts' ? [...drafts].reverse().find(d => d.receiptId && !d._askKind && ['reimbursement', 'petty_cash_out'].includes(d.kind)) : null;
async function sendVoice(blob) {
  const target = activeReceiptDraft();
  try {
    const fd = new FormData(); fd.append('audio', blob, 'note.webm'); fd.append('lang', curLang());
    if (cfg.providers.stt.provider === 'mock' && window.__mockTranscript) fd.append('mockTranscript', window.__mockTranscript);
    if (target) { fd.append('draft', JSON.stringify(plain(target))); return applyFill(target, await withBusy('Listening to your note', () => api('/capture/fill', { method: 'POST', body: fd }))); }
    if (tab === 'notes') return postNote({ body: fd });
    const r = await withBusy('Working it out', () => api('/capture/voice', { method: 'POST', body: fd }));
    addDrafts(r, r.voiceId); setBoxText(''); renderCapture();
  } catch (e) { toast(e.message); renderCapture(); }
}
const plain = (d) => { const o = {}; for (const [k, v] of Object.entries(d)) if (!k.startsWith('_') && !['verification', 'readback', 'readbackEn', 'missing', 'prompt'].includes(k)) o[k] = v; return o; };
function addDrafts(r, voiceId) {
  const add = r.actions.map(a => ({ ...a, _id: crypto.randomUUID(), voiceId: voiceId || null, _from: tab === 'receipts' ? 'receipts' : 'notes' }));
  drafts.push(...add); questions = (r.questions || []).filter(q => !/mock mode/.test(q));
  if (!r.actions.length) toast('Nothing recognised. Try rephrasing.');
  const first = add.find(d => missingFor(d).length); if (first) speak(missingFor(first)[0].ask);
}
function applyFill(d, r) {
  const before = { ...d };
  Object.assign(d, r.draft); d._added = (r.changed || []).filter(k => !['voiceId'].includes(k)).map(k => `${ASK[k]?.[0] || k}: ${d[k]}`);
  rcptText = ''; rcptVoiceId = null; renderCapture();
  const m = missingFor(d);
  if (m.length) speak(m[0].ask); else if (d._added.length) speak('Thanks. That is everything. Check it and tap Save.');
  if (d.receiptId && JSON.stringify(plain(before)) !== JSON.stringify(plain(d))) recheck(d).then(renderDrafts);
}

// ---------- capture ----------
const MIC_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#140A06" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';
// ---------- V1.1: Home, with three big choices for the pilot, and a page for each ----------
// Everything that used to redraw "Capture" now redraws whichever of the three pages is open.
function renderCapture() { return tab === 'receipts' ? renderReceipts() : tab === 'time' ? renderTime() : renderNotes(); }
// V0.12: no "‹ Home" button. The sand dollar logo goes back one screen, and Home in the bottom bar goes home.
const backBar = (title) => `<h1 class="ptitle">${title}</h1>`;
function wireBack() {}
// V0.14: Chat is no longer on Home, so new messages show as a number on the Chat button in the bottom bar.
function setChatBadge(n) { const b = document.querySelector('#nav [data-tab=chat]'); if (!b) return; b.querySelector('.nbadge')?.remove(); if (n > 0) b.insertAdjacentHTML('beforeend', `<span class="nbadge">${n > 99 ? '99+' : n}</span>`); }
async function renderHome() {
  let c = null, chat = null, strip = null, team = []; try { [c, chat, strip, team] = await Promise.all([api('/clock'), api('/chat/threads'), can.review() ? api('/daily/strip').catch(() => null) : null, can.review() ? api('/users').catch(() => []) : []]); } catch {}
  // V0.15.1: a manager sees their own organisation; V0.15.2: the admin sees everyone, grouped by organisation
  team = (team || []).filter(u => u.active && u.id !== me.id && ((can.admin() && (!cfg.noVat || /matanataki/i.test(u.org || ''))) || (u.org || '') === (me.org || '')));   // V0.22.1: Matanataki's admin sees Matanataki on Home
  const teamOrgs = [...new Set(team.map(u => u.org || 'No organisation'))].sort((a, b) => (b === (me.org || '')) - (a === (me.org || '')) || a.localeCompare(b));
  if (tab !== 'home') return;
  const t = c ? { none: 'Not clocked in', in: `In since ${c.events.filter(e => e.kind === 'in' || e.kind === 'break_end').pop()?.local}`, break: 'On break', out: `Finished at ${c.lastOut}` }[c.state] : '';
  const waiting = (k) => drafts.filter(d => (d._from || 'notes') === k).length;
  const tile = (go_, coin, title, sub, n) => `<button class="hometile" data-go="${go_}"><span class="hcoin">${coin}</span><span class="htext"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span>${n ? `<span class="hbadge">${n}</span>` : ''}</button>`;
  // V0.14: Home is the three main jobs: Notes, Schedule and timesheets, Receipts. Chat and Shares are in the bottom bar.
  // V0.15: managers also have 4 VAT and 5 Daily report, and today's money at the top (takings, costs, the difference, VAT so far).
  const $$ = (n) => `$${Number(n || 0).toFixed(2)}`, mgr = can.review();
  const wasVoice = localStorage.getItem('sadina_wasvoice_' + me.id) === '1';
  $('#view').innerHTML = `<div class="home home3 ${mgr ? 'home5' : ''}"><div class="hello">Bula ${esc(me.name.split(' ')[0])}!</div>
    ${wasVoice ? `<button class="tovoice" id="home-tovoice"><span class="hcoin">${micCoin()}</span><b>Back to voice only</b></button>` : ''}
    ${mgr && strip?.type === 'general' ? `<button class="mstrip ${strip.pending != null ? 'mat' : ''}" data-go="daily"><span><small>Spent today</small><b>${$$(strip.spent)}</b></span><span><small>${strip.pending != null ? 'Spent month to date' : 'Month to date'}</small><b>${$$(strip.month)}</b></span>
      <span class="${strip.toReimburse > 0 ? 'neg' : ''}"><small>To reimburse</small><b>${$$(strip.toReimburse)}</b></span>${strip.pending != null ? `<span data-go="receipts"><small>Pending approval</small><b>${strip.pending}</b></span>` /* V0.22.1: Matanataki */ : `<span><small>Working now</small><b>${strip.working} of ${strip.staff}</b></span>`}</button>` : ''}
    ${mgr && strip && strip.type !== 'general' ? `<button class="mstrip" data-go="daily"><span><small>Sales today</small><b>${strip.hasTakings ? $$(strip.takings) : '–'}</b></span><span><small>Costs</small><b>${$$(strip.costs)}</b></span>
      <span class="${strip.net < 0 ? 'neg' : ''}"><small>Difference</small><b>${strip.hasTakings ? $$(strip.net) : '–'}</b></span><span><small>VAT today</small><b>${$$(strip.vat)}</b></span></button>` : ''}
    ${mgr && team.length ? `<div class="teamrow" aria-label="Your team">${cfg.noVat ? '' : `<small>${can.admin() ? 'Everyone' : 'Your team'}: tap someone to see their timesheets, schedule, receipts and notes</small>`}<div class="tavs">${teamOrgs.flatMap(o => team.filter(u => (u.org || 'No organisation') === o)).map(u => `<button class="tav" data-person="${esc(u.id)}">${avatar(u)}<span>${esc(u.firstName || u.name.split(' ')[0])}</span>${teamOrgs.length > 1 || (cfg.noVat && can.admin()) ? `<i class="torg">${esc((u.org || 'No organisation').replace(/\s+(Pte|Ltd|Limited|Co-?operative|Community).*$/i, ''))}</i>` : ''}</button>`).join('')}</div></div>` : ''}
    ${tile('notes', noteCoin(), 'Notes', me.notes?.open ? `${me.notes.open} to do` : '', 0)}
    ${tile('time', clockCoin(), 'Schedule &amp; timesheets', esc(t), 0)}
    ${tile('receipts', receiptCoin(), rxName(), '', waiting('receipts'))}
    ${mgr && strip?.type === 'general' ? (cfg.noVat ? '' : tile('vat', vatCoin(), 'VAT', 'Today, this week, month to date', 0)) + tile('daily', reportCoin(), 'Daily report', `Payments, staff hours, comments${strip.comments ? ` · ${strip.comments} today` : ''}`, 0) : ''}
    ${mgr && strip?.type !== 'general' ? (cfg.noVat ? '' : tile('vat', vatCoin(), 'VAT', 'Today, this week, month to date', 0)) + tile('daily', reportCoin(), 'Daily report', strip && !strip.hasTakings ? 'Takings not entered yet' : 'Costs against takings, day by day', 0) : ''}
    ${!mgr && me.dailyType === 'general' ? tile('daily', reportCoin(), 'Today\'s report', 'Add a comment for the manager', 0) : ''}</div>`;
  setChatBadge(chat?.unread || 0);
  $('#home-tovoice')?.addEventListener('click', toVoiceOnly);
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = (e) => { e.stopPropagation(); go(b.dataset.go); });
  document.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person));
}
// The note box on Receipts. V0.13 (review notes 12 and 16): the same three buttons as Notes (mic, keyboard, sand dollar), and its own words.
// Mic: your words appear in the box. Keyboard: type. Sand dollar: add what is in the box to the receipt (or make a record from it).
function noteBlock(placeholder, forReceipt) {
  return `<div class="notebox"><textarea id="note" placeholder="${placeholder}">${esc(rcptText)}</textarea></div>
    <div id="michelp" class="michelp" hidden></div>
    <div class="cap-row three">
      ${isText() ? '' : `<button id="mic" class="bigbtn mic" aria-label="Talk"><span class="disc">${micCoin()}</span></button>`}
      <button id="kb" class="bigbtn sun" aria-label="Type"><span class="disc">${keyboardCoin()}</span></button>
      <button id="send" class="bigbtn sun" aria-label="${forReceipt ? 'Add the note to the receipt' : 'Add it'}"><span class="disc">${seacoin({ cls: '' })}</span></button>
    </div>
    <div class="mute" id="cap-hint" style="text-align:center;min-height:1.4em;font-weight:700;color:var(--on-brand)">${forReceipt ? 'Say or type the note, then tap the sand dollar to add it to the receipt.' : ''}</div>
`;
}
function wireNote() {
  $('#mic')?.addEventListener('click', notesMic);
  $('#note').oninput = (e) => { rcptText = e.target.value; if (!rcptText.trim()) rcptVoiceId = null; };
  $('#kb').onclick = () => { const el = $('#note'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); };
  $('#send').onclick = sendNote;
  document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => pickLang(b.dataset.lang, renderCapture));
}
// ---------- V0.12: Notes. Each note becomes to-do items with a category SaDina picks; a star puts one on the main action list. ----------
let todoFilter = 'all', schedFor = null, simAsk = [];
// V0.12.2 (review notes 6 and 7): three buttons, mic, keyboard and the sand dollar.
// Mic: your words appear in the box as you talk (Whisper writes down the recording so far every few seconds),
// and the full, checked words land in the box when you stop. Keyboard: type. Sand dollar: add it to your to-do list.
// Nothing is added until you tap the sand dollar, so you can read and fix the words first.
let noteVoiceId = null, rcptVoiceId = null, nrec = null;
function renderNotes() {
  $('#view').innerHTML = backBar('Notes') + `<div class="cap">
    <div class="notebox"><textarea id="note" placeholder="&quot;The fridge is leaking, order more ice&quot;">${esc(noteText)}</textarea></div>
    <div id="michelp" class="michelp" hidden></div>
    <div class="cap-row three">
      ${isText() ? '' : `<button id="mic" class="bigbtn mic" aria-label="Talk"><span class="disc">${micCoin()}</span></button>`}
      <button id="kb" class="bigbtn sun" aria-label="Type"><span class="disc">${keyboardCoin()}</span></button>
      <button id="add" class="bigbtn sun" aria-label="Add to my to-do list"><span class="disc">${yesCoin()}</span></button>
    </div>
    <div class="mute" id="cap-hint" style="text-align:center;min-height:1.4em;font-weight:700;color:var(--on-brand)"></div>
    <div style="text-align:center;margin-top:4px"><label class="btn alt sm nphoto">📷 Add a photo or video<input type="file" id="n-file" accept="image/*,video/*" hidden></label></div>
    </div><div id="msgdraft"></div><div id="todos"><p class="mute">Loading…</p></div>${langBar()}`;
  drawMsgDraft();
  $('#mic')?.addEventListener('click', notesMic);
  $('#note').oninput = (e) => { noteText = e.target.value; if (!noteText.trim()) noteVoiceId = null; };
  $('#kb').onclick = () => { const el = $('#note'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); };
  $('#add').onclick = () => addNote();
  // V0.21.4: a photo or video on the to-do list; the words in the box (if any) go with it
  $('#n-file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const up = await uploadMedia(f); if (!up) return;
    try { await api('/todos/media', { method: 'POST', json: { mediaId: up.id, text: $('#note').value.trim() } }); noteText = ''; $('#note').value = ''; toast(up.kind === 'video' ? '🎥 Video added' : '📷 Photo added'); } catch (err) { toast(err.message); }
    drawTodos(); };
  document.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => pickLang(b.dataset.lang, renderNotes));
  drawTodos();
}
const noteHint = (t) => { const h = $('#cap-hint'); if (h) h.textContent = t; };
function setNoteBox(base, text) { const v = (base ? base + ' ' : '') + text; setBoxText(v); const el = $('#note'); if (el) el.value = v; }
// V0.13.1: the words appear while you talk. Besides the full recording, the mic keeps a second, short recording that starts again every
// few seconds; each short piece is written down on its own (quick for Whisper) and added to the box. When you stop, the whole
// recording is written down once more, carefully, and replaces the quick words.
const PIECE_MS = 3000;
async function notesMic() {
  $('#michelp') && ($('#michelp').hidden = true);
  if (nrec) return finishNotesMic();
  if (!cfg.providers.stt.configured) return toggleMic();   // no Whisper: the browser's own dictation types into the box
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { return micHelp('The app could not use the microphone. On iPhone: Settings, Apps, Safari, Microphone, Allow.'); }
  const mr = newRecorder(stream), r = nrec = { mr, stream, chunks: [], base: ($('#note')?.value || '').trim(), pieces: [], n: 0, busy: null };
  mr.ondataavailable = (e) => { if (e.data.size) r.chunks.push(e.data); };
  mr.start(1000); micState(true); noteHint('Listening… tap the mic again when you finish');
  const piece = () => {
    if (nrec !== r) return;
    let pr; try { pr = newRecorder(stream); } catch { r.timer = setInterval(() => notePreview(r), 2500); return; }   // fallback: the words so far, every few seconds
    const k = r.n++, bits = []; r.piece = pr;
    pr.ondataavailable = (e) => { if (e.data.size) bits.push(e.data); };
    pr.onstop = () => {
      if (nrec === r) piece();   // the next piece starts straight away
      const blob = recBlob(bits, pr); if (blob.size < 1000) return;
      const fd = new FormData(); fd.append('audio', blob, 'piece'); fd.append('lang', curLang()); fd.append('preview', '1');
      api('/transcribe', { method: 'POST', body: fd }).then(x => { if (nrec !== r || !x.text) return; r.pieces[k] = x.text; setNoteBox(r.base, r.pieces.filter(Boolean).join(' ')); }).catch(() => {});
    };
    try { pr.start(); } catch { return; }
    r.cut = setTimeout(() => { if (pr.state === 'recording') pr.stop(); }, PIECE_MS);
  };
  piece();
  r.limit = setTimeout(() => nrec === r && finishNotesMic(), 120000);   // stops by itself after 2 minutes
}
function notePreview(r) {   // the words so far, while you are still talking (used if the phone cannot keep two recordings)
  if (r.busy || r.chunks.length < 2 || nrec !== r) return;
  const fd = new FormData(); fd.append('audio', recBlob(r.chunks, r.mr), 'note'); fd.append('lang', curLang()); fd.append('preview', '1');
  r.busy = api('/transcribe', { method: 'POST', body: fd }).then(x => { if (nrec === r && x.text) setNoteBox(r.base, x.text); }).catch(() => {}).finally(() => { r.busy = null; });
}
async function finishNotesMic() {
  const r = nrec; nrec = null; clearInterval(r.timer); clearTimeout(r.limit); clearTimeout(r.cut); try { if (r.piece?.state === 'recording') r.piece.stop(); } catch {} micState(false); noteHint('');
  await new Promise(res => { if (r.mr.state === 'inactive') return res(); r.mr.onstop = res; r.mr.stop(); });
  r.stream.getTracks().forEach(t => t.stop());
  const blob = recBlob(r.chunks, r.mr); if (tooShort(blob)) return;
  if (r.busy) await r.busy;
  const fd = new FormData(); fd.append('audio', blob, 'note'); fd.append('lang', curLang());
  if (cfg.providers.stt.provider === 'mock' && window.__mockTranscript) fd.append('mockTranscript', window.__mockTranscript);
  try {
    const x = await withBusy('Writing it down', () => api('/transcribe', { method: 'POST', body: fd }));
    if (!x.text) return toast('I could not hear anything. Please try again.');
    setNoteBox(r.base, x.text); if (tab === 'receipts') rcptVoiceId = x.voiceId || null; else noteVoiceId = x.voiceId || null;
    noteHint(tab === 'receipts' ? 'Check the words, then tap the sand dollar to add them.' : 'Check the words, then tap ✓ to add it.');
  } catch (e) { toast(e.message); }
}
async function addNote(plainNote = false) {
  if (nrec) await finishNotesMic();
  const text = ($('#note')?.value || '').trim();
  if (!text) { noteHint('Tap the mic and talk, or tap the keyboard and type.'); return toast('Say or type a note first'); }
  return postNote({ json: { text, lang: curLang(), voiceId: noteVoiceId, intents: plainNote ? '' : 'message' } });
}
// V0.13 (review note 20): "Message Jodi that the weeding is done" is a message, not a to-do. SaDina shows who it goes to and what it says;
// nothing is sent until you tap Send. "Put it on my list instead" makes it a to-do as before.
let msgDraft = null;
function drawMsgDraft() {
  const el = $('#msgdraft'); if (!el) return;
  if (!msgDraft) { el.innerHTML = ''; return; }
  const c = msgDraft;
  el.innerHTML = c.ambiguous ? `<div class="ask"><b>Who is "${esc(c.said)}"?</b> More than one person has that name: ${esc(c.ambiguous.join(', '))}. Say or type the full name.<div class="row" style="margin-top:8px"><button class="btn alt sm" id="md-todo">Put it on my list instead</button><button class="btn alt sm" id="md-no">Cancel</button></div></div>`
    : `<div class="ask"><div class="q"><span>Send this to <b>${esc(c.toName)}</b>?</span></div><div class="msg mine" style="margin:8px 0 4px auto"><span>${esc(c.text)}</span></div>
      <div class="row" style="margin-top:8px"><button class="btn" id="md-send">Send to ${esc(c.toName.split(' ')[0])}</button><button class="btn alt" id="md-todo">Put it on my list instead</button></div><button class="forgot" id="md-no">Cancel</button></div>`;
  $('#md-no').onclick = () => { msgDraft = null; drawMsgDraft(); };
  $('#md-todo').onclick = () => { msgDraft = null; drawMsgDraft(); addNote(true); };
  $('#md-send')?.addEventListener('click', async () => {
    try { await withBusy('Sending', () => api('/chat/' + encodeURIComponent(c.toId), { method: 'POST', json: { text: c.text, voiceId: c.voiceId || null } }));
      msgDraft = null; noteText = ''; noteVoiceId = null; toast(`✓ Sent to ${c.toName.split(' ')[0]}`); chatThread = { id: c.toId, name: c.toName }; go('chat'); } catch (e) { toast(e.message); }
  });
}
async function postNote(opts) {
  try {
    const r = await withBusy('Making your to-do list', () => api('/notes', { method: 'POST', ...opts }));
    if (r.command?.type === 'message') { msgDraft = r.command; return drawMsgDraft(); }
    noteText = ''; noteVoiceId = null; me.notes = { ...(me.notes || {}), open: (me.notes?.open || 0) + r.items.length };
    simAsk = r.items.filter(i => i.similar);   // V0.13.2: each is its own line; ask about the ones that look like an older item
    toast(`✓ ${r.items.length} thing${r.items.length > 1 ? 's' : ''} added`); renderNotes();
  } catch (e) { toast(e.message); renderNotes(); }
}
async function drawTodos() {
  const el = $('#todos'); if (!el) return;
  let r; try { r = await api('/todos'); } catch (e) { el.innerHTML = ''; return toast(e.message); }
  if (tab !== 'notes') return;
  const open = r.items.filter(i => i.status === 'open'), done = r.items.filter(i => i.status === 'done');
  me.notes = { ...(me.notes || {}), open: open.length };
  const ids = new Set(open.map(i => i.id)), mains = open.filter(i => !i.groupId || !ids.has(i.groupId)), kids = (m) => open.filter(i => i.groupId === m.id);
  const shown = todoFilter === 'star' ? mains.filter(i => i.starred || kids(i).some(k => k.starred)) : mains;
  const cats = [...new Set(shown.map(i => i.category))].sort((a, b) => shown.filter(i => i.category === b).length - shown.filter(i => i.category === a).length);
  let n = 0;
  const row = (i) => `<div class="todo ${i.starred ? 'starred' : ''}" data-todo="${i.id}">
      <button class="tstar" data-star="${i.id}" aria-label="${i.starred ? 'Take off' : 'Put on'} the main action list">${star(i.starred)}</button>
      <div class="ttext"><span class="tnum">${++n}</span> ${esc(i.text)}${i.media ? `<div>${mediaHtml(i.media, true)}</div>` : ''}${kids(i).length ? `<div class="mute tsim">Also: ${kids(i).map(k => esc(k.text)).join(' · ')}</div>` : ''}${i.eventId ? '<div class="mute tsim">📅 On your schedule</div>' : ''}</div>
      <div class="tacts"><button class="tbtn" data-week="${i.id}" aria-label="Add to a day this week">📅</button><button class="tbtn" data-done="${i.id}" aria-label="Done">✓</button><button class="tbtn" data-clear="${i.id}" aria-label="Clear">✕</button></div></div>
    ${schedFor === i.id ? `<div class="schedrow"><input type="date" id="sd-date" value="${esc(cfg.today)}"><input type="time" id="sd-time" value="09:00"><button class="btn sm" id="sd-go">Add to schedule</button></div>` : ''}`;
  const review = me.notes?.reviewDue || open.length >= 15;
  const sims = simAsk.filter(i => open.some(o => o.id === i.id) && open.some(o => o.id === i.similar.id));
  el.innerHTML = `${sims.map(i => `<div class="ask simask"><div>“${esc(i.text)}” looks like “${esc(i.similar.text)}”.</div>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-simadd="${i.id}">Add to that</button><button class="btn alt sm" data-simnew="${i.id}">New item</button></div></div>`).join('')}${review ? `<div class="ask"><b>Time to review your notes.</b> You have ${open.length} open. Go down the list: ★ star what matters, ✓ tick what's done, ✕ clear what's not needed.<div class="row" style="margin-top:8px"><button class="btn sm" id="rv-done">I've reviewed them</button></div></div>` : ''}
    <div class="card"><div class="item" style="cursor:default"><b style="font-size:calc(18px*var(--fs,1))">To-do list</b><span class="tabs mini"><button class="${todoFilter === 'all' ? 'on' : ''}" data-tf="all">All ${mains.length}</button><button class="${todoFilter === 'star' ? 'on' : ''}" data-tf="star">★ Main list ${open.filter(i => i.starred).length}</button></span></div>
      ${cats.map(c => `<h3 class="tcat">${esc(c)}</h3>${shown.filter(i => i.category === c).map(row).join('')}`).join('') || `<p class="mute">${todoFilter === 'star' ? 'Nothing starred yet. Tap the ☆ on an item to put it on the main action list.' : 'Nothing to do yet. Say or type a note above.'}</p>`}
      ${done.length ? `<details class="rd"><summary>Done (${done.length})</summary>${done.map(i => `<div class="todo done"><div class="ttext">${esc(i.text)}</div><button class="tbtn" data-undo="${i.id}" aria-label="Not done">↩</button><button class="tbtn tbin" data-tdel="${i.id}" aria-label="Delete for good">${BIN_SVG}</button></div>`).join('')}<div class="mute" style="padding:4px 2px">Done notes are deleted by themselves after 30 days.</div></details>` : ''}</div>
    <div class="row" style="justify-content:center;gap:10px">${pageShare('td-xl', 'To-do list')}<label class="btn alt sm pshare" aria-label="Upload a list (Excel, CSV or text, one item per line)">⬆ Upload<input type="file" id="td-up" accept=".xlsx,.xls,.csv,.txt,text/plain,text/csv" hidden></label></div>`;
  const patch = async (id, body, msg) => { try { await api('/todos/' + id, { method: 'PATCH', json: body }); if (msg) toast(msg); } catch (e) { toast(e.message); } drawTodos(); };
  el.querySelectorAll('[data-star]').forEach(b => b.onclick = () => { const i = open.find(x => x.id === b.dataset.star); patch(i.id, { starred: !i.starred }, i.starred ? '' : '★ On the main action list'); });
  el.querySelectorAll('[data-done]').forEach(b => b.onclick = () => patch(b.dataset.done, { status: 'done' }, '✓ Done'));
  wireMedia(el);
  el.querySelectorAll('[data-clear]').forEach(b => b.onclick = () => patch(b.dataset.clear, { status: 'cleared' }, 'Cleared'));
  el.querySelectorAll('[data-undo]').forEach(b => b.onclick = () => patch(b.dataset.undo, { status: 'open' }));
  // V0.20.4: a done note deleted for good
  el.querySelectorAll('[data-tdel]').forEach(b => b.onclick = async () => { const i = done.find(x => x.id === b.dataset.tdel); if (!i || !confirm(aw(`Delete "${i.text}" for good?`))) return;
    try { await api('/todos/' + i.id, { method: 'DELETE' }); toast(aw('Deleted')); } catch (e) { toast(e.message); } drawTodos(); });
  el.querySelectorAll('[data-week]').forEach(b => b.onclick = () => { schedFor = schedFor === b.dataset.week ? null : b.dataset.week; drawTodos(); });
  el.querySelectorAll('[data-tf]').forEach(b => b.onclick = () => { todoFilter = b.dataset.tf; drawTodos(); });
  el.querySelectorAll('[data-simadd]').forEach(b => b.onclick = () => { const i = simAsk.find(x => x.id === b.dataset.simadd); simAsk = simAsk.filter(x => x !== i); patch(i.id, { groupId: i.similar.id }, 'Added to “' + i.similar.text + '”'); });
  el.querySelectorAll('[data-simnew]').forEach(b => b.onclick = () => { simAsk = simAsk.filter(x => x.id !== b.dataset.simnew); drawTodos(); });
  $('#sd-go')?.addEventListener('click', async () => { try { await api(`/todos/${schedFor}/schedule`, { method: 'POST', json: { date: $('#sd-date').value, start: $('#sd-time').value } }); schedFor = null; toast('📅 Added to your schedule'); } catch (e) { toast(e.message); } drawTodos(); });
  $('#rv-done')?.addEventListener('click', async () => { await api('/todos/reviewed', { method: 'POST', json: {} }); me.notes.reviewDue = false; toast('Thanks. Reviewed.'); drawTodos(); });
  $('#td-xl').onclick = () => pageFile('/export/todos', 'Building your to-do list');
  $('#td-up').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; const fd = new FormData(); fd.append('file', f);
    try { const r = await withBusy('Reading your list', () => api('/todos/upload', { method: 'POST', body: fd })); toast(`✓ Added ${r.added} item${r.added === 1 ? '' : 's'}`); } catch (err) { toast(err.message); } drawTodos(); };
}
// V0.13 (review note 13): every Excel file is shared, not downloaded. The iPhone share menu opens, so the file can go to WhatsApp,
// email, Files and so on. Where a browser cannot share files (most computers), the file is saved instead.
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const SHARE_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-4px"><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2M12 15V3M8 7l4-4 4 4"/></svg>';
function saveFile(file) {
  const url = URL.createObjectURL(file), el = document.createElement('a');
  el.href = url; el.download = file.name; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast('File saved');
}
async function offerShare(file) {
  if (!navigator.canShare?.({ files: [file] })) return saveFile(file);
  try { await navigator.share({ files: [file], title: file.name }); return; }
  catch (e) { if (e.name === 'AbortError') return; if (e.name !== 'NotAllowedError') return saveFile(file); }
  // Safari wants a fresh tap once the file is ready (making it took a moment): one more button, then the share menu.
  closeSheet(); const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-label="Share"><b style="font-size:calc(20px*var(--fs,1))">Your file is ready</b><div class="mute">${esc(file.name)}</div>
    <button class="btn" id="sf-go">${SHARE_SVG} Share</button><button class="btn alt" id="sf-x" style="border:0">Cancel</button></div>`;
  document.body.appendChild(bg); bg.onclick = (e) => e.target === bg && closeSheet();
  $('#sf-x').onclick = closeSheet;
  $('#sf-go').onclick = async () => { closeSheet(); try { await navigator.share({ files: [file], title: file.name }); } catch (e) { if (e.name !== 'AbortError') saveFile(file); } };
}
async function shareFile(path, msg = 'Getting your Excel file ready') {
  let file;
  try {
    file = await withBusy(msg, async () => {
      const r = await fetch('/api' + path, { headers: { authorization: 'Bearer ' + token() } });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Could not make the file');
      const name = (r.headers.get('content-disposition') || '').match(/filename="?([^";]+)/)?.[1] || 'SaDina.xlsx', blob = await r.blob();
      return new File([blob], name, { type: blob.type || (/\.xlsx$/.test(name) ? XLSX : 'application/octet-stream') });
    });
  } catch (e) { return toast(e.message); }
  return offerShare(file);
}
const download = shareFile;
// ---------- V0.13.1: Downloads and shares. Pick the months and the format once at the top; every file below uses them. ----------
const ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const monthAdd = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return ym(d); };
const monthName = (m, long = false) => new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).toLocaleDateString('en-GB', { month: long ? 'long' : 'short', year: long ? 'numeric' : '2-digit' });
const lastDay = (m) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7), 0); return `${m}-${String(d.getDate()).padStart(2, '0')}`; };
const FILE_FMT = { xlsx: 'Excel', csv: 'CSV', pdf: 'PDF' };
let files = null;
function filesState() {
  if (files) return files;
  // V0.13.2: From and To are days (1 December to 15 December); the month buttons fill in both.
  const now = cfg.today.slice(0, 7), keep = (() => { try { return JSON.parse(localStorage.getItem('sadina_files2') || '{}'); } catch { return {}; } })(), ok = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
  return (files = { from: ok(keep.from) ? keep.from : now + '-01', to: ok(keep.to) ? keep.to : lastDay(now), fmt: FILE_FMT[keep.fmt] ? keep.fmt : 'xlsx', who: 'mine' });
}
const dayLabel = (d, year = true) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
function rangeLabel(f) {
  if (f.from.endsWith('-01') && f.to === lastDay(f.to.slice(0, 7))) return f.from.slice(0, 7) === f.to.slice(0, 7) ? monthName(f.from.slice(0, 7), true) : `${monthName(f.from.slice(0, 7))} – ${monthName(f.to.slice(0, 7))}`;
  return f.from === f.to ? dayLabel(f.from) : `${dayLabel(f.from, f.from.slice(0, 4) !== f.to.slice(0, 4))} – ${dayLabel(f.to)}`;
}
// The query every file uses: the months (first to last day), the format, and whose (mine, or the team for a manager).
// V0.18 (review 14): whose files. A manager picks people at the top (or Everyone); staff only ever get their own.
const filesQuery = () => { const f = filesState(); const who = f.who === 'team' ? '&scope=team' : f.who === 'pick' && f.pick?.length ? `&users=${f.pick.map(encodeURIComponent).join(',')}` : ''; return `from=${f.from}&to=${f.to}&format=${f.fmt}${who}`; };
const withQ = (path) => path + (path.includes('?') ? '&' : '?') + filesQuery();
let filesPeople = null;
async function renderFiles() {
  const f = filesState(), now = cfg.today.slice(0, 7);
  if (can.seeAll() && !filesPeople) { try { filesPeople = (await api('/users')).filter(u => u.active); } catch { filesPeople = []; } if (tab !== 'files') return; }
  if (!f.pick) f.pick = []; if (f.who === 'mine') { f.who = 'pick'; f.pick = [me.id]; }
  if (f.to < f.from) f.to = f.from;
  localStorage.setItem('sadina_files2', JSON.stringify({ from: f.from, to: f.to, fmt: f.fmt }));
  const quick = [monthAdd(now, -1), now, monthAdd(now, 1)], range = rangeLabel(f);
  const months = []; for (let m = f.from.slice(0, 7); m <= f.to.slice(0, 7) && months.length < 24; m = monthAdd(m, 1)) months.push(m);
  const signLabel = months.length === 1 ? monthName(months[0], true) : `${monthName(months[0])} – ${monthName(months[months.length - 1])}`;
  const row = (coin, label, path) => `<button class="frow" data-file="${path}"><span class="fcoin">${coin}</span><b>${label}</b><span class="fshare" aria-hidden="true">${SHARE_SVG}</span></button>`;
  $('#view').innerHTML = backBar('Downloads &amp; shares') + `<div class="card">
    ${can.seeAll() ? `<label style="margin-top:0">Whose files</label><div class="chips fpeople"><button class="chip ${f.who === 'team' ? 'on' : ''}" data-fall>Everyone${me.org && !can.admin() ? ' in ' + esc(me.org) : ''}</button>${(filesPeople || []).map(u => `<button class="chip ${f.who === 'pick' && f.pick.includes(u.id) ? 'on' : ''}" data-fp="${esc(u.id)}">${esc(u.id === me.id ? 'Me' : [u.firstName, u.lastName].filter(Boolean).join(' ') || u.name)}</button>`).join('')}</div>
      <div class="mute">${f.who === 'team' ? 'Everyone you look after.' : f.pick.length === 1 ? 'One person.' : f.pick.length + ' people.'} Tap names to add or take them off.</div>` : ''}${can.seeAll() ? '<div style="height:10px"></div>' : ''}
    <div class="chips">${quick.map(m => `<button class="chip ${f.from === m + '-01' && f.to === lastDay(m) ? 'on' : ''}" data-month="${m}">${monthName(m)}</button>`).join('')}</div>
    <div class="row"><div><label>From</label><input type="date" id="f-from" value="${f.from}"></div><div><label>To</label><input type="date" id="f-to" value="${f.to}"></div></div>
    <div class="seg" role="tablist" style="margin-top:10px">${Object.entries(FILE_FMT).map(([k, l]) => `<button role="tab" data-fmt="${k}" class="${f.fmt === k ? 'on' : ''}" aria-selected="${f.fmt === k}">${l}</button>`).join('')}</div>

    ${can.signOff() ? `<button class="btn alt" id="so" style="width:100%;margin-top:10px">✓ Sign off ${esc(signLabel)}</button><button class="btn alt sm" id="so-open" style="width:100%;margin-top:6px">Reopen ${esc(signLabel)}</button><div id="so-out" class="mute"></div>` : ''}</div>
    <div class="card flist">
      ${row(clockCoin(), 'Schedule', '/export/time?only=schedule')}${row(clockCoin(), 'Timesheets', '/export/time?only=timesheet')}
      ${row(receiptCoin(), rxName(), '/export/receipts')}${row(noteCoin(), 'To-do list', '/export/todos')}</div>
    <button class="btn" id="f-all" style="width:100%;min-height:56px;font-size:calc(18px*var(--fs,1))">${SHARE_SVG} Share all: full workbook</button>
    ${me.perms?.editPeople ? `<div class="card"><b>Company logo</b><div class="mute">Goes at the top of every spreadsheet and PDF for ${esc(me.org || 'your organisation')}.</div>
      ${cfg.logo ? `<img class="logoprev" src="/api/logo?${fileQ()}&v=${esc(cfg.logo.v)}" alt="Company logo">` : ''}
      <div class="row" style="margin-top:8px"><label class="btn alt sm" style="margin:0">🖼 ${cfg.logo ? 'Change logo' : 'Add logo from photos'}<input type="file" id="f-logo" accept="image/*" hidden></label>${cfg.logo ? '<button class="btn alt sm" id="f-nologo">Remove</button>' : ''}</div></div>` : ''}
    ${can.orgAdmin() ? `<button class="forgot" id="f-train">Speech recordings${can.admin() ? ' (admin)' : ' (your organisation)'}</button>` : ''}`;
  const set = (k, v) => { f[k] = v; renderFiles(); };
  document.querySelectorAll('[data-month]').forEach(b => b.onclick = () => { f.from = b.dataset.month + '-01'; f.to = lastDay(b.dataset.month); renderFiles(); });
  $('#f-from').onchange = (e) => { if (!e.target.value) return; f.from = e.target.value; if (f.to < f.from) f.to = f.from; renderFiles(); };
  $('#f-to').onchange = (e) => { if (!e.target.value) return; f.to = e.target.value; if (f.to < f.from) f.from = f.to; renderFiles(); };
  document.querySelectorAll('[data-fmt]').forEach(b => b.onclick = () => set('fmt', b.dataset.fmt));
  $('[data-fall]')?.addEventListener('click', () => { f.who = 'team'; f.pick = []; renderFiles(); });
  document.querySelectorAll('[data-fp]').forEach(b => b.onclick = () => { const id = b.dataset.fp; if (f.who === 'team') { f.who = 'pick'; f.pick = []; } f.pick = f.pick.includes(id) ? f.pick.filter(x => x !== id) : [...f.pick, id]; if (!f.pick.length) f.pick = [me.id]; renderFiles(); });
  const what = `${FILE_FMT[f.fmt]}, ${range}`;
  document.querySelectorAll('[data-file]').forEach(b => b.onclick = () => shareFile(withQ(b.dataset.file), `Getting it ready (${what})`));
  $('#f-all').onclick = () => shareFile(withQ('/export/all'), `Building the full workbook (${what})`);
  $('#f-train')?.addEventListener('click', () => shareFile('/speech/training', 'Gathering the recordings'));
  // V0.14: the company logo (managers and the admin), picked from photos or files
  $('#f-logo')?.addEventListener('change', async (e) => { const fl = e.target.files[0]; if (!fl) return; const fd = new FormData(); fd.append('image', fl);
    try { const r = await withBusy('Adding the logo', () => api('/logo', { method: 'POST', body: fd })); cfg.logo = { v: r.v }; toast('Logo added. It is on your next downloads.'); renderFiles(); } catch (err) { toast(err.message); } });
  $('#f-nologo')?.addEventListener('click', async () => { if (!confirm('Remove the logo from spreadsheets and PDFs?')) return; try { await api('/logo', { method: 'DELETE' }); cfg.logo = null; renderFiles(); } catch (e) { toast(e.message); } });
  // Month-end sign-off for the months picked: each month is signed off on its own, as before.
  $('#so')?.addEventListener('click', async () => {
    const out = [];
    for (const m of months) {
      let r;
      try { r = await api('/signoff', { method: 'POST', json: { month: m } }); }
      catch (e) {
        if (e.data?.signedOff) { out.push(`${monthName(m, true)}: already signed off.`); continue; }
        if (e.status !== 409 && !e.data?.open && !e.data?.unreviewed) { toast(e.message); break; }
        if (!confirm(`${monthName(m, true)}: ${e.message}\n\nSign off anyway?`)) continue;
        try { r = await api('/signoff', { method: 'POST', json: { month: m, force: true } }); } catch (e2) { toast(e2.message); break; }
      }
      out.push(`✓ ${monthName(m, true)}: ${r.summary.records} records, ${r.summary.totals ? moneyTotals(r.summary.totals) : money(r.summary.total)}${r.summary.forced ? ' (with open items)' : ''}`);
    }
    $('#so-out').innerHTML = out.map(esc).join('<br>');
  });
  // V0.18 (review 6): a signed-off month is closed for changes; reopening it needs a reason and is kept in the audit log
  $('#so-open')?.addEventListener('click', async () => {
    const why = prompt(`Why reopen ${signLabel}? Changes can then be made, and it needs signing off again.`); if (!why || !why.trim()) return;
    const out = [];
    for (const m of months) { try { await api('/signoff/reopen', { method: 'POST', json: { month: m, reason: why.trim() } }); out.push(`↺ ${monthName(m, true)} reopened`); } catch (e) { out.push(`${monthName(m, true)}: ${e.message}`); } }
    $('#so-out').innerHTML = out.map(esc).join('<br>');
  });
}
// A small share button for the bottom of a page: that page's file, in the format picked on Downloads and shares.
const pageShare = (id, label) => `<button class="btn alt sm pshare" id="${id}" aria-label="Share ${label}">${SHARE_SVG} ${label}</button>`;
const pageFile = (path, msg) => shareFile(path + (path.includes('?') ? '&' : '?') + `format=${filesState().fmt}`, msg);
// V0.13.1: a long receipt, one part at a time. Take the top, tap "Add next part" for the next piece, and so on; Done reads them
// all together as one receipt. The parts wait here (with small pictures) until Done or Cancel.
let shots = [];
const shotUrls = new Map();
const shotUrl = (f) => { if (!shotUrls.has(f)) shotUrls.set(f, URL.createObjectURL(f)); return shotUrls.get(f); };
function clearShots() { for (const u of shotUrls.values()) URL.revokeObjectURL(u); shotUrls.clear(); shots = []; }
function shotsTray() {
  return `<div class="card shots"><div class="shotrow">${shots.map((f, i) => `<div class="shot"><img alt="Part ${i + 1}" src="${shotUrl(f)}"><span class="shotn">${i + 1}</span><button class="shotx" data-unshot="${i}" aria-label="Remove part ${i + 1}">✕</button></div>`).join('')}</div>
    <div class="row" style="margin-top:10px">${shots.length < 8 ? `<label class="btn alt" style="margin:0">${cameraCoin()}<span>Add next part</span><input id="cam-more" type="file" accept="image/*" capture="environment" hidden></label>` : ''}
    <button class="btn" id="shots-done">✓ Done</button></div><button class="forgot" id="shots-x">Cancel</button></div>`;
}
function renderReceipts() {
  const target = activeReceiptDraft();
  $('#view').innerHTML = backBar(rxName()) + `<div class="cap">
    ${shots.length ? shotsTray() : `<div class="photorow"><label class="bigphoto">${cameraCoin()}<span>Take a photo</span><input id="cam" type="file" accept="image/*" capture="environment" hidden></label>
    <label class="bigphoto">${photosCoin()}<span>From photos</span><input id="pick" type="file" accept="image/*" multiple hidden></label></div>`}
    ${target ? `<div class="mute" style="margin-top:8px"><b>Tell me about the ${esc(target.party || 'receipt')} receipt:</b> what it was for and how you paid.</div>` + noteBlock('&quot;Team dinner shopping, paid with my card&quot;', true)
      : `<details class="rd" ${rcptText ? 'open' : ''}><summary>No photo? Say or type it instead</summary>${noteBlock('&quot;Paid $20 cash for ice at Rups&quot;')}</details>`}
  </div><div id="drafts"></div><div id="lower"></div>${langBar()}`;
  wireNote();
  const addShot = (e) => { if (!e.target.files.length) return; shots.push(...e.target.files); shots = shots.slice(0, 8); renderReceipts(); toast(shots.length > 1 ? `Part ${shots.length} added` : 'Long receipt? Tap Add next part'); };
  $('#cam')?.addEventListener('change', addShot); $('#cam-more')?.addEventListener('change', addShot);
  $('#pick')?.addEventListener('change', (e) => e.target.files.length && receiptFirst([...e.target.files]));
  document.querySelectorAll('[data-unshot]').forEach(b => b.onclick = () => { const f = shots.splice(+b.dataset.unshot, 1)[0]; URL.revokeObjectURL(shotUrl(f)); shotUrls.delete(f); renderReceipts(); });
  $('#shots-x')?.addEventListener('click', () => { clearShots(); renderReceipts(); });
  $('#shots-done')?.addEventListener('click', async () => { const f = [...shots]; clearShots(); await receiptFirst(f); if (tab === 'receipts' && !drafts.some(d => d._from === 'receipts')) renderReceipts(); });
  renderDrafts(); drawMoney();
}
// Schedules and timesheets. V0.13 (review note 10): one person's page with two buttons at the top, Schedule and Timesheet, one view at a time.
// The main action list moved off this page: it is the ★ Main list on Notes. Managers still see their team below.
let workAsk = false, timeView = localStorage.getItem('sadina_timeview') === 'timesheet' ? 'timesheet' : 'schedule', timeEdit = null, twRec = null;
const hhmm = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
const dname = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
// V0.13.1: Week and Month. Both views (Schedule and Timesheet) follow the same switch and the same ‹ › arrows.
let timeSpan = localStorage.getItem('sadina_timespan') === 'month' ? 'month' : 'week', monthOffset = 0, monthDay = null;
const isoD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function spanDays() {
  if (timeSpan === 'month') { const t = new Date(cfg.today + 'T12:00:00'), first = new Date(t.getFullYear(), t.getMonth() + monthOffset, 1, 12), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return [...Array(n)].map((_, i) => isoD(new Date(first.getFullYear(), first.getMonth(), i + 1, 12))); }
  const base = new Date(cfg.today + 'T12:00:00'); base.setDate(base.getDate() - ((base.getDay() + 6) % 7) + weekOffset * 7);
  return [...Array(7)].map((_, i) => { const d = new Date(base); d.setDate(d.getDate() + i); return isoD(d); });
}
const spanLabel = (days) => timeSpan === 'month' ? new Date(days[0] + 'T12:00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  : weekOffset === 0 ? 'This week' : 'Week of ' + dname(days[0]);
const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
// V0.13.2: managers get Me / Team at the top. Me is their own schedule and hours; Team is everyone (who is in, shifts, hours to answer).
let timeWho = localStorage.getItem('sadina_timewho') === 'team' ? 'team' : 'me';
async function renderTime() {
  if (can.review() && timeWho === 'team') {
    $('#view').innerHTML = `<div class="tabs whoseg">${[['me', 'Me'], ['team', esc(me.org || 'Team')]].map(([k, l]) => `<button data-who="${k}" class="${timeWho === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="teamsec"></div>`;
    wireWho(); return drawTeam();
  }
  const days = spanDays();
  let m, ev = [];
  try { [m, ev] = await Promise.all([api(`/clock/mine?from=${days[0]}&to=${days[days.length - 1]}`), api('/entries?kind=event')]); } catch (e) { return toast(e.message); }
  if (tab !== 'time') return;
  const sched = timeView === 'schedule';
  // V0.13.2: no page title (the switch says it), and the switch is as big as the clock bar
  $('#view').innerHTML = `${can.review() ? `<div class="tabs whoseg">${[['me', 'Me'], ['team', esc(me.org || 'Team')]].map(([k, l]) => `<button data-who="${k}" class="${timeWho === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
    <div class="seg big cointabs" role="tablist">${coinTab('schedule', calendarCoin(), 'Schedule', sched, 'data-tv')}${coinTab('timesheet', clockCoin(), 'Timesheet', !sched, 'data-tv')}</div>
    <div id="clockbar" class="clockbar big"></div><div id="workask"></div>
    <div class="spanbar"><b>${esc(spanLabel(days))}</b>
      <span class="tabs mini"><button data-span="week" class="${timeSpan === 'week' ? 'on' : ''}">Week</button><button data-span="month" class="${timeSpan === 'month' ? 'on' : ''}">Month</button></span></div>
    ${sched ? scheduleView(m, ev, days) : timesheetView(m)}
    ${arrowNav('pw', 'nw', spanLabel(days), { what: timeSpan })}`;
  wireWho();
  document.querySelectorAll('[data-tv]').forEach(b => b.onclick = () => { timeView = b.dataset.tv; localStorage.setItem('sadina_timeview', timeView); timeEdit = null; renderTime(); });
  document.querySelectorAll('[data-span]').forEach(b => b.onclick = () => { timeSpan = b.dataset.span; localStorage.setItem('sadina_timespan', timeSpan); weekOffset = 0; monthOffset = 0; monthDay = null; renderTime(); });
  $('#pw').onclick = () => { if (timeSpan === 'month') monthOffset--; else weekOffset--; monthDay = null; renderTime(); };
  $('#nw').onclick = () => { if (timeSpan === 'month') monthOffset++; else weekOffset++; monthDay = null; renderTime(); };
  if (sched) wireSchedule(m, ev); else wireTimesheet(m);
  wireTimeEdit();
  loadClock(); drawWorkAsk();
}
function wireWho() { document.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { timeWho = b.dataset.who; localStorage.setItem('sadina_timewho', timeWho); timeEdit = null; fixing = null; renderTime(); }); }
// V0.20.3 (review 0.20.2): a pencil and a bin on the right of each shift, like everywhere else in SaDina
const shiftActs = (id, attr = 'shift') => `<span class="sacts"><button class="sact" data-${attr}="${esc(id)}" aria-label="Change this shift">${PENCIL_SVG}</button><button class="sact bin" data-${attr}del="${esc(id)}" aria-label="Take this shift off">${BIN_SVG}</button></span>`;
const PENCIL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M14 6l4 4"/></svg>';
const BIN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>';
const evLine = (x) => x.category === 'Shift'
  ? `<div class="wev shift"><span class="stime"><b>${esc(x.start || '')}${x.end ? '–' + esc(x.end) : ''}</b> Shift${x.plan ? `<span class="splan">${esc(x.plan)}</span>` : ''}</span>${shiftActs(x.id)}</div>`
  : `<div class="wev ${x.category === 'To-do' ? 'todo' : ''}"><b>${esc(x.start || '')}${x.end ? '–' + esc(x.end) : ''}</b> ${esc(x.title)}${x.category === 'To-do' ? ' ★' : ''}</div>`;
const short = (t) => { if (!t) return ''; const h = +t.slice(0, 2), m = t.slice(3); return `${h % 12 || 12}${m === '00' ? '' : ':' + m}${h < 12 ? 'a' : 'p'}`; };   // 13:00 → 1p, 21:30 → 9:30p (fits a calendar square)
function scheduleView(m, ev, days) {
  const wk = ev.filter(e => e.ownerId === me.id && days.includes(e.date)).sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')));
  const hrs = wk.filter(e => e.category === 'Shift').reduce((n, e) => n + (e.start && e.end ? mins(e.end) - mins(e.start) : 0), 0);
  let body;
  if (timeSpan === 'month') {
    // A calendar: up to two things a day, then "+3 more". Tap a day to see all of it (and add a shift on that day).
    const lead = (new Date(days[0] + 'T12:00:00').getDay() + 6) % 7;
    const cell = (d) => { const e = wk.filter(x => x.date === d), show = e.slice(0, 2);
      return `<button class="mcell ${d === cfg.today ? 'today' : ''} ${d === monthDay ? 'sel' : ''}" data-mday="${d}" aria-label="${esc(dname(d))}, ${e.length} item${e.length === 1 ? '' : 's'}"><span class="mnum">${+d.slice(8)}</span>${show.map(x => `<span class="mev ${x.category === 'Shift' ? 'shift' : x.category === 'To-do' ? 'todo' : ''}">${x.category === 'Shift' ? `${short(x.start)}–${short(x.end)}` : esc(x.title)}</span>`).join('')}${e.length > 2 ? `<span class="mmore">+${e.length - 2} more</span>` : ''}</button>`; };
    const sel = monthDay && days.includes(monthDay) ? wk.filter(x => x.date === monthDay) : null;
    body = `<div class="mgrid">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(l => `<span class="mhead">${l}</span>`).join('')}${'<span></span>'.repeat(lead)}${days.map(cell).join('')}</div>
      ${sel ? `<div class="wday today" style="margin-top:8px"><span class="wd">${esc(dname(monthDay))}</span><div>${sel.map(evLine).join('') || '<span class="mute">–</span>'}</div></div>` : ''}`;
  } else body = days.map(d => { const e = wk.filter(x => x.date === d), sh = e.some(x => x.category === 'Shift');
    // V0.21.4: copy your own day, like on a staff member's page
    return `<div class="wday ${d === cfg.today ? 'today' : ''}"><span class="wd">${esc(dname(d))}${sh ? `<button class="cpbtn" data-mycp="${d}" aria-label="Copy ${esc(dname(d))}">⧉ Copy</button>` : ''}</span><div>${e.map(evLine).join('') || '<span class="mute">–</span>'}</div></div>
      ${myCopyDay === d ? `<div class="copyday"><b>Copy ${esc(dname(d))} to</b><div class="chips">${[...Array(7)].map((_, i) => { const t = isoAdd(d, i + 1); return `<button class="chip" data-mycpd="${t}">${esc(new Date(t + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }))}</button>`; }).join('')}</div>
        <div class="row"><button class="btn sm" data-mycpgo disabled>Copy</button><button class="btn alt sm" data-mycpx>Cancel</button></div></div>` : ''}`; }).join('');
  return `<div class="card">${body}
      <div class="item" style="cursor:default;border-top:1px solid var(--line);margin-top:6px;padding-top:8px"><span>Shifts</span><b>${hhmm(hrs)}</b></div></div>
    ${timeSpan === 'week' && wk.some(e => e.category === 'Shift') ? `<div class="copybar"><b>Copy this week to</b><div class="chips">${[[1, 'Next week'], [2, 'Next 2 weeks'], [4, 'Next 4 weeks'], [8, 'Next 8 weeks']].map(([n, l]) => `<button class="chip" data-mycpw="${n}" data-from="${days[0]}">${l}</button>`).join('')}</div>${can.review() && ['ceo', 'admin'].includes(me.role) ? '' : '<div class="mute">Your manager confirms the copied shifts.</div>'}</div>` : ''}
    ${timeEdit?.what === 'shift' ? '' : `<button class="btn" id="add-shift" style="width:100%">＋ Add shift${monthDay && timeSpan === 'month' ? ' on ' + esc(dname(monthDay)) : ''}</button>`}
    ${timeEdit?.what === 'shift' ? timeEditor() : ''}
    ${pageShare('share-sched', 'Schedule')}`;
}
let tsMeOpen = null;   // V0.18 (review 15): the day opened on your own Timesheet
let tsCopyDay = null;   // V0.22 (review 0.22): the day of your own Timesheet being copied
// V0.22 (review 0.22): the Timesheet works like the Schedule. Every day of the week shows; a blank day has ＋ Add; hours you put in or copy
// show as real times with ⏳ until your manager ticks them (✓). Copy a day to other days, or the whole week to another week.
function timesheetView(m) {
  const wait = (a) => a && a.status === 'open', tick = (a) => a && a.status === 'accepted';
  const rows = [...m.past].sort((x, y) => x.day.localeCompare(y.day));
  const has = (d) => (d.firstIn && d.lastOut) || wait(d.ask);
  const span = (a, b) => Math.max(0, mins(b) - mins(a));
  const timesCell = (d) => wait(d.ask) ? `<b class="tswait">${esc(d.ask.start)}–${esc(d.ask.end)}</b> <span class="tsst" title="Waiting for your manager">⏳</span>`
    : d.firstIn ? `<b>${esc(d.firstIn)}–${esc(d.lastOut || (d.day === m.today ? 'now' : '…'))}</b>${tick(d.ask) ? ' <span class="tsst ok" title="Ticked by your manager">✓</span>' : ''}`
    : `<button class="tsadd" data-hours="${d.day}">＋ Add</button>`;
  const workedCell = (d) => wait(d.ask) ? `<span class="mute">${esc(hhmm(span(d.ask.start, d.ask.end)))}</span>` : d.firstIn ? `<b>${esc(d.worked || '')}</b>` : '<span class="mute">–</span>';
  const others = (day) => { const out = []; for (let i = -7; i <= 7; i++) { const t = isoAdd(day, i); if (i && t <= cfg.today) out.push(t); } return out; };
  const copyRow = (d) => tsCopyDay !== d.day ? '' : `<tr><td colspan="4"><div class="copyday"><b>Copy ${esc(dname(d.day))} (${esc(wait(d.ask) ? d.ask.start + '–' + d.ask.end : d.firstIn + '–' + d.lastOut)}) to</b>
      <div class="chips">${others(d.day).map(t => `<button class="chip" data-tscpd="${t}">${esc(new Date(t + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }))}</button>`).join('')}</div>
      <div class="row"><button class="btn sm" data-tscpgo disabled>Copy</button><button class="btn alt sm" data-tscpx>Cancel</button></div>${selfFix() ? '' : '<div class="mute">Your manager ticks the copied hours.</div>'}</div></td></tr>`;
  const rowsHtml = rows.map(d => `<tr class="tap ${wait(d.ask) ? 'waiting' : ''}" data-tsme="${d.day}"><td>${esc(dname(d.day))}</td><td>${timesCell(d)}</td><td class="n">${workedCell(d)}</td>
      <td class="n tsacts">${has(d) ? `<button class="tbtn" data-tscp="${d.day}" aria-label="Copy ${esc(dname(d.day))}">⧉</button>` : ''}<button class="tbtn" data-hours="${d.day}" aria-label="Add or change hours on ${esc(dname(d.day))}">✎</button></td></tr>
      ${tsMeOpen === d.day ? `<tr><td colspan="4">${dayDetailHtml(d)}</td></tr>` : ''}${copyRow(d)}
      ${cfg.noVat && (d.shift?.plan || (has(d) && !d.notes.length)) ? `<tr><td colspan="4">${d.shift?.plan ? `<div class="mute tsnote">Planned: ${esc(d.shift.plan)}</div>` : ''}${has(d) && !d.notes.length ? `<button class="btn alt sm" data-didwork="${d.day}">＋ What did you work on?</button>` : ''}</td></tr>` : ''}
      ${d.notes.length || d.changed.length || d.ask?.status === 'declined' ? `<tr><td colspan="4">${d.notes.length ? `<div class="mute tsnote">${esc(d.notes.map(n => n.text).join(' / '))}</div>` : ''}${d.changed.map(c => `<div class="mute tsnote">✎ ${esc(c)}</div>`).join('')}${d.ask?.status === 'declined' ? `<div class="mute tsnote">✕ ${esc(d.ask.decidedBy || 'A manager')} said no to ${esc(d.ask.start)}–${esc(d.ask.end)}.</div>` : ''}</td></tr>` : ''}`).join('');
  const days = spanDays(), wk0 = days[0];
  const weekChips = timeSpan === 'week' && rows.some(has) ? [-2, -1, 1, 2].map(k => isoAdd(wk0, 7 * k)).filter(t => t <= cfg.today) : [];
  return `${timeEdit?.what === 'hours' ? '' : `<button class="btn tsbig" id="add-hours">＋ Put in my hours</button>
      <div class="mute tshelp">Forgot to clock in? Put in your start and finish times${selfFix() ? '' : ', and your manager ticks them'}.</div>`}
    ${timeEdit?.what === 'hours' ? timeEditor() : ''}
    <div class="card"><b>My hours</b>
      ${rows.length ? `<table class="ts">${rowsHtml}
        <tr class="tot"><td colspan="2">Total</td><td class="n"><b>${esc(m.totalWorked)}</b></td><td></td></tr>
        ${m.waiting ? `<tr><td colspan="2" class="mute">⏳ Waiting for a tick</td><td class="n mute">${esc(m.waiting)}</td><td></td></tr>` : ''}</table>
        <div class="mute tsnote" style="margin-top:6px">⧉ copies a day · ⏳ waiting for your manager · ✓ ticked</div>` : '<p class="mute">No days yet.</p>'}</div>
    ${weekChips.length ? `<div class="copybar"><b>Copy this week's hours to</b><div class="chips">${weekChips.map(t => `<button class="chip" data-tscpw="${t}">Week of ${esc(new Date(t + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</button>`).join('')}</div><div class="mute">Days you clocked in on, and days still to come, are left as they are.${selfFix() ? '' : ' Your manager ticks the copied hours.'}</div></div>` : ''}
    ${pageShare('share-ts', 'Timesheet')}`;
}
// One editor for both: say it, type it ("Saturday 8 to 4"), or fill in the boxes. The words only fill the boxes; Save does the rest.
function timeEditor() {
  const t = timeEdit, hours = t.what === 'hours';
  return `<div class="card editbox" id="time-edit"><b style="font-size:calc(18px*var(--fs,1))">${hours ? 'Add or change hours' : t.id ? 'Change this shift' : 'Add a shift'}</b>
    <div class="notebox" style="min-height:70px;margin-top:8px"><textarea id="tw" rows="2" placeholder="${isText() ? 'Type the day and the times' : 'Tap the mic and say it, or type'}">${esc(t.words || '')}</textarea></div>
    <div class="cap-row ${isText() ? 'one' : 'two'} small">${isText() ? '' : `<button id="tw-mic" class="bigbtn mic small" aria-label="Talk"><span class="disc">${micCoin()}</span></button>`}
      <button id="tw-kb" class="bigbtn sun small" aria-label="Type"><span class="disc">${keyboardCoin()}</span></button></div>
    <div class="mute" id="tw-hint" style="text-align:center;min-height:1.2em"></div>
    ${t.plan ? `<div class="dayset"><div class="mute">${t.plan.length} things on ${esc(dname(t.plan[0].date))}. Tap one to leave it out.</div>
      <div class="planlist">${t.plan.map((x, k) => `<button class="planitem ${x.off ? '' : 'on'}" data-pl="${k}"><b>${esc(short(x.start))}–${esc(short(x.end))}</b><span>${esc(x.title)}</span><span class="gtick">${x.off ? '' : '✓'}</span></button>`).join('')}</div></div>`
    : t.days ? `<div class="dayset">${t.note ? `<div class="dwarn">${esc(t.note)}</div>` : ''}<div class="mute">${t.days.length} days, ${esc(dname(t.days[0]))} to ${esc(dname(t.days[t.days.length - 1]))}. Tap a day to leave it out.</div><div class="chips">${t.days.map(d => `<button class="chip ${t.off?.includes(d) ? '' : 'on'}" data-dset="${d}">${esc(dname(d))}</button>`).join('')}</div></div>`
      : `<div class="row"><div><label>${hours ? 'Day' : 'Date'}</label><input id="te-date" type="date" value="${esc(t.date || cfg.today)}" ${hours ? `max="${esc(cfg.today)}"` : ''}></div></div>`}
    ${t.plan ? '' : `<div class="row"><div><label>${hours ? 'Started' : 'Start'}</label><input id="te-start" type="time" value="${esc(t.start || '08:00')}"></div><div><label>${hours ? 'Finished' : 'End'}</label><input id="te-end" type="time" value="${esc(t.end || '16:00')}"></div></div>`}
    ${!hours && !t.plan && cfg.noVat ? `<label>What will you be working on? (you can leave it blank)</label><textarea id="te-plan" rows="2" maxlength="300" placeholder="For example: planting at the nursery">${esc(t.work || '')}</textarea>` : ''}
    ${hours ? `<label>Why? (for your manager)</label><input id="te-note" value="${esc(t.note || '')}" placeholder="Forgot to clock out">` : ''}
    <div class="row" style="margin-top:10px"><button class="btn" id="te-save">${hours ? (selfFix() ? 'Save my hours' : 'Send to my manager') : t.plan ? `Save ${t.plan.filter(x => !x.off).length} to the schedule` : t.days ? `Save ${t.days.length - (t.off?.length || 0)} shifts` : 'Save shift'}</button><button class="btn alt" id="te-cancel">Cancel</button></div>
    ${!hours && t.id && t.date ? `<div class="copyday"><b>Copy ${esc(dname(t.date))} to</b><div class="chips">${[...Array(7)].map((_, i) => { const d = isoAdd(t.date, i + 1); return `<button class="chip" data-mycpd="${d}">${esc(new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }))}</button>`; }).join('')}</div>
      <button class="btn alt sm" data-mycpgo disabled>Copy</button>${can.review() && ['ceo', 'admin'].includes(me.role) ? '' : '<div class="mute">Your manager confirms the copied shifts.</div>'}</div>` : ''}
</div>`;   // V0.21.5: copy this day from the pencil too, as on a staff member's page
}
const selfFix = () => me.perms?.overrideClock && ['ceo', 'admin'].includes(me.role);   // the admin and C-suite can change their own times; a manager asks someone else
let myCopyDay = null;   // V0.21.4: the day of your own Schedule being copied
function wireMyCopy() {
  const picks = new Set(), go = document.querySelector('[data-mycpgo]'), done = (r) => toast(`✓ ${r.added} shift${r.added === 1 ? '' : 's'} added${r.replaced ? `, ${r.replaced} replaced` : ''}`);
  document.querySelectorAll('[data-mycp]').forEach(b => b.onclick = (e) => { e.stopPropagation(); myCopyDay = myCopyDay === b.dataset.mycp ? null : b.dataset.mycp; renderTime(); });
  document.querySelectorAll('[data-mycpd]').forEach(c => c.onclick = () => { const d = c.dataset.mycpd; picks.has(d) ? picks.delete(d) : picks.add(d); c.classList.toggle('on', picks.has(d)); if (go) { go.disabled = !picks.size; go.textContent = picks.size ? `Copy to ${picks.size} day${picks.size === 1 ? '' : 's'}` : 'Copy'; } });
  document.querySelector('[data-mycpx]')?.addEventListener('click', () => { myCopyDay = null; renderTime(); });
  go?.addEventListener('click', async () => { try { const r = await api('/shifts/copy', { method: 'POST', json: { source: 'day', date: myCopyDay || timeEdit?.date, targets: [...picks] } }); done(r); myCopyDay = null; timeEdit = null; renderTime(); } catch (e) { toast(e.message); } });
  document.querySelectorAll('[data-mycpw]').forEach(b => b.onclick = async () => {
    const n = +b.dataset.mycpw, from = b.dataset.from; if (!confirm(`Copy your shifts for this week to the ${n === 1 ? 'next week' : `next ${n} weeks`}? Shifts already on those days are replaced.`)) return;
    try { const r = await withBusy('Copying shifts', () => api('/shifts/copy', { method: 'POST', json: { source: 'week', date: from, targets: [...Array(n)].map((_, k) => isoAdd(from, 7 * (k + 1))) } })); done(r); renderTime(); } catch (e) { toast(e.message); }
  });
}
function wireSchedule(m, ev) {
  wireMyCopy();
  $('#add-shift')?.addEventListener('click', () => { timeEdit = { what: 'shift', date: (timeSpan === 'month' && monthDay) || cfg.today }; renderTime(); });
  document.querySelectorAll('[data-mday]').forEach(b => b.onclick = () => { monthDay = monthDay === b.dataset.mday ? null : b.dataset.mday; renderTime(); });
  document.querySelectorAll('[data-shift]').forEach(b => b.onclick = () => { const e = ev.find(x => x.id === b.dataset.shift); timeEdit = { what: 'shift', id: e.id, date: e.date, start: e.start, end: e.end, work: e.plan || '' }; myCopyDay = null; renderTime(); });
  document.querySelectorAll('[data-shiftdel]').forEach(b => b.onclick = async () => { const e = ev.find(x => x.id === b.dataset.shiftdel); if (!e || !confirm(`Take off the shift on ${dname(e.date)}, ${e.start}–${e.end}?`)) return;
    try { await api('/shifts/' + e.id, { method: 'DELETE' }); toast('Shift taken off'); if (timeEdit?.id === e.id) timeEdit = null; } catch (err) { toast(err.message); } renderTime(); });
  const d = spanDays(); $('#share-sched').onclick = () => pageFile(`/export/time?only=schedule&from=${d[0]}&to=${d[d.length - 1]}`, 'Getting your schedule ready');
}
function wireTimesheet(m) {
  document.querySelectorAll('[data-didwork]').forEach(b => b.onclick = () => { timeEdit = null; workAsk = { day: b.dataset.didwork }; workPlan = null; drawWorkAsk(); });   // V0.22.4
  $('#add-hours')?.addEventListener('click', () => { timeEdit = { what: 'hours', date: cfg.today }; tsCopyDay = null; renderTime(); });
  document.querySelectorAll('[data-tsme]').forEach(r => r.onclick = (e) => { if (e.target.closest('[data-hours],[data-tscp]')) return; tsMeOpen = tsMeOpen === r.dataset.tsme ? null : r.dataset.tsme; renderTime(); });
  document.querySelectorAll('[data-hours]').forEach(b => b.onclick = (e) => { e.stopPropagation(); const d = m.past.find(x => x.day === b.dataset.hours) || { day: b.dataset.hours };
    const a = d.ask?.status === 'open' ? d.ask : null; timeEdit = { what: 'hours', date: d.day, start: a?.start || d.firstIn || '08:00', end: a?.end || d.lastOut || '16:00' }; tsCopyDay = null; renderTime(); });
  document.querySelectorAll('[data-tscp]').forEach(b => b.onclick = (e) => { e.stopPropagation(); tsCopyDay = tsCopyDay === b.dataset.tscp ? null : b.dataset.tscp; timeEdit = null; renderTime(); });
  const picks = new Set(), go = document.querySelector('[data-tscpgo]');
  const told = (r) => { const sk = r.skipped || [], why = { 'not yet': 'still to come', clocked: 'already clocked', 'signed off': 'signed off' };
    const left = Object.entries(sk.reduce((o, x) => { o[x.why] = (o[x.why] || 0) + 1; return o; }, {})).map(([k, n]) => `${n} ${why[k] || k}`).join(', ');
    toast(`✓ Hours copied to ${r.added} day${r.added === 1 ? '' : 's'}${r.saved ? '' : ', waiting for a tick'}${left ? ` (left alone: ${left})` : ''}`); };
  document.querySelectorAll('[data-tscpd]').forEach(c => c.onclick = () => { const d = c.dataset.tscpd; picks.has(d) ? picks.delete(d) : picks.add(d); c.classList.toggle('on', picks.has(d)); if (go) { go.disabled = !picks.size; go.textContent = picks.size ? `Copy to ${picks.size} day${picks.size === 1 ? '' : 's'}` : 'Copy'; } });
  document.querySelector('[data-tscpx]')?.addEventListener('click', () => { tsCopyDay = null; renderTime(); });
  go?.addEventListener('click', async () => { try { told(await withBusy('Copying hours', () => api('/time/requests/copy', { method: 'POST', json: { source: 'day', date: tsCopyDay, targets: [...picks] } }))); tsCopyDay = null; renderTime(); } catch (e) { toast(e.message); } });
  document.querySelectorAll('[data-tscpw]').forEach(b => b.onclick = async () => {
    const from = spanDays()[0], to = b.dataset.tscpw; if (!confirm(`Copy this week's hours to the week of ${dname(to)}? Hours waiting there are replaced.`)) return;
    try { told(await withBusy('Copying hours', () => api('/time/requests/copy', { method: 'POST', json: { source: 'week', date: from, targets: [to] } }))); renderTime(); } catch (e) { toast(e.message); }
  });
  const d = spanDays(); $('#share-ts').onclick = () => pageFile(`/export/time?only=timesheet&from=${d[0]}&to=${d[d.length - 1]}`, 'Getting your timesheet ready');
}
function wireTimeEdit() {
  if (!timeEdit) return;
  const t = timeEdit, hint = (x) => { const h = $('#tw-hint'); if (h) h.textContent = x; };
  $('#time-edit').scrollIntoView({ block: 'center', behavior: 'smooth' });
  $('#tw').oninput = (e) => { t.words = e.target.value; };
  const keep = () => { if ($('#te-date')) t.date = $('#te-date').value; if ($('#te-start')) { t.start = $('#te-start').value; t.end = $('#te-end').value; } if ($('#te-note')) t.note = $('#te-note').value; if ($('#te-plan')) t.work = $('#te-plan').value; };
  ['#te-date', '#te-start', '#te-end', '#te-note', '#te-plan'].forEach(k => $(k)?.addEventListener('change', keep));
  const fill = (r) => {
    if (r.transcript) { t.words = r.transcript; $('#tw').value = r.transcript; }
    if (r.voiceId) t.voiceId = r.voiceId;
    // V0.14: several things at several times come back as a list to check, then one Save for all of them
    if (r.plan && t.what === 'shift' && !t.id) { Object.assign(t, { plan: r.plan.map(x => ({ ...x, off: false })), planId: crypto.randomUUID(), days: null }); renderTime();
      return setTimeout(() => { const h = $('#tw-hint'); if (h) h.textContent = `✓ ${r.plan.length} things to do. Check them, then tap Save.`; }, 300); }
    // V0.13.2: "every weekday in December, 9 to 2" comes back as a list of days to check, then one Save for all of them
    if (r.many && t.what === 'shift' && !t.id) { keep(); Object.assign(t, { days: r.days, off: [], date: r.days[0], note: r.note || null }); if (r.start) t.start = r.start; if (r.end) t.end = r.end; renderTime();
      return setTimeout(() => { const h = $('#tw-hint'); if (h) h.textContent = r.found ? `✓ ${r.days.length} days, ${t.start} to ${t.end}. Check them, then tap Save.` : `✓ ${r.days.length} days. Put in the times, then tap Save.`; }, 300); }
    if (r.date && $('#te-date')) { $('#te-date').value = r.date; } if (r.start) $('#te-start').value = r.start; if (r.end) $('#te-end').value = r.end; keep();
    hint(r.found ? `✓ ${dname(t.date)}, ${t.start} to ${t.end}. Check it, then tap ${t.what === 'hours' ? (selfFix() ? 'Save' : 'Send') : 'Save'}.` : 'I could not find two times in that. Try "8 to 4", or fill in the boxes.');
  };
  const parse = async (body) => { try { fill(await withBusy('Reading the times', () => api('/time/parse', { method: 'POST', ...body }))); } catch (e) { toast(e.message); } };
  $('#tw-kb').onclick = () => { const el = $('#tw'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); };
  // V0.20.3: no sand dollar. Typed words fill the boxes on Return, or when you leave the box; the mic fills them by itself.
  let lastRead = (t.words || '').trim();
  const readTyped = () => { const w = $('#tw').value.trim(); if (!w || w === lastRead) return; lastRead = w; parse({ json: { text: w, for: t.what, lang: curLang() } }); };
  $('#tw').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); readTyped(); } });
  $('#tw').addEventListener('blur', readTyped);
  $('#tw-mic')?.addEventListener('click', async () => {
    const b = $('#tw-mic');
    if (twRec) { const r = twRec; twRec = null; b.classList.remove('rec'); return r(); }
    if (!cfg.providers.stt.configured) { hint('Tap the box and use the 🎤 on your keyboard, then tap the sand dollar.'); return $('#tw').focus(); }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [], mr = newRecorder(stream);
      mr.ondataavailable = e => e.data.size && chunks.push(e.data); mr.start(1000); b.classList.add('rec'); hint('Listening… tap the mic again when you finish');
      twRec = () => new Promise(res => { mr.onstop = async () => {
        stream.getTracks().forEach(x => x.stop()); hint('');
        const blob = recBlob(chunks, mr); if (tooShort(blob)) return res();
        const fd = new FormData(); fd.append('audio', blob, 'time'); fd.append('lang', curLang()); fd.append('for', t.what);
        if (cfg.providers.stt.provider === 'mock' && window.__mockTranscript) fd.append('mockTranscript', window.__mockTranscript);
        await parse({ body: fd }); res();
      }; mr.stop(); });
    } catch { toast('Allow the microphone'); }
  });
  $('#te-cancel').onclick = () => { timeEdit = null; renderTime(); };
  document.querySelectorAll('[data-pl]').forEach(b => b.onclick = () => { const x = t.plan[+b.dataset.pl]; x.off = !x.off; renderTime(); });
  document.querySelectorAll('[data-dset]').forEach(b => b.onclick = () => { keep(); const d = b.dataset.dset; t.off = t.off.includes(d) ? t.off.filter(x => x !== d) : [...t.off, d]; renderTime(); });
  $('#te-save').onclick = async () => {
    keep();
    if (t.plan) {
      const items = t.plan.filter(x => !x.off).map(({ off, ...x }) => x); if (!items.length) return toast('Pick at least one');
      try { const r = await withBusy(`Adding ${items.length} to your schedule`, () => api('/schedule/plan', { method: 'POST', json: { items, clientId: t.planId, voiceId: t.voiceId || null } }));
        toast(`✓ ${r.added} added to ${dname(items[0].date)}`); if (!spanDays().includes(items[0].date)) { const d0 = new Date(items[0].date + 'T12:00:00'), t0 = new Date(cfg.today + 'T12:00:00'); const mon = (d) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }; if (timeSpan === 'week') weekOffset = Math.round((mon(d0) - mon(t0)) / (7 * 86400000)); else monthOffset = (d0.getFullYear() - t0.getFullYear()) * 12 + d0.getMonth() - t0.getMonth(); }
        timeEdit = null; renderTime(); } catch (e) { toast(e.message); }
      return;
    }
    if (!t.date || !t.start || !t.end) return toast('Fill in the day and both times');
    try {
      if (t.what === 'shift' && t.days) {
        const days = t.days.filter(d => !t.off.includes(d)); if (!days.length) return toast('Pick at least one day');
        const r = await withBusy(`Adding ${days.length} shifts`, () => api('/shifts/bulk', { method: 'POST', json: { days, start: t.start, end: t.end, plan: t.work || '' } }));
        toast(`✓ ${r.added} shift${r.added === 1 ? '' : 's'} added${r.skipped ? ` (${r.skipped} already there)` : ''}`);
        if (timeSpan === 'week' && !spanDays().includes(days[0])) { timeSpan = 'month'; localStorage.setItem('sadina_timespan', 'month'); }
        if (timeSpan === 'month') { const t0 = new Date(cfg.today + 'T12:00:00'), d0 = new Date(days[0] + 'T12:00:00'); monthOffset = (d0.getFullYear() - t0.getFullYear()) * 12 + d0.getMonth() - t0.getMonth(); }
      } else if (t.what === 'shift') {
        await api(t.id ? '/shifts/' + t.id : '/shifts', { method: t.id ? 'PATCH' : 'POST', json: { date: t.date, start: t.start, end: t.end, ...(cfg.noVat ? { plan: t.work || '' } : {}) } });
        toast(t.id ? 'Shift changed' : `Shift added: ${dname(t.date)} ${t.start}–${t.end}`);
      } else {
        const r = await api('/time/requests', { method: 'POST', json: { day: t.date, start: t.start, end: t.end, note: t.note || '', voiceId: t.voiceId || null } });
        if (selfFix()) { await api(`/time/requests/${r.id}/decide`, { method: 'POST', json: { accept: true } }); toast('Hours saved'); }
        else toast('Sent to your manager. You will be told when they answer.');
        if (cfg.noVat) workAsk = { day: t.date };   // V0.22.4: then ask what they worked on
      }
      timeEdit = null; renderTime();
    } catch (e) { toast(e.message); }
  };
}
// After finishing for the day: "What did you do with the time?" Typed or spoken, saved with the timesheet.
let workRec = null, workTypes = null, workType = '';   // V0.21.3: the type of work, picked from the organisation's list
// V0.22.4 (Matanataki): if the schedule says what the day was for, ask that first: "Yes, I worked on that" or "Something different".
let workPlan = null;
function drawWorkAsk() {
  const el = $('#workask'); if (!el) return;
  if (!workAsk) { el.innerHTML = ''; workType = ''; workPlan = null; return; }
  const day = (typeof workAsk === 'object' && workAsk.day) || cfg.today, onDay = day === cfg.today ? '' : ` on ${dname(day)}`;
  if (cfg.noVat && !workAsk.placeFor) {
    if (workPlan?.day !== day) { workPlan = { day, text: null }; const mine = workPlan; api('/clock/plan?day=' + day).then(r => { mine.text = r.plan; }).catch(() => { mine.text = ''; }).then(() => { if (workPlan === mine) { drawWorkAsk(); if (onDay) $('#workask')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }); }
    if (workPlan.text === null) { el.innerHTML = ''; return; }
    if (workPlan.text && !workPlan.other) {
      const q = `Did you work on what was planned${onDay}?`;
      el.innerHTML = `<div class="ask"><div class="q"><span>${esc(q)}</span>${isText() ? '' : `<button class="hear" id="wp-hear" aria-label="Hear the question">${speakerCoin()}</button>`}</div>
        <div class="wplan">${esc(workPlan.text)}</div>
        <button class="btn" id="wp-yes" style="width:100%;margin-top:8px">✓ Yes, I worked on that</button><button class="btn alt" id="wp-other" style="width:100%;margin-top:6px">Something different</button><button class="forgot" id="wp-skip">Skip</button></div>`;
      $('#wp-hear')?.addEventListener('click', () => speak(`${q} ${workPlan.text}`, true));
      $('#wp-other').onclick = () => { workPlan.other = true; drawWorkAsk(); };
      $('#wp-skip').onclick = () => { workAsk = false; drawWorkAsk(); };
      $('#wp-yes').onclick = async () => { $('#wp-yes').disabled = true; try { await api('/clock/note', { method: 'POST', json: { planned: true, day } }); workAsk = false; workPlan = null; toast('✓ Saved with your timesheet'); renderTime(); } catch (e) { toast(e.message); if ($('#wp-yes')) $('#wp-yes').disabled = false; } };
      return;
    }
  }
  if (!workTypes) { workTypes = []; api('/worktypes').then(r => { workTypes = r.types; drawWorkAsk(); }).catch(() => {}); }
  // V0.20.1 (review 0.20): "Tell me about your shift"; then "Where were you working?" if the place was not in it
  const placeFor = typeof workAsk === 'object' ? workAsk.placeFor : null, qn = placeFor ? 'Where were you working?' : `Tell me about your shift${onDay}`;
  el.innerHTML = `<div class="ask"><div class="q"><span>${qn}</span>${isText() ? '' : `<button class="hear" id="wa-hear" aria-label="Hear the question">${speakerCoin()}</button>`}</div>
    ${placeFor ? '' : `<div class="mute">Type of work, where you worked and what you did.</div>${workTypes?.length ? `<div class="chips wtchips" style="margin:6px 0">${workTypes.map(t => `<button class="chip ${t === workType ? 'on' : ''}" data-wt="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}`}
    <div class="notebox" style="min-height:${placeFor ? 56 : 96}px"><textarea id="wa-text" placeholder="${placeFor ? 'For example: the kitchen' : isText() ? 'Type a line or two' : 'Tap the mic and say it, or type'}"></textarea></div>
    <div class="row" style="margin-top:8px;align-items:center">${isText() ? '' : `<button class="bigbtn mic small" id="wa-mic" aria-label="Talk"><span class="disc">${micCoin()}</span></button>`}
      <button class="btn" id="wa-save">Save</button><button class="btn alt" id="wa-skip">Skip</button></div></div>`;
  $('#wa-hear')?.addEventListener('click', () => speak(qn, true));
  document.querySelectorAll('[data-wt]').forEach(b => b.onclick = () => { const keep = $('#wa-text').value; workType = workType === b.dataset.wt ? '' : b.dataset.wt; drawWorkAsk(); $('#wa-text').value = keep; });
  // after the note: ask where, or finish. With a place: saved with the note.
  const done = (r, msg) => { if (r?.askPlace && r.id) { workAsk = { placeFor: r.id }; drawWorkAsk(); return; } workAsk = false; toast(msg); renderTime(); };
  const sendPlace = async (body) => { const r = await api(`/clock/note/${encodeURIComponent(placeFor)}/place`, { method: 'POST', ...body });
    if (!r.ok) return toast('Say or type where you worked, for example "the kitchen".'); workAsk = false; toast('✓ Saved: ' + r.place); renderTime(); };
  $('#wa-skip').onclick = () => { workAsk = false; drawWorkAsk(); };
  $('#wa-save').onclick = async () => {
    const text = $('#wa-text').value.trim(); if (!text) return toast(placeFor ? 'Say or type where you worked' : 'Say or type what you worked on');
    try { if (placeFor) return await sendPlace({ json: { text, lang: curLang() } }); const r = await api('/clock/note', { method: 'POST', json: { text, lang: curLang(), type: workType, day } }); done(r, `✓ Saved${r.type ? ' as ' + r.type : ''} with your timesheet`); } catch (e) { toast(e.message); }
  };
  $('#wa-mic')?.addEventListener('click', async () => {
    const b = $('#wa-mic');
    if (cfg.providers.stt.configured) {   // record, and the server writes it down and saves it
      if (workRec) { const r = workRec; workRec = null; b.classList.remove('rec'); return r(); }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [], mr = newRecorder(stream);
        mr.ondataavailable = e => e.data.size && chunks.push(e.data); mr.start(1000); b.classList.add('rec');
        workRec = () => new Promise(res => { mr.onstop = async () => {
          stream.getTracks().forEach(t => t.stop());
          const blob = recBlob(chunks, mr); if (tooShort(blob)) return res();
          const fd = new FormData(); fd.append('audio', blob, 'work.webm'); fd.append('lang', curLang()); if (!placeFor) fd.append('day', day); if (!placeFor && workType) fd.append('type', workType);
          if (cfg.providers.stt.provider === 'mock' && window.__mockTranscript) fd.append('mockTranscript', window.__mockTranscript);
          try { if (placeFor) await withBusy('Writing it down', () => sendPlace({ body: fd })); else { const r = await withBusy('Writing it down', () => api('/clock/note', { method: 'POST', body: fd })); done(r, '✓ Saved: ' + (r.type ? r.type + ' · ' : '') + r.text.slice(0, 60)); } } catch (e) { toast(e.message); }
          res();
        }; mr.stop(); });
      } catch { toast('Allow the microphone'); }
      return;
    }
    if (!SR) return toast('Tap the box and use the 🎤 on your keyboard.');
    const d = new SR(); d.lang = DICTATE[curLang()] || 'en-GB'; d.interimResults = true; d.continuous = false; b.classList.add('rec');
    d.onresult = (e) => { $('#wa-text').value = [...e.results].map(r => r[0].transcript).join(' '); };
    d.onend = () => b.classList.remove('rec'); d.onerror = () => { b.classList.remove('rec'); toast('Tap the box and use the 🎤 on your keyboard.'); };
    try { d.start(); } catch { b.classList.remove('rec'); }
  });
  speak(placeFor ? 'Where were you working?' : 'Tell me about your shift.');
}
// ---------- V1.1: team chat. "Whole team" plus one-to-one. Type, or tap the mic and talk: spoken messages are written down and can be played. ----------
let chatThread = null, chatTimer = null, chatRec = null;
const chatTime = (iso) => { const d = new Date(iso), t = new Date(); return d.toDateString() === t.toDateString() ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); };
// V0.14: groups, like WhatsApp. "New group" picks a name and people; a group shows its members at the top, with Add people and Leave.
let groupForm = null;
const threadAv = (t) => t.id === 'team' ? '<span class="av team">👥</span>' : t.group ? `<span class="av grp">${esc(initials(t.name))}</span>` : avatar(t);
async function renderChat() {
  clearInterval(chatTimer);
  if (chatThread) return renderThread();
  if (groupForm) return renderGroupForm();
  if (contactsOpen) return renderContacts();
  let r; try { r = await api('/chat/threads'); } catch (e) { return toast(e.message); }
  if (tab !== 'chat' || chatThread || groupForm || contactsOpen) return;
  chatPeople = r.contacts || r.threads.filter(t => t.id !== 'team' && !t.group);
  // V0.20.2: Archived, like WhatsApp: its own list, opened from the top of Chats
  const list = chatArchived ? (r.archived || []) : r.threads;
  // V0.14.1: like WhatsApp. "New chat" opens everyone in SaDina: tap one person to message just them, or "New group" to pick several.
  $('#view').innerHTML = backBar(chatArchived ? 'Archived chats' : 'Team chat') + (chatArchived ? `<button class="btn alt" id="c-unarch" style="width:100%;margin-bottom:8px">← Back to chats</button>` : `<div class="row chatbtns"><button class="btn newgrp" id="c-new"><span class="gcoin">${chatCoin()}</span> New chat</button><button class="btn alt newgrp" id="c-newgrp"><span class="gcoin">${groupCoin()}</span> New group</button></div>
    ${(r.archived || []).length ? `<button class="thread archrow" id="c-arch"><span class="av grp">🗄</span><span class="ttext"><b>Archived</b><span class="mute">${r.archived.length} chat${r.archived.length === 1 ? '' : 's'}</span></span>${r.archived.reduce((n, t) => n + t.unread, 0) ? `<span class="mute ttime">${r.archived.reduce((n, t) => n + t.unread, 0)} new</span>` : ''}</button>` : ''}`) + `
    ${chatArchived && !list.length ? '<div class="card mute">No archived chats.</div>' : ''}
    ${chatArchived || chatPeople.length ? '' : `<div class="card mute">Nobody else is in SaDina yet.${me.perms?.editPeople ? ' Add people in Settings (the cog), Users.' : ' Ask your manager to add them.'}</div>`}<div class="card chatlist">${list.map(t => `<div class="tswipe" data-tsw="${esc(t.id)}"><button class="tarch" data-tarch="${esc(t.id)}">${chatArchived ? '📤<span>Unarchive</span>' : '🗄<span>Archive</span>'}</button><button class="thread" data-t="${esc(t.id)}">
      ${threadAv(t)}
      <span class="ttext"><b>${esc(t.name)}${t.voice ? ' <span class="mute">🎤</span>' : ''}${t.pinned ? ' <span class="mute" title="Pinned">📌</span>' : ''}${t.muted ? ' <span class="mute" title="Muted">🔕</span>' : ''}</b><span class="mute">${t.last ? esc((t.last.kind === 'system' ? '' : t.last.mine ? 'You: ' : t.id === 'team' || t.group ? t.last.fromName.split(' ')[0] + ': ' : '') + (t.last.voiceId ? '🎤 ' : '') + t.last.text).slice(0, 70) : t.id === 'team' ? `Everyone in ${esc(r.org || 'your organisation')}` : t.group ? esc(t.members.map(m => m.name.split(' ')[0]).join(', ')) : esc([t.title, t.org && t.org !== r.org ? t.org : ''].filter(Boolean).join(' · ') || 'Send a message')}</span></span>
      ${t.unread ? `<span class="hbadge ${t.muted ? 'quiet' : ''}">${t.unread}</span>` : t.markedUnread ? '<span class="hbadge dot" aria-label="Marked unread"></span>' : t.last ? `<span class="mute ttime">${esc(chatTime(t.last.at))}</span>` : ''}</button></div>`).join('')}</div>
    ${list.length ? `<div class="mute" style="text-align:center;margin:-4px 0 8px">Swipe a chat left to ${chatArchived ? 'unarchive' : 'archive'} it.</div>` : ''}`;
  wireBack(); wireChatSwipe(list);
  $('#c-newgrp')?.addEventListener('click', () => { groupForm = { name: '', pick: [] }; renderChat(); });
  $('#c-new')?.addEventListener('click', () => { contactsOpen = { q: '' }; renderChat(); });
  $('#c-arch')?.addEventListener('click', () => { chatArchived = true; renderChat(); });
  $('#c-unarch')?.addEventListener('click', () => { chatArchived = false; renderChat(); });
  document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { if (b.closest('.tswipe')?._swiped > Date.now() - 300) return; const t = list.find(x => x.id === b.dataset.t); chatThread = { id: t.id, name: t.name, group: !!t.group, voiceName: t.voiceName }; renderChat(); });
  chatTimer = setInterval(() => tab === 'chat' && !chatThread && !groupForm && !contactsOpen && (!liveOn || Date.now() % 60000 < 15000) && renderChat(), 15000);
}
// V0.20.2: the '...' (More) menu on a chat, like WhatsApp. Everything here is for you only: nobody else's chat changes,
// and Clear and Delete only hide messages from you (the records keep them).
async function chatMore(th) {
  let r; try { r = await api('/chat/threads'); } catch (e) { return toast(e.message); }
  const t = [...r.threads, ...(r.archived || [])].find(x => x.id === th.id) || {};
  const box = $('#chatmenu'); if (!box) return;
  const items = [['pin', t.pinned ? '📌 Unpin' : '📌 Pin to top'], ['mute', t.muted ? '🔔 Unmute' : '🔕 Mute'], ['unread', '● Mark as unread'], ['archive', t.archived ? '🗄 Unarchive' : '🗄 Archive'],
    ['clear', '🧹 Clear chat'], ['size', '🔠 Text size'], ...(th.id === 'team' ? [] : [['delete', th.group ? '🗑 Leave and delete chat' : '🗑 Delete chat']])];
  box.innerHTML = `<div class="card chatmore">${items.map(([k, l]) => `<button class="item" data-cm="${k}">${l}</button>`).join('')}<button class="item mute" data-cm="close">Close</button></div>`;
  const tid = encodeURIComponent(th.id), set = (json, msg, leave) => api(`/chat/${tid}/prefs`, { method: 'POST', json }).then(() => { toast(msg); chatMenu = false; if (leave) { chatThread = null; } renderChat(); }).catch(e => toast(e.message));
  box.querySelectorAll('[data-cm]').forEach(b => b.onclick = async () => {
    const k = b.dataset.cm;
    if (k === 'close') { chatMenu = false; box.innerHTML = ''; return; }
    if (k === 'size') { box.innerHTML = `<div class="card chatmore"><b>Text size</b>${textSizeChips()}<button class="item mute" id="fs-done">Done</button></div>`; wireTextSize(box); box.querySelector('#fs-done').onclick = () => { chatMenu = false; box.innerHTML = ''; }; return; }   // V0.21.7
    if (k === 'pin') return set({ pinned: !t.pinned }, t.pinned ? 'Unpinned' : 'Pinned to the top');
    if (k === 'mute') return set({ muted: !t.muted }, t.muted ? 'Unmuted' : 'Muted. No badge for this chat.');
    if (k === 'unread') return set({ unread: true }, 'Marked as unread', true);
    if (k === 'archive') return set({ archived: !t.archived }, t.archived ? 'Back in your chats' : 'Archived. Find it under Archived at the top of Chats.', true);
    if (k === 'clear') { if (!confirm(`Clear the messages in ${th.name}? They are hidden for you only; nobody else's chat changes.`)) return;
      try { await api(`/chat/${tid}/clear`, { method: 'POST', json: {} }); toast('Chat cleared'); chatMenu = false; renderChat(); } catch (e) { toast(e.message); } return; }
    if (k === 'delete') { if (!confirm(th.group ? `Leave ${th.name} and delete the chat? You will not get its messages any more.` : `Delete your chat with ${th.name}? It is removed for you only, and comes back if they message you.`)) return;
      try { await api(`/chat/${tid}`, { method: 'DELETE' }); toast('Chat deleted'); chatMenu = false; chatThread = null; renderChat(); } catch (e) { toast(e.message); } }
  });
}
let chatPeople = [], contactsOpen = null, chatArchived = false, chatMenu = false;
// V0.14.1: New chat. Everyone in SaDina, with a search box; "New group" at the top, like WhatsApp.
async function renderContacts() {
  try { { const cr = await api('/chat/threads'); chatPeople = cr.contacts || cr.threads.filter(t => t.id !== 'team' && !t.group); } } catch (e) { return toast(e.message); }
  if (tab !== 'chat' || !contactsOpen) return;
  const draw = () => {
    const q = contactsOpen.q.trim().toLowerCase(), list = chatPeople.filter(p => !q || `${p.name} ${p.org} ${p.title}`.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    $('#contacts').innerHTML = `<button class="thread" id="ct-grp"><span class="av grp">${groupCoin()}</span><span class="ttext"><b>New group</b><span class="mute">Pick several people</span></span></button>`
      + (list.map(p => `<button class="thread" data-ct="${esc(p.id)}">${avatar(p)}<span class="ttext"><b>${esc(p.name)}${p.voice ? ' <span class="mute">🎤</span>' : ''}</b><span class="mute">${esc([p.title, p.org].filter(Boolean).join(' · ') || 'Send a message')}</span></span></button>`).join('')
        || `<p class="mute" style="padding:8px">${chatPeople.length ? 'Nobody with that name.' : 'Nobody else is in SaDina yet.'}</p>`);
    $('#ct-grp').onclick = () => { contactsOpen = null; groupForm = { name: '', pick: [] }; renderChat(); };
    document.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { const p = chatPeople.find(x => x.id === b.dataset.ct); contactsOpen = null; chatThread = { id: p.id, name: p.name, voiceName: p.voiceName }; renderChat(); });
  };
  $('#view').innerHTML = backBar('New chat') + `<input id="ct-q" type="search" placeholder="Search names" value="${esc(contactsOpen.q)}" style="margin-bottom:8px"><div class="card chatlist" id="contacts"></div>
    <button class="btn alt" id="ct-back" style="width:100%">Back to chats</button>`;
  $('#ct-q').oninput = (e) => { contactsOpen.q = e.target.value; draw(); };
  $('#ct-back').onclick = () => { contactsOpen = null; renderChat(); };
  draw();
}
// New group, or (groupForm.addTo) add people to a group: a name, then tap the people. Anyone can make one.
async function renderGroupForm() {
  const g = groupForm;
  if (!chatPeople.length) { try { { const cr = await api('/chat/threads'); chatPeople = cr.contacts || cr.threads.filter(t => t.id !== 'team' && !t.group); } } catch (e) { return toast(e.message); } }
  const list = chatPeople.filter(p => !(g.have || []).includes(p.id));
  $('#view').innerHTML = backBar(g.addTo ? `Add people to ${esc(g.groupName)}` : 'New group') + `<div class="card">
    ${g.addTo ? '' : `<label>Group name</label><input id="g-name" value="${esc(g.name)}" placeholder="Chicken team" maxlength="60">`}
    <label>${g.addTo ? 'Who to add' : 'Who is in it'} <span class="mute">(${g.pick.length} picked)</span></label>
    <div class="gpick">${list.map(p => `<button class="gperson ${g.pick.includes(p.id) ? 'on' : ''}" data-gp="${esc(p.id)}">${avatar(p)}<span>${esc(p.name)}${p.org && p.org !== me.org ? `<span class="mute"> · ${esc(p.org)}</span>` : ''}</span><span class="gtick">${g.pick.includes(p.id) ? '✓' : ''}</span></button>`).join('') || '<p class="mute">Everyone is already in it.</p>'}</div>
    <div class="row" style="margin-top:10px"><button class="btn" id="g-go">${g.addTo ? 'Add' : 'Make the group'}</button><button class="btn alt" id="g-cancel">Cancel</button></div></div>`;
  $('#g-name')?.addEventListener('input', (e) => { g.name = e.target.value; });
  document.querySelectorAll('[data-gp]').forEach(b => b.onclick = () => { const id = b.dataset.gp; g.pick = g.pick.includes(id) ? g.pick.filter(x => x !== id) : [...g.pick, id]; renderGroupForm(); });
  $('#g-cancel').onclick = () => { const back = g.addTo ? { id: g.addTo, name: g.groupName, group: true } : null; groupForm = null; chatThread = back; renderChat(); };
  $('#g-go').onclick = async () => {
    if (!g.pick.length) return toast('Tap at least one person');
    try {
      if (g.addTo) { await api(`/chat/groups/${encodeURIComponent(g.addTo)}/members`, { method: 'POST', json: { add: g.pick } }); chatThread = { id: g.addTo, name: g.groupName, group: true }; toast('Added'); }
      else { if (!g.name.trim()) return toast('Give the group a name'); const r = await api('/chat/groups', { method: 'POST', json: { name: g.name, members: g.pick } }); chatThread = { id: r.id, name: r.name, group: true }; }
      groupForm = null; renderChat();
    } catch (e) { toast(e.message); }
  };
}
async function renderThread() {
  const th = chatThread;
  let info = null;
  if (th.group) { try { info = await api('/chat/groups/' + encodeURIComponent(th.id)); th.name = info.name; } catch (e) { chatThread = null; toast(e.message); return renderChat(); } }
  $('#view').innerHTML = `<div class="chathead"><button class="btn alt sm" id="c-back" aria-label="Back to chats">←</button><h1 class="ptitle">${esc(th.name)}</h1><button class="btn alt sm cmore" id="c-more" aria-label="More">⋯</button></div><div id="chatmenu"></div>
    ${info ? `<div class="gbar"><div class="gmem">${info.members.map(m => `<span class="gm" title="${esc(m.name)}">${avatar(m, 'av sm')}<span>${esc(m.id === me.id ? 'You' : m.name.split(' ')[0])}</span></span>`).join('')}</div>
      <div class="row"><button class="btn alt sm" id="g-add">＋ Add people</button><button class="btn alt sm" id="g-ren">✎ Rename</button><button class="btn alt sm" id="g-leave">Leave</button>${me.role === 'admin' ? '<button class="btn bad sm" id="g-del">Delete group</button>' : ''}</div></div>` : ''}
    <div class="msgs" id="msgs"></div>
    <div class="chatbar two">${cfg.noVat && !cfg.englishOnly && !isText() ? `<div class="clang" role="radiogroup" aria-label="I am speaking"><small>I am speaking</small>${Object.entries(LANG_SHORT).filter(([k]) => k !== 'all' || curLang() === 'all').map(([k, l]) => `<button class="lchip ${curLang() === k ? 'on' : ''}" role="radio" aria-checked="${curLang() === k}" data-cl="${k}">${l}</button>`).join('')}</div>` : ''}<textarea id="c-text" rows="2" placeholder="${isText() ? 'Type a message' : 'Type, or talk'}"></textarea>
      <div class="cbtns"><label class="cattach" aria-label="Send a photo or video">📷<span>Photo or video</span><input type="file" id="c-file" accept="image/*,video/*" hidden></label><span class="cgap"></span>
      ${isText() ? '' : `<button class="bigbtn mic small" id="c-mic" aria-label="Talk"><span class="disc">${micCoin()}</span></button>`}
      <button class="bigbtn sun small" id="c-kb" aria-label="Type"><span class="disc">${keyboardCoin()}</span></button>
      <button class="bigbtn sun small" id="c-send" aria-label="Send"><span class="disc">${planeCoin()}</span></button></div></div>`;   // V0.21.4: the box on its own row (bigger), then photo or video, mic, keyboard, send
  // V0.21.7: writing to someone who uses voice only: say that SaDina reads it to them, and in which voice
  if (!th.group && th.id !== 'team' && th.voiceName === undefined) {   // opened from an alert or a record: the chats list was not loaded yet
    if (!chatPeople.length) { try { const cr = await api('/chat/threads'); chatPeople = cr.contacts || []; } catch {} if (chatThread !== th) return; }
    th.voiceName = chatPeople.find(p => p.id === th.id)?.voiceName || null;
  }
  if (th.voiceName) $('#chatmenu').insertAdjacentHTML('afterend', `<div class="vohint">🔊 ${esc(th.name.split(' ')[0])} uses voice only. SaDina reads your messages to them in ${esc(th.voiceName)}'s voice. Photos and videos are shown, and SaDina says who sent them.</div>`);
  document.body.classList.add('inthread');   // V0.21.4: no bottom bar while a chat is open, so nothing covers the box

  let seen = '', msgOpen = null, keepScroll = false;
  const load = async () => {
    let ms; try { ms = await api('/chat/' + encodeURIComponent(th.id)); } catch (e) { return toast(e.message); }
    if (chatThread !== th) return;
    const sig = ms.map(m => m.id + (m.read ? 'r' : '') + (m.deleted ? 'd' : '') + (m.reactions || []).map(x => x.e + x.n + (x.mine ? 'm' : '')).join('')).join() + '|' + (msgOpen || ''); if (sig === seen) return; seen = sig;
    let lastDay = '';
    $('#msgs').innerHTML = ms.length ? ms.map(m => { const day = new Date(m.at).toDateString(), sep = day !== lastDay ? `<div class="mday">${esc(new Date(m.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }))}</div>` : ''; lastDay = day;
      if (m.kind === 'system') return `${sep}<div class="msys">${esc(m.text)}</div>`;
      const many = th.id === 'team' || th.group;
      // V0.20 (review 25): a deleted message, and reactions under each message; tap a message for the reactions (and Delete, for managers)
      if (m.deleted) return `${sep}<div class="msg ${m.mine ? 'mine' : ''} gone"><span>🚫 Message deleted by ${esc(m.deletedBy)}</span></div>`;
      const reacts = (m.reactions || []).length ? `<div class="mreacts ${m.mine ? 'mine' : ''}">${m.reactions.map(x => `<button class="rx ${x.mine ? 'on' : ''}" data-rx="${esc(m.id)}" data-e="${x.e}">${x.e}${x.n > 1 ? ' ' + x.n : ''}</button>`).join('')}</div>` : '';
      const acts = msgOpen === m.id ? `<div class="mact ${m.mine ? 'mine' : ''}">${['👍', '👎', '❤️', '😂', '🙂'].map(e => `<button data-rx="${esc(m.id)}" data-e="${e}" aria-label="React ${e}">${e}</button>`).join('')}${m.media && m.media.kind !== 'gone' && !m.deleted ? `<button class="msavebtn" data-msave="${esc(m.media.id)}" data-mk="${m.media.kind}">⬇ Save ${m.media.kind === 'video' ? 'video' : 'photo'}</button>` : ''}${can.review() ? `<button class="mdel" data-mdel="${esc(m.id)}">🗑 ${aw('Delete')}</button>` : ''}</div>` : '';
      return `${sep}<div class="msg ${m.mine ? 'mine' : ''}" data-msg="${esc(m.id)}">${m.mine || !many ? '' : `<b class="mfrom">${esc(m.fromName)}</b>`}${m.voiceId ? `<button class="mplay" data-v="${esc(m.voiceId)}" aria-label="Play">▶</button>` : ''}${m.media ? mediaHtml(m.media) : ''}${m.text ? `<span>${esc(m.text)}</span>` : ''}${m.original ? `<details class="mtr"><summary>Translated from ${esc(m.translatedFrom || 'another language')}${/Vakaviti|Rotuman/.test(m.translatedFrom || '') || ['fj', 'rtm'].includes(me.lang) ? ', may not be exact' : ''}</summary>${esc(m.original)}</details>` : ''}<span class="mtime">${esc(new Date(m.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}${m.mine && !many ? `<span class="ticks ${m.read ? 'read' : ''}" aria-label="${m.read ? 'Read' : 'Sent'}">${m.read ? '✓✓' : '✓'}</span>` : ''}</span></div>${reacts}${acts}`; }).join('')
      : `<p class="mute" style="text-align:center">No messages yet. Say bula!</p>`;
    document.querySelectorAll('.mplay').forEach(b => b.onclick = (e) => { e.stopPropagation(); playVoice(b.dataset.v, b); });
    wireMedia($('#msgs'));
    // V0.20 (review 25): tap a message for 👍 👎 ❤️ 😂 🙂 (and Delete, for managers); tap a reaction under a message to add or take off yours
    document.querySelectorAll('[data-msg]').forEach(b => b.onclick = (e) => { if (e.target.closest('details,a,button')) return; msgOpen = msgOpen === b.dataset.msg ? null : b.dataset.msg; seen = ''; keepScroll = true; load(); });
    document.querySelectorAll('[data-rx]').forEach(b => b.onclick = async () => { try { await api(`/chat/${encodeURIComponent(th.id)}/${encodeURIComponent(b.dataset.rx)}/react`, { method: 'POST', json: { emoji: b.dataset.e } }); msgOpen = null; seen = ''; keepScroll = true; load(); } catch (e) { toast(e.message); } });
    document.querySelectorAll('[data-mdel]').forEach(b => b.onclick = async () => { if (!confirm(aw('Delete this message for everyone? It shows as "Message deleted by ' + me.name + '".'))) return; try { await api(`/chat/${encodeURIComponent(th.id)}/${encodeURIComponent(b.dataset.mdel)}`, { method: 'DELETE' }); msgOpen = null; seen = ''; keepScroll = true; load(); toast(aw('Deleted')); } catch (e) { toast(e.message); } });
    const el = $('#msgs'); if (!keepScroll) { el.scrollTop = el.scrollHeight; window.scrollTo(0, document.body.scrollHeight); } keepScroll = false;
  };
  const send = async (body) => { try { await api('/chat/' + encodeURIComponent(th.id), { method: 'POST', ...body }); seen = ''; await load(); } catch (e) { toast(e.message); } };
  document.querySelectorAll('[data-cl]').forEach(b => b.onclick = () => { localStorage.setItem('sadina_lang_' + me.id, b.dataset.cl); document.querySelectorAll('[data-cl]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); });   // V0.22.2: what the mic listens for
  $('#c-kb').onclick = () => { $('#c-text').focus(); };   // V0.20 (review 27): the keyboard button opens the keyboard
  // V0.21.4: the box grows with what you type (up to about half the screen)
  const grow = () => { const t = $('#c-text'); if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 4, innerHeight * 0.45) + 'px'; };
  $('#c-text').addEventListener('input', grow);
  // V0.21.4: a photo or video, with the words in the box as its caption
  $('#c-file').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const up = await uploadMedia(f); if (!up) return;
    const cap = $('#c-text').value.trim(); $('#c-text').value = ''; grow(); await send({ json: { mediaId: up.id, text: cap } }); };
  $('#c-back').onclick = () => { chatThread = null; chatMenu = false; document.body.classList.remove('inthread'); renderChat(); };
  $('#c-more').onclick = () => { chatMenu = !chatMenu; if (chatMenu) chatMore(th); else $('#chatmenu').innerHTML = ''; };   // V0.20.2
  $('#c-send').onclick = () => { const t = $('#c-text').value.trim(); if (!t) return toast('Type a message first'); $('#c-text').value = ''; grow(); send({ json: { text: t } }); };
  $('#c-mic')?.addEventListener('click', async () => {
    const b = $('#c-mic');
    if (cfg.providers.stt.configured) {   // record; the server writes it down and keeps the recording so others can play it
      if (chatRec) { const r = chatRec; chatRec = null; b.classList.remove('rec'); return r(); }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [], mr = newRecorder(stream);
        mr.ondataavailable = e => e.data.size && chunks.push(e.data); mr.start(1000); b.classList.add('rec');
        chatRec = () => new Promise(res => { mr.onstop = async () => {
          stream.getTracks().forEach(t => t.stop());
          const blob = recBlob(chunks, mr); if (tooShort(blob)) return res();
          const fd = new FormData(); fd.append('audio', blob, 'chat.webm'); fd.append('lang', curLang());
          if (cfg.providers.stt.provider === 'mock' && window.__mockTranscript) fd.append('mockTranscript', window.__mockTranscript);
          await withBusy('Sending', () => send({ body: fd })); res();
        }; mr.stop(); });
      } catch { toast('Allow the microphone'); }
      return;
    }
    if (!SR) return toast('Tap the box and use the 🎤 on your keyboard.');
    const d = new SR(); d.lang = DICTATE[curLang()] || 'en-GB'; d.interimResults = true; d.continuous = false; b.classList.add('rec');
    d.onresult = (e) => { $('#c-text').value = [...e.results].map(r => r[0].transcript).join(' '); };
    d.onend = () => b.classList.remove('rec'); d.onerror = () => { b.classList.remove('rec'); toast('Tap the box and use the 🎤 on your keyboard.'); };
    try { d.start(); } catch { b.classList.remove('rec'); }
  });
  if (info) {
    $('#g-add').onclick = () => { groupForm = { addTo: th.id, groupName: th.name, have: info.members.map(m => m.id), pick: [] }; chatThread = null; renderChat(); };
    $('#g-ren').onclick = async () => { const n = prompt('New name for the group', th.name); if (!n || !n.trim()) return; try { await api('/chat/groups/' + encodeURIComponent(th.id), { method: 'PATCH', json: { name: n } }); th.name = n.trim(); renderThread(); } catch (e) { toast(e.message); } };
    // V0.20.1 (review 0.20): the admin deletes the whole group, for everyone
    $('#g-del')?.addEventListener('click', async () => { if (!confirm(`Delete the group "${th.name}" for everyone? All its messages and recordings are removed. This cannot be undone.`)) return;
      try { await api(`/chat/groups/${encodeURIComponent(th.id)}`, { method: 'DELETE' }); toast('Group deleted'); chatThread = null; renderChat(); } catch (e) { toast(e.message); } });
    $('#g-leave').onclick = async () => { if (!confirm(`Leave ${th.name}? You will not see its messages any more.`)) return; try { await api(`/chat/groups/${encodeURIComponent(th.id)}/leave`, { method: 'POST', json: {} }); chatThread = null; renderChat(); } catch (e) { toast(e.message); } };
  }
  await load(); liveThread = () => tab === 'chat' && chatThread === th && load();
  chatTimer = setInterval(() => tab === 'chat' && chatThread === th && (!liveOn || Date.now() % 30000 < 6000) && load(), 6000);   // V0.22: live first; a check every 30 s as well
}
// V0.22 (speed, as in 0.21.9): one live connection. The server says when a chat changes; the open chat (or the list) reloads at once.
// If the connection drops (no signal, the phone sleeps), it tries again, and the slower polling keeps working in the meantime.
let liveOn = false, liveThread = null;
async function startLive() {
  if (startLive.running) return; startLive.running = true;
  for (let wait = 2000; token(); ) {
    try {
      const r = await fetch('/api/events', { headers: { authorization: 'Bearer ' + token() } });
      if (!r.ok || !r.body) throw new Error('no live');
      liveOn = true; wait = 2000;
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf('\n\n')) >= 0) { const block = buf.slice(0, i); buf = buf.slice(i + 2);
          const ev = /^event: (.+)$/m.exec(block)?.[1], data = /^data: (.*)$/m.exec(block)?.[1]; if (ev === 'chat') onLiveChat(JSON.parse(data || '{}')); } }
    } catch {}
    liveOn = false; await new Promise(res => setTimeout(res, wait)); wait = Math.min(wait * 2, 60000);
  }
  startLive.running = false;
}
function onLiveChat(d) {
  if (tab === 'chat' && chatThread && liveThread && chatThread.id === d.thread) return liveThread();
  if (tab === 'chat' && !chatThread && !groupForm && !contactsOpen) return renderChat();
  clearTimeout(onLiveChat.t); onLiveChat.t = setTimeout(async () => { try { setChatBadge((await api('/chat/unread')).length); } catch {} }, 300);
}
async function playVoice(id, b) {
  try {
    const r = await fetch('/api/voice/' + id + '/audio', { headers: { authorization: 'Bearer ' + token() } }); if (!r.ok) throw new Error('Could not play that');
    const a = new Audio(URL.createObjectURL(await r.blob())); b.textContent = '■'; a.onended = a.onerror = () => b.textContent = '▶'; await a.play();
  } catch (e) { b.textContent = '▶'; toast(e.message); }
}
// ---------- V1.0: clock in and out (choose the action, confirm it, get a receipt: the M-PAiSA pattern) ----------
const CLOCK_BTN = { in: 'Clock in', break_start: 'Start break', break_end: 'End break', out: 'Finish for the day' };
const CLOCK_ASK = { in: 'Clock in now?', break_start: 'Start your break now?', break_end: 'End your break now?', out: 'Finish for the day now?' };   // V0.13 (review note 18)
let clockConfirm = null;
async function loadClock() {
  const el = $('#clockbar'); if (!el) return;
  let c; try { c = await api('/clock'); } catch { el.hidden = true; return; }
  const status = { none: 'Not clocked in yet', in: `Clocked in since ${c.events.filter(e => e.kind === 'in' || e.kind === 'break_end').pop()?.local}`, break: `On break since ${c.events[c.events.length - 1]?.local}`, out: `Finished at ${c.lastOut}` }[c.state];
  const sub = [c.shift ? `Shift ${c.shift.start}–${c.shift.end}` : '', c.workedMinutes ? `worked ${Math.floor(c.workedMinutes / 60)}h ${String(c.workedMinutes % 60).padStart(2, '0')}m` : ''].filter(Boolean).join(' · ');
  el.innerHTML = clockConfirm ? `<span class="cico">${clockCoin()}</span><div class="ctext"><b>${CLOCK_ASK[clockConfirm]}</b><span class="mute">It is ${esc(c.now)}.</span></div>
      <div class="cbtns"><button class="btn sm" id="ck-yes">Yes</button><button class="btn alt sm" id="ck-no">No</button></div>`
    : `<span class="cico">${clockCoin()}${c.state === 'in' || c.state === 'break' ? `<span class="cdot ${c.state === 'in' ? 'in' : 'brk'}" aria-hidden="true"></span>` : ''}</span><div class="ctext"><b>${esc(status)}</b><span class="mute">Now <span class="cnow" id="cnow">${esc(c.now)}</span>${sub ? ' · ' + esc(sub) : ''}</span></div>
      <div class="cbtns">${c.next.map(k => `<button class="btn sm ${k === 'out' || k === 'break_start' ? 'alt' : ''}" data-clock="${k}">${CLOCK_BTN[k]}</button>`).join('')}</div>`;
  el.querySelectorAll('[data-clock]').forEach(b => b.onclick = () => { clockConfirm = b.dataset.clock; loadClock(); speak(CLOCK_ASK[clockConfirm]); });
  // V0.13.2: the time now, in the clock bar, kept ticking (the work's own time zone, from the Mac, not the phone's)
  clearInterval(loadClock.tick); const at = Date.now(), [h0, m0] = String(c.now || '').split(':').map(Number);
  if (!isNaN(h0)) loadClock.tick = setInterval(() => { const n = $('#cnow'); if (!n) return clearInterval(loadClock.tick); const t = (h0 * 60 + m0 + Math.floor((Date.now() - at) / 60000)) % 1440; n.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; }, 15000);
  $('#ck-no')?.addEventListener('click', () => { clockConfirm = null; loadClock(); });
  $('#ck-yes')?.addEventListener('click', async () => {
    const k = clockConfirm; clockConfirm = null;
    try { const r = await api('/clock', { method: 'POST', json: { kind: k } }); toast('✓ ' + r.said); if (k === 'out') { workAsk = true; workPlan = null; return renderTime(); } speak(r.said); } catch (e) { toast(e.message); }
    loadClock();
  });
}
async function sendNote() {
  if (tab === 'notes') return addNote();
  if (nrec) await finishNotesMic();
  const text = ($('#note')?.value || '').trim(); if (!text) { $('#note')?.focus(); noteHint('Tap the mic and talk, or tap the keyboard and type.'); return toast('Say or type something first'); }
  if (dict) dict.stop();
  const target = activeReceiptDraft();
  try {
    if (target) return applyFill(target, await withBusy('Adding your note', () => api('/capture/fill', { method: 'POST', json: { draft: plain(target), text, lang: curLang(), voiceId: rcptVoiceId } })));
    addDrafts(await withBusy('Working it out', () => api('/capture/text', { method: 'POST', json: { text, lang: curLang() } }))); rcptText = ''; rcptVoiceId = null; renderCapture();
  } catch (e) { toast(e.message); }
}
async function uploadReceipt(files, hint) {
  const fd = new FormData(); for (const f of await shrinkAll(files, { maxSide: 4000, quality: 0.9, onlyOver: 8 * 1024 * 1024 })) fd.append('image', f); fd.append('hint', JSON.stringify(hint || {}));
  return withBusy(files.length > 1 ? `Reading your receipt (${files.length} photos)` : 'Reading your receipt', () => api('/receipt', { method: 'POST', body: fd }));
}
async function receiptFirst(files) {
  try {
    const r = await uploadReceipt(files);
    if (r.extracted.error) { speak('That does not look like a receipt. Please take the photo again.'); return toast('That does not look like a receipt.'); }
    const d = { ...r.draft, _id: crypto.randomUUID(), _files: files, _x: r.extracted, _notes: r.notes || [], _pages: r.pages || files.length, _from: 'receipts', _askKind: true };
    drafts.push(d); questions = [];
    await recheck(d); renderCapture();
    speak('Was this your own money, or petty cash?');   // V1.1: ask this first, then the rest
  } catch (e) { toast(e.message); }
}
// Add another photo of the same long receipt: all photos are read again together as one receipt.
async function addPage(d, more) {
  try {
    const files = [...(d._files || []), ...more];
    const r = await uploadReceipt(files, { party: d.party });
    if (r.extracted.error) return toast('That does not look like a receipt.');
    const keep = {}; for (const k of ['category', 'paid_with', 'description', 'notes', 'kind']) if (d[k]) keep[k] = d[k];
    Object.assign(d, r.draft, keep, { receiptId: r.receiptId, _files: files, _x: r.extracted, _notes: r.notes || [], _pages: r.pages || files.length });
    await recheck(d); renderDrafts(); toast(`Read ${files.length} photos as one receipt`);
  } catch (e) { toast(e.message); }
}
async function attach(d, files) {
  try {
    const r = await uploadReceipt(files, d);
    if (r.extracted.error) return toast('That does not look like a receipt.');
    const x = r.extracted, rd = r.draft;
    d.receiptId = r.receiptId; d._files = files; d._x = x; d._notes = r.notes || []; d._pages = r.pages || files.length;
    for (const k of ['amount', 'party', 'receipt_no', 'vat_charged', 'category', 'paid_with', 'description']) if ((d[k] === null || d[k] === undefined || d[k] === '') && rd[k]) d[k] = rd[k];
    await recheck(d); renderDrafts();
  } catch (e) { toast(e.message); }
}
async function recheck(d) { try { d.verification = await api('/preview-verify', { method: 'POST', json: plain(d) }); } catch { d.verification = null; } }
const checksHtml = (v) => v ? v.checks.map(c => `<div class="check ${c.level}">${esc(c.msg)}</div>`).join('') : '';
const stateOf = (e) => e.state === 'paid' ? 'paid' : e.state === 'approved' ? 'approved' : e.query?.open ? (e.query.why === 'explain' ? 'please explain' : 'please resubmit') : e.needsReview && !e.reviewed ? 'to check' : e.verification?.status || 'submitted';
const pillClass = (e) => ({ paid: 'approved', approved: 'approved', 'to check': 'review', 'please explain': 'rejected', 'please resubmit': 'rejected', verified: 'verified', review: 'review', rejected: 'rejected' })[stateOf(e)] || 'none';
const pill = (e) => `<span class="pill ${pillClass(e)}">${stateOf(e)}</span>`;
// V0.17.3: an amount in another currency shows its own sign (NZ$47.18); Fiji dollars stay "$"
const CUR_SIGN = { NZD: 'NZ$', AUD: 'A$', USD: 'US$' };
// V0.18 (review 5): totals per currency, never one mixed number: "$1,240.50 and NZ$47.18"
const moneyTotals = (t) => { const k = Object.keys(t || {}).sort((a, b) => (a !== 'FJD') - (b !== 'FJD')); return k.length ? k.map(c => money(t[c], c)).join(' and ') : money(0); };
const moneyBy = (list) => { const t = {}; for (const e of list) { const c = e.currency || 'FJD'; t[c] = (t[c] || 0) + (Number(e.amount) || 0); } return moneyTotals(t); };
const fjdOnly = (list) => list.filter(e => (e.currency || 'FJD') === 'FJD').reduce((s, e) => s + (e.amount || 0), 0);
const money = (n, cur) => n == null || n === '' ? '–' : (Number(n) < 0 ? '−' : '') + (CUR_SIGN[cur] || '$') + Math.abs(Number(n)).toLocaleString('en-NZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function field(d, k, label, type = 'text', opts, need) {
  const v = d[k] ?? '';
  const input = opts ? `<select data-k="${k}"><option value=""></option>${opts.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
    : `<input data-k="${k}" type="${type}" ${type === 'number' ? 'step="0.01" inputmode="decimal"' : ''} value="${esc(v)}">`;
  return `<div class="${need && need.has(k) ? 'need' : ''}"><label>${label}</label>${input}</div>`;
}
// change 4: everything read off the receipt, in a fold-out panel
function receiptDetails(x, pages) {
  if (!x || x.error) return '';
  const items = Array.isArray(x.line_items) ? x.line_items : [];
  const kv = [['Shop', x.vendor], ['Address', x.vendor_address], ['Phone', x.vendor_phone], ['Date', [x.date, x.time].filter(Boolean).join(' ')], ['Receipt #', x.receipt_no], ['Cashier', x.cashier],
    ['Paid by', [x.payment_method, x.card_last4 ? 'card ending ' + x.card_last4 : ''].filter(Boolean).join(', ')], ['Cash given', x.amount_tendered != null ? money(x.amount_tendered) : ''], ['Change', x.change_given != null ? money(x.change_given) : ''],
    ['TIN', x.tin], ['Photos read', pages > 1 ? `${pages} photos` : '']].filter(([, v]) => v);
  const rows = items.map(i => `<tr><td>${i.qty && i.qty !== 1 ? esc(i.qty) + ' × ' : ''}${esc(i.description)}</td><td class="n">${money(i.amount)}</td></tr>`).join('');
  const tot = [['Subtotal', x.subtotal], ['Discount', x.discount], ...(cfg.noVat ? [] : [[`VAT${x.vat_rate_percent ? ' ' + x.vat_rate_percent + '%' : ''}`, x.vat_amount]])].filter(([, v]) => v != null).map(([k, v]) => `<tr><td class="mute">${k}</td><td class="n">${money(v)}</td></tr>`).join('');
  return `<details class="rd"><summary>Receipt details${items.length ? ` · ${items.length} item${items.length > 1 ? 's' : ''}` : ''}</summary>
    <div class="kv">${kv.map(([k, v]) => `<span>${k}</span><span>${esc(v)}</span>`).join('')}</div>
    ${rows || tot ? `<table>${rows}${tot}<tr class="tot"><td>Total</td><td class="n">${money(x.total)}</td></tr></table>` : ''}</details>`;
}
// change 9: what is still missing, asked in words and (with the speaker button) out loud
function askBox(d) {
  const m = missingFor(d);
  if (!m.length) return d._added?.length ? `<div class="added">✓ Added from your note: ${esc(d._added.join(' · '))}</div>` : '';
  const quick = m[0].key === 'paid_with' ? `<div class="chips">${[['Cash', 'Personal cash'], ['Card', 'Personal card'], ['Bank transfer', 'Personal bank transfer']].map(([l, v]) => `<button class="chip" data-quick="paid_with" data-v="${v}">${l}</button>`).join('')}</div>`
    : m[0].key === 'category' ? `<div class="chips">${me.cats.map(c => `<button class="chip" data-quick="category" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : '';
  return `<div class="ask"><div class="q"><span>${esc(m[0].ask)}</span><button class="hear" data-hear="${esc(m[0].ask)}" aria-label="Hear the question">${speakerCoin()}</button></div>
    <div class="need-list">Still needed: ${m.map(x => esc(x.label)).join(', ')}. Say it, type it in the box above, or pick below.</div>${quick}</div>`;
}
function renderDrafts() {
  const el = $('#drafts'); if (!el) return;
  const qs = questions.length ? `<div class="ask">${questions.map(q => `<div>• ${esc(q)}</div>`).join('')}</div>` : '';
  const page = tab === 'receipts' ? 'receipts' : 'notes';
  el.innerHTML = qs + drafts.filter(d => (d._from || 'notes') === page).map(d => {
    if (d._askKind) return `<div class="card kindq" data-id="${d._id}">${d.receiptId ? `<img class="thumb" style="max-height:140px" alt="Receipt" src="/api/receipts/${d.receiptId}/image${tokenQ()}">` : ''}
      <div class="wline" style="font-size:calc(22px*var(--fs,1));margin:8px 0">${d.party ? esc(d.party) + ', ' : ''}${money(d.amount)}. Whose money was it?</div>
      <div class="kindbtns"><button class="btn" data-kind="reimbursement">💳 My own money<span>Reimbursement: pay me back</span></button><button class="btn" data-kind="petty_cash_out">🪙 Petty cash<span>From the cash tin</span></button></div>
      <button class="forgot" data-drop>Discard</button></div>`;
    const m = d.kind === 'reimbursement' || d.kind === 'petty_cash_out';
    const need = new Set(missingFor(d).map(x => x.key));
    let body = '';
    if (d.kind === 'event') body = `<div class="row">${field(d, 'date', 'Date', 'date')}${field(d, 'category', 'Category', 'text', me.calCats)}</div>
      <div class="row">${field(d, 'start', 'Start', 'time')}${field(d, 'end', 'End', 'time')}</div>${field(d, 'title', 'Event')}
      <div class="row">${field(d, 'done', 'Done?', 'text', ['Y', 'N'])}${field(d, 'actual_start', 'Actual start', 'time')}${field(d, 'actual_end', 'Actual end', 'time')}</div>`;
    else if (d.kind === 'rock_update') body = `${field(d, 'rock', 'Rock (number or words from title)')}${field(d, 'status', 'Status', 'text', STATUSES)}${field(d, 'notes', 'Notes')}`;
    else if (d.kind === 'petty_cash_in') body = `<div class="row">${field(d, 'date', 'Date', 'date')}${field(d, 'amount', 'Cash in ($)', 'number')}</div>${field(d, 'party', 'Received from')}${field(d, 'description', 'Description')}`;
    else body = `<div class="row">${field(d, 'date', 'Date', 'date', null, need)}${field(d, 'amount', cfg.noVat ? 'Total' : 'Total incl VAT', 'number', null, need)}${field({ ...d, currency: d.currency || 'FJD' }, 'currency', 'Currency', 'text', ['FJD', 'NZD', 'AUD', 'USD'])}</div>${field(d, 'party', 'Paid to', 'text', null, need)}${field(d, 'description', 'Description', 'text', null, need)}
      <div class="row">${field(d, 'category', 'Category', 'text', me.cats, need)}${d.kind === 'reimbursement' ? field(d, 'paid_with', 'Paid with', 'text', PAID_WITH, need) : ''}</div>
      <div class="row">${field(d, 'receipt_no', 'Receipt #')}${cfg.noVat ? '' : field(d, 'vat_charged', 'VAT charged?', 'text', ['Y', 'N']) + field(d, 'vat_amount', 'VAT ($)', 'number')}</div>`;
    const pages = d._pages || 1;
    const thumbs = d.receiptId ? `<div class="thumbs">${[...Array(pages)].map((_, i) => `<img class="thumb" alt="Receipt photo ${i + 1}" src="/api/receipts/${d.receiptId}/image${tokenQ()}&n=${i + 1}">`).join('')}</div>` : '';
    const rcpt = m ? `<div style="margin-top:8px">${thumbs}${(d._notes || []).map(n => `<div class="note">${esc(n)}</div>`).join('')}
      ${receiptDetails(d._x, pages)}
      <div style="margin-top:8px">${d.verification ? `<span class="pill ${d.verification.status}">${d.verification.status === 'verified' ? 'receipt checks passed' : d.verification.status === 'rejected' ? 'check failed' : 'needs a second look'}</span>${checksHtml(d.verification)}` : ''}</div>
      <div class="row" style="margin-top:8px">
        <label class="btn alt sm" style="margin:0">📷 ${d.receiptId ? 'Retake' : 'Attach receipt'}<input type="file" accept="image/*" capture="environment" hidden data-attach></label>
        ${d.receiptId ? `<label class="btn alt sm" style="margin:0">➕ Add photo of the rest<input type="file" accept="image/*" multiple hidden data-page></label>` : ''}
      </div></div>` : '';
    return `<div class="card" data-id="${d._id}"><b>${KIND[d.kind]}</b>${m ? askBox(d) : ''}${body}${rcpt}
      <div class="row" style="margin-top:12px"><button class="btn" data-save>Save</button><button class="btn alt" data-drop>Discard</button></div></div>`;
  }).join('');
  el.querySelectorAll('.card[data-id]').forEach(card => {
    const d = drafts.find(x => x._id === card.dataset.id);
    if (d._askKind) {
      card.querySelectorAll('[data-kind]').forEach(b => b.onclick = async () => {
        d.kind = b.dataset.kind; if (d.kind === 'petty_cash_out') delete d.paid_with; d._askKind = false;
        await recheck(d); renderCapture(); const m = missingFor(d); speak(m.length ? m[0].ask : 'Check the details and tap Save.');
      });
      card.querySelector('[data-drop]').onclick = () => { drafts = drafts.filter(x => x !== d); renderCapture(); };
      return;
    }
    card.querySelectorAll('[data-k]').forEach(inp => inp.onchange = async () => {
      const k = inp.dataset.k; d[k] = inp.type === 'number' ? (inp.value === '' ? null : Number(inp.value)) : inp.value;
      if (d.receiptId) await recheck(d);
      renderDrafts();
      const m = missingFor(d); if (m.length && k !== m[0].key) speak(m[0].ask);
    });
    card.querySelectorAll('[data-quick]').forEach(b => b.onclick = () => {
      d[b.dataset.quick] = b.dataset.v; renderDrafts();
      const m = missingFor(d); speak(m.length ? m[0].ask : 'Thanks. Check it and tap Save.');
    });
    card.querySelectorAll('[data-hear]').forEach(b => b.onclick = () => speak(b.dataset.hear, true));
    card.querySelector('[data-attach]')?.addEventListener('change', e => e.target.files.length && attach(d, [...e.target.files]));
    card.querySelector('[data-page]')?.addEventListener('change', e => e.target.files.length && addPage(d, [...e.target.files]));
    card.querySelector('[data-drop]').onclick = () => { drafts = drafts.filter(x => x !== d); renderCapture(); };
    card.querySelector('[data-save]').onclick = () => saveDraft(d);
  });
}
async function saveDraft(d) {
  const m = missingFor(d);
  if (m.length && !confirm(`Still missing: ${m.map(x => x.label).join(', ')}.\n\nSave anyway? It will be flagged for checking.`)) { speak(m[0].ask); return; }
  try {
    if (d.kind === 'rock_update') await api('/rocks/update', { method: 'POST', json: d });
    else { const r = await withBusy('Saving', () => api('/entries', { method: 'POST', json: { ...plain(d), clientId: d._id } })); toast(r.needsReview ? 'Saved. Flagged for a second look.' : 'Saved'); }
    drafts = drafts.filter(x => x !== d); renderCapture();
  } catch (e) { toast(e.message); }
}

// ---------- ledger ----------
const OVERRIDE_REASONS = ['Checked against paper receipt', 'Small difference, accepted', 'Photo unclear, paper receipt seen', 'VAT checked by hand'], overrideReasons = () => OVERRIDE_REASONS.filter(r => !cfg.noVat || !/VAT/.test(r));
let ledgerKind = 'reimbursement', open = null, approving = null, editing = null;
const receiptCache = {};
async function loadReceipt(id) { if (!id) return null; if (!(id in receiptCache)) { try { receiptCache[id] = await api('/receipts/' + id); } catch { receiptCache[id] = null; } } return receiptCache[id]; }
async function renderLedger() {
  const all = await api('/entries');
  const kinds = [['reimbursement', 'Reimburse'], ['petty', 'Petty cash'], ['event', 'Events']];
  const list = all.filter(e => ledgerKind === 'petty' ? e.kind.startsWith('petty') : e.kind === ledgerKind);
  const money_ = list.filter(e => e.kind !== 'event' && e.kind !== 'petty_cash_in');
  const total = moneyBy(money_);
  const bal = ledgerKind === 'petty' ? all.filter(e => e.kind === 'petty_cash_in').reduce((s, e) => s + (e.amount || 0), 0) - fjdOnly(money_) : null;   // V0.18: the float is Fiji dollars
  const openE = list.find(e => e.id === open); if (openE?.receiptId) await loadReceipt(openE.receiptId);
  $('#view').innerHTML = `<div class="tabs">${kinds.map(([k, l]) => `<button data-k="${k}" class="${k === ledgerKind ? 'on' : ''}">${l}</button>`).join('')}</div>
  ${ledgerKind !== 'event' ? `<div class="sum"><div><b>${total}</b><span class="mute">${ledgerKind === 'petty' ? 'paid out' : 'to claim'}</span></div>${bal != null ? `<div><b>${money(bal)}</b><span class="mute">float balance</span></div>` : ''}<div><b>${money_.filter(e => e.needsReview && !e.reviewed).length}</b><span class="mute">to check</span></div></div>` : ''}
  ${list.map(e => `<div class="card" data-id="${e.id}"><div class="item"><div><b>${esc(e.kind === 'event' ? e.title : e.party || e.description)}</b><span class="mute">${esc(e.date)} · ${esc(e.kind === 'event' ? `${e.start || ''}–${e.end || ''} ${e.category}` : e.category || (e.kind === 'petty_cash_in' ? 'cash in' : ''))}${can.seeAll() ? ' · ' + esc(e.ownerName) : ''}</span></div>
    <div style="text-align:right">${e.kind !== 'event' ? `<b>${money(e.amount)}</b>` : ''}${e.kind === 'petty_cash_in' ? '' : pill(e)}</div></div>
    ${open === e.id ? detail(e) : ''}</div>`).join('') || '<p class="mute">Nothing yet.</p>'}`;
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { ledgerKind = b.dataset.k; renderLedger(); });
  document.querySelectorAll('.card[data-id] .item').forEach(it => it.onclick = () => { const id = it.closest('.card').dataset.id; open = open === id ? null : id; approving = null; editing = null; renderLedger(); });
  wireActions(renderLedger);
}
// change 6: say why it is flagged and how to clear it
function flagBox(e) {
  if (!(e.flags || []).length || e.reviewed) return '';
  const mine = e.ownerId === me.id && e.state === 'submitted';
  const how = can.review() ? (mine ? 'Fix anything that is wrong with "Fix details", then approve. Approving confirms you checked these.' : 'Check each point against the receipt photo. If it is fine, tap Approve and confirm you checked it.')
    : 'Fix what you can with "Fix details". A bookkeeper or manager checks the rest.';
  return `<div class="flagbox"><h3>⚑ Why this needs a second look</h3>${e.flags.map(f => `<div class="f"><b>${esc(f.msg)}</b>${f.fix ? `<span>${esc(f.fix)}</span>` : ''}</div>`).join('')}<div class="how">${how}</div></div>`;
}
function editForm(e) {
  const d = { ...e }, isMoney = e.kind === 'reimbursement' || e.kind === 'petty_cash_out';
  if (!isMoney) return '';
  return `<div class="card" style="background:#fffdfa" data-edit="${e.id}"><b>Fix details</b>
    <div class="row">${field(d, 'date', 'Date', 'date')}${field(d, 'amount', cfg.noVat ? 'Total' : 'Total incl VAT', 'number')}${field({ ...d, currency: d.currency || 'FJD' }, 'currency', 'Currency', 'text', ['FJD', 'NZD', 'AUD', 'USD'])}</div>${field(d, 'party', 'Paid to')}${field(d, 'description', 'Description')}
    <div class="row">${field(d, 'category', 'Category', 'text', me.cats)}${e.kind === 'reimbursement' ? field(d, 'paid_with', 'Paid with', 'text', PAID_WITH) : ''}</div>
    <div class="row">${field(d, 'receipt_no', 'Receipt #')}${cfg.noVat ? '' : field(d, 'vat_charged', 'VAT charged?', 'text', ['Y', 'N']) + field(d, 'vat_amount', 'VAT ($)', 'number')}</div>
    <div class="row" style="margin-top:10px"><button class="btn sm" data-editsave="${e.id}">Save changes</button><button class="btn alt sm" data-editcancel>Cancel</button></div></div>`;
}
function detail(e) {
  const ap = e.approval ? `<div class="mute">Approved by ${esc(e.approval.by)} on ${esc(e.approval.at.slice(0, 10))}${e.approval.override ? ' (override: ' + esc(e.approval.override) + ')' : ''}${e.paidOn ? ' · paid ' + esc(e.paidOn) : ''}</div>` : '';
  const isMoney = e.kind === 'reimbursement' || e.kind === 'petty_cash_out';
  const mine = e.ownerId === me.id;
  const rc = e.receiptId ? receiptCache[e.receiptId] : null, pages = rc?.pages || 1;
  const failed = e.verification?.status === 'rejected';
  const confirmApprove = approving === e.id ? `<div class="flagbox"><h3>Before you approve</h3>${(e.flags || []).length ? `<div>You are confirming you checked:</div>${(e.flags || []).map(f => `<div class="f">• ${esc(f.msg)}</div>`).join('')}` : ''}
    ${failed ? `<label class="switch"><input type="checkbox" id="ap-ovr" aria-label="Override and accept"> Override and accept</label>
      <div class="mute">A receipt check failed. Turn this on to accept it anyway, and pick a reason. The reason is kept in the audit log.</div>
      <div class="chips" id="ap-reasons">${overrideReasons().map(r => `<button class="chip" data-reason="${esc(r)}">${esc(r)}</button>`).join('')}</div>
      <input id="ap-why" placeholder="Or type a reason" style="margin-top:6px">` : `<label>Note (optional)</label><input id="ap-note" placeholder="Checked against the paper receipt">`}
    <div class="row" style="margin-top:10px"><button class="btn ok sm" data-approveok="${e.id}">${failed ? '✓ Override and approve' : '✓ Check and approve'}</button><button class="btn alt sm" data-approvecancel>Cancel</button></div></div>` : '';
  // V0.16: a manager sent it back (resubmit) or asked a question (explain)
  const qbox = e.query ? `<div class="rq ${e.query.open ? 'open' : ''}"><b>${esc(e.query.by)} ${e.query.why === 'explain' ? 'asks' : 'asks you to resubmit'}:</b> ${esc(e.query.note)}
    ${e.query.answer ? `<div><b>Your answer:</b> ${esc(e.query.answer.text)}</div>` : mine && e.query.open ? `<div class="mute">${e.query.why === 'resubmit' ? 'Fix the details with ✎ Fix details (or take the photo again), or answer here.' : 'Answer here.'}</div>
      <textarea id="qa-${e.id}" rows="2" placeholder="Your answer"></textarea><button class="btn sm" data-qans="${e.id}" style="margin-top:6px">Send answer</button>` : ''}</div>` : '';
  return `<div style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px">${qbox}
    ${e.description ? `<div>${esc(e.description)}</div>` : ''}${e.notes ? `<div class="mute">${esc(e.notes)}</div>` : ''}
    ${flagBox(e)}${e.reviewed ? `<div class="mute">✓ Checked by ${esc(e.reviewed.by)}${e.reviewed.note ? ': ' + esc(e.reviewed.note) : ''}</div>` : ''}
    ${isMoney ? `<div class="mute">Receipt # ${esc(e.receipt_no || '–')}${cfg.noVat ? '' : ` · VAT ${esc(e.vat_charged || '?')}${e.vat_amount != null ? ' ' + money(e.vat_amount) : ''}`} · ${e.kind === 'reimbursement' ? esc(e.paid_with || 'Paid with: missing') : 'petty cash'}</div>${checksHtml(e.verification)}
      ${e.receiptId ? `<div class="thumbs">${[...Array(pages)].map((_, i) => `<img class="thumb" alt="Receipt photo ${i + 1}" src="/api/receipts/${e.receiptId}/image${tokenQ()}&n=${i + 1}">`).join('')}</div>${receiptDetails(rc?.extracted, pages)}` : ''}` : ''}
    ${e.voiceId ? `<div><audio controls preload="none" src="/api/voice/${e.voiceId}/audio${tokenQ()}" style="width:100%;margin-top:6px"></audio></div>` : ''}
    ${editing === e.id ? editForm(e) : ''}${confirmApprove}
    ${ap}<div class="row" style="margin-top:8px;flex-wrap:wrap">
      ${mine && e.state === 'submitted' && isMoney && editing !== e.id ? `<button class="btn alt sm" data-edit-open="${e.id}">✎ Fix details</button>` : ''}
      ${isMoney && can.approve() && e.state === 'submitted' && approving !== e.id ? `<button class="btn sm" data-approve="${e.id}">Approve</button>` : ''}
      ${isMoney && can.approve() && e.state === 'approved' ? `<button class="btn alt sm" data-unapprove="${e.id}">Unapprove</button>` : ''}
      ${e.kind === 'reimbursement' && can.markPaid() && e.state === 'approved' ? `<button class="btn sm" data-paid="${e.id}">Mark paid</button>` : ''}
      ${can.review() && e.needsReview && !e.reviewed && approving !== e.id ? `<button class="btn alt sm" data-review="${e.id}">Mark checked</button>` : ''}
      ${mine && e.state === 'submitted' ? `<button class="btn bad sm" data-del="${e.id}">${aw('Delete')}</button>` : ''}</div></div>`;
}
function wireActions(redraw) {
  const on = (sel, fn) => document.querySelectorAll(sel).forEach(b => b.onclick = async (ev) => { ev.stopPropagation(); try { await fn(b); } catch (e) { toast(e.message); } redraw(); });
  on('[data-approve]', async (b) => {
    const id = b.dataset.approve;
    try { await api(`/entries/${id}/approve`, { method: 'POST', json: {} }); toast('Approved'); }
    catch (e) { if (e.data?.flagged || e.data?.needsOverride) { approving = id; open = id; } else throw e; }
  });
  on('[data-approveok]', async (b) => {
    if ($('#ap-ovr')) {
      const why = ($('#ap-why').value.trim() || $('#ap-reasons .chip.on')?.dataset.reason || '');
      if (!$('#ap-ovr').checked) throw new Error('Turn on "Override and accept" to approve a receipt that failed a check.');
      if (!why) throw new Error('Pick or type a reason for the override.');
      await api(`/entries/${b.dataset.approveok}/approve`, { method: 'POST', json: { checked: true, note: why, override: why } });
    } else await api(`/entries/${b.dataset.approveok}/approve`, { method: 'POST', json: { checked: true, note: $('#ap-note')?.value || '' } });
    approving = null; toast('Checked and approved');
  });
  // Picking a reason also turns the override on; nothing is saved until "Override and approve".
  document.querySelectorAll('[data-reason]').forEach(c => c.onclick = (ev) => { ev.stopPropagation(); document.querySelectorAll('[data-reason]').forEach(x => x.classList.toggle('on', x === c)); $('#ap-ovr').checked = true; $('#ap-why').value = ''; });
  document.querySelectorAll('#ap-ovr, #ap-why, #ap-note').forEach(i => i.onclick = (ev) => ev.stopPropagation());
  on('[data-approvecancel]', async () => { approving = null; });
  on('[data-edit-open]', async (b) => { editing = b.dataset.editOpen; });
  document.querySelectorAll('[id^="qa-"]').forEach(i => i.onclick = (ev) => ev.stopPropagation());
  on('[data-qans]', async (b) => { await api(`/entries/${b.dataset.qans}/answer`, { method: 'POST', json: { text: $('#qa-' + b.dataset.qans).value } }); toast('Answer sent'); });
  on('[data-editcancel]', async () => { editing = null; });
  on('[data-editsave]', async (b) => {
    const box = document.querySelector(`[data-edit="${b.dataset.editsave}"]`), body = {};
    box.querySelectorAll('[data-k]').forEach(i => body[i.dataset.k] = i.type === 'number' ? (i.value === '' ? null : Number(i.value)) : i.value);
    const r = await api(`/entries/${b.dataset.editsave}`, { method: 'PATCH', json: body }); editing = null;
    toast(r.needsReview ? `Saved. Still ${r.flags.length} thing${r.flags.length > 1 ? 's' : ''} to check.` : 'Saved. Nothing left to check.');
  });
  document.querySelectorAll('[data-edit] input, [data-edit] select').forEach(i => i.onclick = (ev) => ev.stopPropagation());
  on('[data-unapprove]', (b) => api(`/entries/${b.dataset.unapprove}/unapprove`, { method: 'POST', json: {} }));
  on('[data-paid]', (b) => api(`/entries/${b.dataset.paid}/paid`, { method: 'POST', json: {} }));
  on('[data-review]', (b) => { const note = prompt('Note (optional)', '') ?? ''; return api(`/entries/${b.dataset.review}/review`, { method: 'POST', json: { note } }); });
  on('[data-del]', (b) => confirm(aw('Delete this entry?')) && api('/entries/' + b.dataset.del, { method: 'DELETE' }));
}

// ---------- V0.12: the money part of the Receipts page ----------
// Managers and bookkeepers: what needs checking first. Everyone: the expenditure ledger (their own; managers see their organisation).
// Approvers: the VAT estimate. And the Excel downloads.
let ledgerWho = null;   // V0.21.1: managers start on their team's receipts, everyone else on their own
async function drawMoney() {
  const el = $('#lower'); if (!el) return;
  // V0.13.2: the VAT card only loads when its small VAT button is open
  let [all, q, v] = await Promise.all([api('/entries'), can.review() ? api('/review-queue') : [], can.approve() && !cfg.noVat && vatOpen ? api('/vat' + (vatAsOf ? '?asOf=' + vatAsOf : '')).catch(() => null) : null]).catch(e => { toast(e.message); return [[], [], null]; });
  let vr = null; if (can.approve() && !cfg.noVat && vatOpen) { const f = filesState(); vr = await api(`/vat/receipts?from=${f.from}&to=${f.to}`).catch(() => null); }
  if (tab !== 'receipts') return;
  q = q.filter(e => e.kind !== 'event');   // V0.13: Receipts checks money records only (shifts are checked on Schedules and timesheets)
  await Promise.all([...q, ...all.filter(e => e.id === open)].filter(e => e.receiptId).map(e => loadReceipt(e.receiptId)));
  if (ledgerWho == null) ledgerWho = can.seeAll() ? 'team' : 'mine';
  const mineOnly = !can.seeAll() || ledgerWho === 'mine';
  const list = all.filter(e => (mineOnly ? e.ownerId === me.id : true) && (ledgerKind === 'petty' ? e.kind.startsWith('petty') : e.kind === 'reimbursement'));
  const spent = list.filter(e => e.kind !== 'petty_cash_in'), total = moneyBy(spent);
  // V0.21.1: the top of the ledger is this month: spent, approved (or paid), waiting for approval
  const mon = (cfg?.today || '').slice(0, 7), thisMonth = spent.filter(e => (e.date || '').slice(0, 7) === mon);
  const mSpent = moneyBy(thisMonth), mApproved = moneyBy(thisMonth.filter(e => e.state === 'approved' || e.state === 'paid')), mWaiting = moneyBy(thisMonth.filter(e => e.state === 'submitted'));
  const bal = ledgerKind === 'petty' ? list.filter(e => e.kind === 'petty_cash_in').reduce((s, e) => s + (e.amount || 0), 0) - fjdOnly(spent) : null;   // V0.18: the float is Fiji dollars
  // V0.13 (review note 14): swipe left on a receipt that can still be deleted to show a red Delete button.
  const card = (e, extra = '') => { const inner = `<div class="item"><div><b>${esc(e.party || e.description || 'Record')}</b><span class="mute">${esc(e.date)} · ${esc(e.category || (e.kind === 'petty_cash_in' ? 'cash in' : ''))}${e.ownerId !== me.id ? ' · ' + esc(e.ownerName) : ''}</span></div>
    <div style="text-align:right"><b>${money(e.amount, e.currency)}</b>${e.kind === 'petty_cash_in' ? '' : pill(e)}</div></div>${open === e.id ? detail(e) : ''}${extra}`;
    return e.canDelete ? `<div class="card swipe" data-id="${e.id}" data-party="${esc(e.party || e.description || 'this')}"><button class="swipe-del" data-sdel="${e.id}">${aw('Delete')}</button><div class="swipe-body">${inner}</div></div>` : `<div class="card" data-id="${e.id}">${inner}</div>`; };
  // V0.13 (review note 15): the number to check is an orange dot with the number in white, so it is hard to miss.
  el.innerHTML = `${can.review() ? `<h2 class="sect">To check ${q.length ? `<span class="obadge" aria-label="${q.length} to check">${q.length}</span>` : ''}</h2>${q.length && q.some(e => e.canDelete) ? '<div class="mute swipehint">Swipe left on a receipt to delete it.</div>' : ''}${q.map(e => card(e, e.transcript && open === e.id ? `<div class="mute" style="margin-top:6px">They said: “${esc(e.transcript)}”</div>` : '')).join('') || '<div class="card mute">Nothing to check. ✓</div>'}` : ''}
    <h2 class="sect">Expenditure ledger</h2>
    <div class="tabs">${[['reimbursement', 'Reimbursements'], ['petty', 'Petty cash']].map(([k, l]) => `<button data-lk="${k}" class="${k === ledgerKind ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${can.seeAll() ? `<div class="tabs mini" style="margin:6px 0">${[['mine', 'Mine'], ['team', me.org || 'Team']].map(([k, l]) => `<button data-lw="${k}" class="${k === ledgerWho ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>` : ''}
    <div class="mute" style="margin:2px 2px 4px">This month${mineOnly ? ', mine' : `, ${esc(me.org || 'team')}`}</div>
    <div class="sum"><div><b>${mSpent}</b><span class="mute">${ledgerKind === 'petty' ? 'paid out' : 'spent'}</span></div><div><b>${mApproved}</b><span class="mute">approved</span></div><div><b>${mWaiting}</b><span class="mute">waiting</span></div></div>
    <div class="mute" style="margin:6px 2px 8px">All time: ${total} ${ledgerKind === 'petty' ? 'paid out' : 'claimed'}${bal != null ? ` · float balance ${money(bal)}` : ''} · ${spent.filter(e => e.needsReview && !e.reviewed).length} to check</div>
    ${mineOnly && !(cfg.noVat && cfg.started) && (me.role === 'admin' || (['manager', 'ceo'].includes(me.role) && me.org)) ? `<div style="text-align:right;margin:-2px 0 8px"><button class="btn bad sm" id="lg-clearmine">🗑 Clear all my receipts</button></div>` : ''}
    ${list.map(e => card(e)).join('') || '<p class="mute">Nothing yet.</p>'}
    <div class="row" style="justify-content:center;gap:10px">${pageShare('rx-me', rxName())}${can.review() ? pageShare('rx-team', esc(me.org || 'Team')) : ''}</div>
    ${can.approve() && !cfg.noVat ? `<button class="btn alt sm pshare" id="vat-toggle" aria-expanded="${vatOpen}">VAT ${vatOpen ? '▴' : '▾'}</button>${vatOpen ? simpleVat(vr, v) : ''}` : ''}`;
  el.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => { ledgerKind = b.dataset.lk; drawMoney(); });
  el.querySelectorAll('[data-lw]').forEach(b => b.onclick = () => { ledgerWho = b.dataset.lw; drawMoney(); });
  el.querySelectorAll('.card[data-id] .item').forEach(it => it.onclick = () => { const c = it.closest('.card'); if (c.classList.contains('opened') || Date.now() - (c._swiped || 0) < 500) return closeSwipes(el); const id = c.dataset.id; open = open === id ? null : id; approving = null; editing = null; drawMoney(); });
  wireSwipe(el, async (id, party) => {
    const st = list.find(x => x.id === id)?.state; if (!confirm(aw(`Delete the ${party} receipt${st && st !== 'submitted' ? `, which is ${st === 'paid' ? 'paid' : 'approved'}` : ''}? The photo goes too. This cannot be undone.`))) return closeSwipes(el);
    try { await api('/entries/' + id, { method: 'DELETE' }); toast(aw('Deleted')); if (open === id) open = null; } catch (e) { toast(e.message); }
    drawMoney();
  });
  // V0.21.2: a clean slate for my own receipts (the admin, managers and C-suite). Type your first name to confirm.
  $('#lg-clearmine')?.addEventListener('click', async () => { const first = me.name.split(' ')[0];
    const typed = prompt(`This deletes ALL of your own receipts, reimbursements and petty cash, from every month, approved and paid too, with their photos. It cannot be undone. Tap Back up now in Settings first if you are not sure.\n\nType ${first} to confirm.`);
    if (typed == null) return;
    try { const x = await api(`/people/${encodeURIComponent(me.id)}/clear-receipts`, { method: 'POST', json: { confirm: typed } }); toast(`Deleted ${x.deleted} record${x.deleted === 1 ? '' : 's'}${x.skipped ? `. ${x.skipped} in a closed month stayed` : ''}`); } catch (e) { toast(e.message); }
    drawMoney(); });
  $('#rx-me').onclick = () => pageFile('/export/receipts', 'Building your receipts list');
  $('#rx-team')?.addEventListener('click', () => pageFile('/export/receipts?scope=team', 'Building the receipts list'));
  wireActions(drawMoney); wireVat(v, drawMoney);
  $('#vat-toggle')?.addEventListener('click', () => { vatOpen = !vatOpen; drawMoney(); });
  $('#vat-xl')?.addEventListener('click', () => { const f = filesState(); shareFile(`/export/vat?from=${f.from}&to=${f.to}&format=${f.fmt}`, 'Building the sales tax report'); });
}

// Swipe left (finger or mouse) to show the red Delete button; swipe back, or tap the row, to hide it again.
const closeSwipes = (root) => root.querySelectorAll('.card.swipe.opened').forEach(c => { c.classList.remove('opened'); const b = c.querySelector('.swipe-body'); b.style.transition = 'transform .18s'; b.style.transform = ''; });
function wireSwipe(root, onDelete) {
  root.querySelectorAll('.card.swipe').forEach(card => {
    const body = card.querySelector('.swipe-body'), W = 96; let x0 = null, y0 = 0, dx = 0, drag = false, id = null;
    const set = (v, anim) => { body.style.transition = anim ? 'transform .18s' : 'none'; body.style.transform = v ? `translateX(${v}px)` : ''; };
    body.addEventListener('pointerdown', (e) => { if (e.target.closest('button,input,select,textarea,a,audio,label')) return; x0 = e.clientX; y0 = e.clientY; drag = false; id = e.pointerId; });
    body.addEventListener('pointermove', (e) => {
      if (x0 == null || e.pointerId !== id) return; const mx = e.clientX - x0, my = e.clientY - y0;
      if (!drag) { if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) { x0 = null; return; } if (Math.abs(mx) < 10) return; drag = true; closeSwipes(root); try { body.setPointerCapture(id); } catch {} }
      dx = Math.min(0, Math.max(-W - 20, (card.classList.contains('opened') ? -W : 0) + mx)); set(dx);
    });
    const end = () => { if (x0 == null) return; x0 = null; if (!drag) return; const on = dx < -W / 2; card.classList.toggle('opened', on); set(on ? -W : 0, true); card._swiped = Date.now(); };
    body.addEventListener('pointerup', end); body.addEventListener('pointercancel', end);
    card.querySelector('[data-sdel]').onclick = (ev) => { ev.stopPropagation(); onDelete(card.dataset.id, card.dataset.party); };
  });
}

// ---------- review queue ----------
async function renderReview() {
  const q = await api('/review-queue');
  await Promise.all(q.filter(e => e.receiptId).map(e => loadReceipt(e.receiptId)));
  $('#view').innerHTML = `<p class="mute">Records the app was unsure about. Each one says why, and how to clear it.</p>
  ${q.map(e => `<div class="card" data-id="${e.id}"><div class="item"><div><b>${esc(e.ownerName)}</b><span class="mute">${esc(e.kind === 'event' ? e.title : e.party || e.description)} · ${esc(e.date)} · ${(e.flags || []).length} to check</span></div><div style="text-align:right"><b>${e.kind === 'event' ? '' : money(e.amount)}</b></div></div>
    ${detail(e)}${e.transcript ? `<div class="mute" style="margin-top:6px">They said: “${esc(e.transcript)}”</div>` : ''}</div>`).join('') || '<div class="card">Nothing to check. ✓</div>'}`;
  document.querySelectorAll('.card[data-id] .item').forEach(it => it.onclick = async () => { const id = it.closest('.card').dataset.id; open = open === id ? null : id; renderReview(); });
  wireActions(renderReview);
}

// ---------- week ----------
let weekOffset = 0;
async function renderWeek() {
  const all = (await api('/entries?kind=event')).filter(e => e.ownerId === me.id);
  const base = new Date(cfg.today + 'T12:00:00'); base.setDate(base.getDate() - ((base.getDay() + 6) % 7) + weekOffset * 7);
  const days = [...Array(7)].map((_, i) => { const d = new Date(base); d.setDate(d.getDate() + i); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });   // local dates, not UTC
  const counts = Object.fromEntries(me.calCats.map(c => [c, !/hold|personal/i.test(c)]));
  const hrs = (a, b) => a && b ? Math.max(0, (+b.slice(0, 2) * 60 + +b.slice(3) - +a.slice(0, 2) * 60 - +a.slice(3)) / 60) : 0;
  const wk = all.filter(e => days.includes(e.date));
  const plan = wk.filter(e => counts[e.category] !== false).reduce((s, e) => s + hrs(e.start, e.end), 0);
  const act = wk.filter(e => counts[e.category] !== false).reduce((s, e) => s + (e.actual_start && e.actual_end ? hrs(e.actual_start, e.actual_end) : e.done === 'Y' ? hrs(e.start, e.end) : 0), 0);
  $('#view').innerHTML = `<div class="row" style="align-items:center"><button class="btn alt sm" id="pw">‹</button><b style="text-align:center">Week of ${days[0]}</b><button class="btn alt sm" id="nw">›</button></div>
  <div class="sum" style="margin-top:8px"><div><b>${plan.toFixed(2)}</b><span class="mute">planned hrs</span></div><div><b>${act.toFixed(2)}</b><span class="mute">actual hrs</span></div></div>
  ${days.map(d => { const ev = wk.filter(e => e.date === d).sort((a, b) => (a.start || '').localeCompare(b.start || '')); return `<h2>${new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}</h2>${ev.map(e => `<div class="card"><b>${esc(e.title)}</b><span class="mute">${e.start || '?'}–${e.end || '?'} · ${esc(e.category)} ${e.done === 'Y' ? '· done' : ''}</span>${(e.flags || []).map(f => `<div class="flag">⚑ ${esc(f.msg)}</div>`).join('')}</div>`).join('') || '<div class="mute">No events</div>'}`; }).join('')}`;
  $('#pw').onclick = () => { weekOffset--; renderWeek(); }; $('#nw').onclick = () => { weekOffset++; renderWeek(); };
}

// ---------- rocks ----------
async function renderRocks() {
  const rocks = await api('/rocks'), edit = can.rocks();
  $('#view').innerHTML = `<p class="mute">3–7 Rocks for the 13-week quarter.${edit ? '' : ' Only a manager or the CEO can change them.'}</p>
  <div id="rl">${rocks.map((r, i) => `<div class="card" data-i="${i}"><label>Rock ${i + 1}</label><input data-f="title" value="${esc(r.title)}" ${edit ? '' : 'disabled'}>
    <div class="row"><div><label>Due</label><input data-f="due" type="date" value="${esc(r.due)}" ${edit ? '' : 'disabled'}></div><div><label>Status</label><select data-f="status" ${edit ? '' : 'disabled'}>${STATUSES.map(s => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div></div>
    <label>Notes</label><input data-f="notes" value="${esc(r.notes)}" ${edit ? '' : 'disabled'}></div>`).join('') || '<div class="card mute">No Rocks yet.</div>'}</div>
  ${edit ? '<div class="row"><button class="btn alt" id="addr">Add Rock</button><button class="btn" id="saver">Save</button></div>' : ''}`;
  if (!edit) return;
  const collect = () => [...document.querySelectorAll('#rl .card[data-i]')].map(c => Object.fromEntries([...c.querySelectorAll('[data-f]')].map(i => [i.dataset.f, i.value])));
  $('#addr').onclick = async () => { if (rocks.length >= 7) return toast('Maximum 7 Rocks'); await api('/rocks', { method: 'PUT', json: [...collect(), { title: '' }] }); renderRocks(); };
  $('#saver').onclick = async () => { await api('/rocks', { method: 'PUT', json: collect().filter(r => r.title) }); toast('Saved'); renderRocks(); };
}

// ---------- more ----------
// V3: People grouped by organisation, each with an Edit form (name, organisation, title, role, profile, usual language, new PIN).
let editPerson = null;
// V0.21.8: the latest lines of the audit log (the admin: everyone; managers and C-suite: their own organisation), folded away
const auditList = (recs) => recs.length ? `<details style="margin-top:6px"><summary>Show the latest ${Math.min(50, recs.length)}</summary>${recs.slice(0, 50).map(r => `<div class="mute" style="font-size:calc(13px*var(--fs,1))">${esc(new Date(r.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · ${esc(r.who || 'SaDina')} · ${esc(r.action)}</div>`).join('')}</details>` : '';
const ROLE_LABEL = { worker: 'Worker', bookkeeper: 'Bookkeeper', manager: 'Manager', ceo: 'C-suite', admin: 'Admin' };   // V0.13: "CEO" is now "C-suite"
function peopleCard(users, roles) {
  // V0.12: first and last name; role from the roles list; only the admin edits. Managers see their organisation's people and can download each person's full Excel file.
  // V0.14: managers edit users in their organisation; the admin edits everyone, and alone edits admins and switches users off.
  const edit = me.perms?.editPeople, admin = can.admin(), boss = can.orgAdmin(), mayEdit = (u) => edit && (admin || u.role !== 'admin'), orgName = (u) => u.org || 'No organisation set';
  const orgs = [...new Set(users.map(orgName))].sort((a, b) => (a === 'No organisation set') - (b === 'No organisation set') || a.localeCompare(b));
  const orgList = '';
  // V0.21.8: the admin picks the organisation from a list (or adds a new one on purpose), so a typo cannot put someone in an organisation
  // of their own; everyone else adds people to their own organisation only.
  const orgField = (attr, v) => admin ? `<select ${attr} data-orgsel>${[...new Set([...(cfg.orgs || []), v].filter(Boolean))].sort().map(o => `<option value="${esc(o)}" ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}<option value="__new">New organisation…</option></select>`
    : `<input ${attr} value="${esc(v || '')}" readonly>`;
  const consent = (u) => u.fpic === 'declined' ? ' <span class="pill rejected">said no to consent</span>' : u.fpic === 'waiting' ? ' <span class="pill none">consent not answered yet</span>' : '';
  const sel = (name, opts, v) => `<select name="${name}">${opts.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  // V0.18 (review 1): only the admin gives the C-suite and Bookkeeper roles, and nobody but the admin changes their own role
  const MGR = ['bookkeeper', 'manager', 'ceo', 'admin'], roleOpts = roles.filter(r => admin || r.base !== 'admin').map(r => [r.name, r.name]);
  const rolesFor = (u) => admin ? roleOpts : roles.filter(r => r.name === u.roleLabel || !['admin', 'ceo', 'bookkeeper'].includes(r.base)).map(r => [r.name, r.name]);
  const fixedRole = (u) => !admin && (u.id === me.id || ['ceo', 'bookkeeper'].includes(u.role));
  const pwOk = (u) => admin || u.id === me.id || !MGR.includes(u.role), profiles = [['full', 'Voice and text'], ['voice', 'Voice only']];
  const langs = Object.entries(LANG_SHORT);
  const form = (u) => `<div class="card" style="background:#fffdf3" data-pform="${u.id}">
    <div class="row"><div><label>First name</label><input name="firstName" value="${esc(u.firstName)}"></div><div><label>Last name</label><input name="lastName" value="${esc(u.lastName)}"></div></div>
    <label>Email (used to sign in)</label><input name="email" type="email" autocapitalize="off" value="${esc(u.email || '')}" placeholder="name@example.com">
    <label>Mobile (for the invite by text message)</label><input name="phone" type="tel" inputmode="tel" value="${esc(u.phone || '')}" placeholder="+679 912 3456"><label>Organisation</label>${orgField('name="org"', u.org || '')}
    <label>Title</label><input name="title" value="${esc(u.title || '')}" placeholder="Operations Associate">
    <div class="row"><div><label>Role</label>${fixedRole(u) ? `<input value="${esc(u.roleLabel)}" readonly title="Only the admin can change this role">` : sel('roleName', rolesFor(u), u.roleLabel)}</div><div><label>Profile</label>${sel('profile', profiles, u.profile === 'text' ? 'full' : u.profile)}</div></div>
    <label>Usual language${/matanataki/i.test(u.org || '') ? (cfg.englishOnly ? ' (Matanataki is in English for now)' : ' (chat messages reach them in this)') : ''}</label>${sel('lang', langs, u.lang)}
    <label>SaDina's voice${u.profile === 'voice' ? ' (reads their messages and read-backs to them)' : ''}</label>${sel('voice', [['', 'Chosen on their phone'], ...Object.entries(VOICES).map(([k, x]) => [k, x.label])], u.voice || '')}
    ${pwOk(u) ? `<label>New password (leave empty to keep)</label><input name="pin" type="text" autocomplete="off" autocapitalize="off" placeholder="At least 8 characters">` : `<div class="mute" style="margin-top:8px">To give a manager a new password, tap Send invite: the link goes to their own email or phone.</div>`}
    ${boss && u.id !== me.id ? `<label class="switch go" style="font-weight:600"><input type="checkbox" name="active" ${u.active ? 'checked' : ''} style="accent-color:var(--ok)"> Can sign in</label>` : ''}
    <div class="row" style="margin-top:8px"><button class="btn sm" data-psave="${u.id}">Save</button><button class="btn alt sm" data-pedit="${u.id}">Cancel</button></div></div>`;
  return `<div class="card org"><b>Users</b>${orgList}
    ${orgs.map(o => `<h3>${esc(o)}</h3>${users.filter(u => orgName(u) === o).map(u => `<div class="person"><div class="top"><div class="pwho">${avatar(u)}<div><b>${esc(u.firstName)} ${esc(u.lastName)}</b>${u.id !== me.id && (admin || (u.org || '') === (me.org || '')) ? ` <button class="linkbtn" data-person="${esc(u.id)}">Records ›</button>` : ''}${u.active ? '' : ' <span class="pill none">off</span>'}${consent(u)}<div class="mute">${esc(u.roleLabel)}${u.title ? ' · ' + esc(u.title) : ''} · ${u.profile === 'voice' ? 'voice only' : 'voice and text'}</div>${u.email || u.phone ? `<div class="mute">${esc([u.email, u.phone].filter(Boolean).join(' · '))}</div>` : ''}</div></div></div>
      ${mayEdit(u) && u.profile === 'voice' ? `<button class="btn sm" data-toboth="${u.id}" style="margin:4px 0">Switch ${esc(u.firstName || u.name)} to voice and text</button>` : ''}
      ${mayEdit(u) ? `<div class="acts"><button class="btn alt sm" data-pedit="${u.id}">✎ Edit</button><button class="btn alt sm" data-invite="${u.id}">Send invite</button><button class="btn alt sm" data-signout="${u.id}">Sign out everywhere</button>${admin && u.id !== me.id && u.role !== 'admin' && /matanataki/i.test(u.org || '') ? `<button class="btn bad sm" style="color:#fff" data-uremove="${u.id}">Remove</button>` : ''}
      ${boss ? `<label class="switch go" style="margin:0 0 0 auto"><input type="checkbox" data-auto="${u.id}" ${(u.autonomy || 0) >= 1 ? 'checked' : ''} aria-label="Assistant for ${esc(u.firstName || u.name)}"><span>Assistant</span></label>` : ''}</div>` : ''}
      ${editPerson === u.id ? form(u) : ''}
</div>`).join('')}`).join('')}
    ${edit ? `<div id="u-link" style="margin-top:8px"></div>
    <h3>Add a user</h3><div class="row"><div><label>First name</label><input id="u-first"></div><div><label>Last name</label><input id="u-last"></div></div>
    <label>Email (used to sign in)</label><input id="u-email" type="email" autocapitalize="off" placeholder="name@example.com">
    <label>Mobile (the invite goes by text message too)</label><input id="u-phone" type="tel" inputmode="tel" placeholder="+679 912 3456"><label>Organisation</label>${orgField('id="u-org"', me.org || '')}<label>Title</label><input id="u-title" placeholder="Cafe Manager">
    <div class="row"><div><label>Role</label><select id="u-role">${rolesFor({ roleLabel: "" }).map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join('')}</select></div><div><label>Profile</label><select id="u-profile">${profiles.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div></div>
    <label>Usual language</label><select id="u-lang">${langs.map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select>
    <label>Password (optional: the invite link signs them in, then they choose one)</label><input id="u-pin" type="text" autocomplete="off" autocapitalize="off" placeholder="At least 8 characters"><button class="btn" id="u-add" style="margin-top:8px;width:100%">Add user</button>
` : ''}</div>`;
}
const BASE_LABEL = { worker: 'Worker', bookkeeper: 'Bookkeeper', manager: 'Manager', ceo: 'C-suite', admin: 'Admin' };
function rolesCard(roles) {   // V0.12: roles and what each one can do. V0.14: managers can add them too.
  return `<div class="card"><b>Roles</b><div class="mute">Three levels: users (Worker), managers (Bookkeeper, Manager and C-suite) and the admin. Only a Bookkeeper marks money paid, and only C-suite signs off the month. Add your own role, for example "Cafe lead" that works like Manager.</div>
    ${roles.map(r => `<div class="item" style="cursor:default;padding:6px 0"><div><b>${esc(r.name)}</b><span class="mute">${r.builtIn ? 'main role' : 'works like ' + esc(BASE_LABEL[r.base])} · ${r.people} ${r.people === 1 ? 'person' : 'people'}</span></div>
      ${r.builtIn ? '' : `<span><select data-rbase="${esc(r.name)}" style="width:auto;padding:4px 6px">${['worker', 'bookkeeper', 'manager', 'ceo'].map(b => `<option value="${b}" ${b === r.base ? 'selected' : ''}>Like ${BASE_LABEL[b]}</option>`).join('')}</select> <button class="btn alt sm" data-rren="${esc(r.name)}">Rename</button> ${r.people ? '' : `<button class="btn bad sm" data-rdel="${esc(r.name)}">Remove</button>`}</span>`}</div>`).join('')}
    <h3>Add a role</h3><div class="row"><div><label>Name</label><input id="r-name" placeholder="Cafe lead"></div><div><label>Works like</label><select id="r-base">${['worker', 'bookkeeper', 'manager', 'ceo'].map(b => `<option value="${b}">${BASE_LABEL[b]}</option>`).join('')}</select></div></div>
    <button class="btn" id="r-add" style="width:100%;margin-top:8px">Add role</button></div>`;
}
// V0.14: Settings (the cog), in this order: your name; speak questions out loud; voices; use recordings to help SaDina learn;
// profile and language; Users (managers and the admin); sign out. Your own details and password are under Account.
// V0.20 (review 23): each organisation's own spreadsheets: colours, the Timesheet and Schedule columns, and the daily report's parts
async function sheetStyleCard(org) {
  let r; try { r = await api('/sheets/style' + (org != null ? '?org=' + encodeURIComponent(org) : '')); } catch (e) { return toast(e.message); }
  const st = r.style, pick = { theme: st.theme, hide: { Timesheet: [...st.hide.Timesheet], Schedule: [...st.hide.Schedule] }, daily: [...st.daily] };
  let rtype = r.reportType;   // V0.21: Hospitality or General
  const draw = () => {
    $('#ss-box').innerHTML = `${r.orgs ? `<label>Organisation</label><select id="ss-org">${r.orgs.map(o => `<option value="${esc(o)}" ${o === r.org ? 'selected' : ''}>${esc(o || 'No organisation')}</option>`).join('')}</select>` : ''}
      <label>Type of daily report</label><select id="ss-rtype">${(r.reportTypes || []).map(([k, l]) => `<option value="${k}" ${k === rtype ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
      <div class="mute">Hospitality: sales, cash check, kitchen, VAT. General: payments, reimbursements, petty cash, staff hours and comments, plus a monthly report. Nothing saved is lost when you switch.</div>
      <label>Colours</label><div class="sswatch">${r.themes.map(t => `<button class="${pick.theme === t.key ? 'on' : ''}" data-th="${t.key}" title="${esc(t.name)}"><i style="background:#${t.band}"></i><i style="background:#${t.head}"></i><span>${esc(t.name)}</span></button>`).join('')}</div>
      ${['Timesheet', 'Schedule'].map(n => `<label>${n} columns <span class="mute">(tap to leave one out)</span></label><div class="chips sscols">${r.columns[n].map(c => `<button class="chip ${pick.hide[n].includes(c) ? 'off' : 'on'}" data-col="${n}" data-c="${esc(c)}">${pick.hide[n].includes(c) ? '' : '✓ '}${esc(c)}</button>`).join('')}</div>`).join('')}
      <label>Daily report front page</label><div class="chips sscols">${r.dailyParts.map(d => `<button class="chip ${pick.daily.includes(d.key) ? 'off' : 'on'}" data-dp="${d.key}">${pick.daily.includes(d.key) ? '' : '✓ '}${esc(d.label)}</button>`).join('')}</div>
      <div class="mute" style="margin-top:6px">Name and Date always show.${st.updatedBy ? ` Last changed by ${esc(st.updatedBy)}.` : ''}</div>
      <button class="btn" id="ss-save" style="width:100%;margin-top:10px">Save for ${esc(r.org || 'No organisation')}</button>`;
    $('#ss-org')?.addEventListener('change', (e) => sheetStyleCard(e.target.value));
    $('#ss-rtype').onchange = (e) => { rtype = e.target.value; };
    document.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { pick.theme = b.dataset.th; draw(); });
    document.querySelectorAll('[data-col]').forEach(b => b.onclick = () => { const l = pick.hide[b.dataset.col], c = b.dataset.c; pick.hide[b.dataset.col] = l.includes(c) ? l.filter(x => x !== c) : [...l, c]; draw(); });
    document.querySelectorAll('[data-dp]').forEach(b => b.onclick = () => { const k = b.dataset.dp; pick.daily = pick.daily.includes(k) ? pick.daily.filter(x => x !== k) : [...pick.daily, k]; draw(); });
    $('#ss-save').onclick = async () => { try { await api('/sheets/style', { method: 'PUT', json: { org: r.org, ...pick } });
      if (rtype !== r.reportType) { await api('/daily/setup?org=' + encodeURIComponent(r.org), { method: 'PUT', json: { org: r.org, reportType: rtype } }); r.reportType = rtype; if ((r.org || '') === (me.org || '')) me.dailyType = rtype; }
      toast(`✓ Saved. ${r.org || 'Their'} downloads use it now.`); } catch (e) { toast(e.message); } };
  };
  draw();
}
// V0.18 (review 8): the admin sees when the data was last copied, and where
// V0.22.1: after Matanataki has started from zero, its records are archived, never deleted. The words on the screen say so.
const archOn = () => !!(cfg.noVat && cfg.started);
const aw = (s, on = archOn()) => on ? s.replace(/ The photo goes too\./, '').replace(/ This cannot be undone\./, ' It goes to the archive, and can be put back.').replace(/ for good/g, '').replace(/ It is gone for them too\./, ' It can be put back.').replace(/Deleted/g, 'Archived').replace(/Delete/g, 'Archive') : s;
async function archiveCard() {
  const box = $('#arch-list'); let list; try { list = await api('/archive'); } catch (e) { return toast(e.message); }
  const K = { receipt: 'Receipt', shift: 'Schedule', message: 'Message', group: 'Group chat', note: 'Note', report: 'Daily report' };
  box.innerHTML = list.map(a => `<div class="item" style="cursor:default"><span><b>${esc(K[a.kind] || a.kind)}</b><br>${esc(a.label)}<br><span class="mute">${esc(a.by)} · ${esc(dname(a.at.slice(0, 10)))}</span></span><button class="btn alt sm" data-arest="${esc(a.id)}">Put back</button></div>`).join('') || '<p class="mute">Nothing is archived.</p>';
  box.querySelectorAll('[data-arest]').forEach(b => b.onclick = async () => { try { await api(`/archive/${b.dataset.arest}/restore`, { method: 'POST', json: {} }); toast('Put back'); } catch (e) { toast(e.message); } archiveCard(); });
}
function backupCard(b) {
  const when = b.at ? new Date(b.at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : 'never';
  return `<div class="card"><b>Backup</b>
    <div class="${b.stale ? 'warnbox' : 'mute'}" style="margin-top:6px">${b.stale ? '⚠ ' : '✓ '}Last backup: ${esc(when)}${b.error ? `. The last try did not work: ${esc(b.error)}` : ''}</div>
    <div class="mute">Copies go to ${esc(b.dest)}. SaDina makes one by itself every day while it runs.</div>
    <div class="${b.encrypted ? 'mute' : 'warnbox'}" style="margin-top:6px">${b.encrypted ? `🔒 Encrypted (key ${esc(b.keyId || 'set')}). Nobody can open these copies without the key, so keep it in a password manager.` : '🔓 Not encrypted. Anyone who gets the backup folder can read it. Ask for help to run npm run backup-key and set BACKUP_KEY.'}</div>
    ${b.sameDisk ? '<div class="mute">This folder is on the same Mac, so it does not help if the Mac is lost. Ask for help to point BACKUP_DIR at an external drive or iCloud Drive.</div>' : ''}
    <button class="btn alt" id="bk-now" style="width:100%;margin-top:8px">Back up now</button></div>
    <div class="card"><b>Matanataki launch</b><div class="mute" style="margin-top:6px">${cfg.started ? `✓ Matanataki started from zero on ${esc(new Date(cfg.started).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}. This cannot be done again.` : 'Starts Matanataki from zero. This can be done only once. Only the people and the setup stay. Other organisations are not touched. A backup is made first.'}</div>
    ${cfg.started ? '' : `<button class="btn bad" id="launch-clear" style="color:#fff;width:100%;margin-top:8px">Start Matanataki from zero</button>`}</div>`;
}
// ---------- V0.21.2: Report a problem (everyone) and Problems (the admin) ----------
const SCREEN_NAME = { home: 'Home', chat: 'Chat', receipts: 'Receipts', time: 'Schedule & timesheets', daily: 'Daily Report', gmonth: 'Monthly Report', vat: 'VAT', notes: 'Notes', files: 'Shares', account: 'Account', person: 'Person', people: 'Users' };
function problemCards() {
  return `<div class="card" id="pb-card"><b>🐞 Report a problem</b><div class="mute">Something wrong or confusing? Say what happened. Take a screenshot on your phone first if you can, then add it here. The admin gets it as a chat message.</div>
    <textarea id="pb-text" rows="3" placeholder="What went wrong? What did you expect?" style="margin-top:8px"></textarea>
    <label class="btn alt sm" style="margin-top:6px;display:inline-block">📷 Add a screenshot<input type="file" id="pb-img" accept="image/*" hidden></label> <span class="mute" id="pb-imgname"></span>
    <button class="btn" id="pb-send" style="width:100%;margin-top:8px">Send report</button>
    <div class="mute" style="margin-top:6px">SaDina adds which screen you were on (${esc((lastScreen === 'receipts' ? rxName() : SCREEN_NAME[lastScreen]) || lastScreen)}), the version, your phone, and the last error.</div>
    <div id="pb-mine"></div></div>
  ${me.role === 'admin' ? `<div class="card"><b>Problems</b> <span id="pb-count"></span><div class="mute">Reports from the team, newest first. Mark one fixed and the person gets a chat message.</div><div id="pb-all"><div class="mute">Loading…</div></div></div>` : ''}`;
}
async function wireProblems() {
  const img = $('#pb-img'); if (!img) return;
  img.onchange = () => { $('#pb-imgname').textContent = img.files[0] ? '✓ ' + img.files[0].name : ''; };
  $('#pb-send').onclick = async () => {
    const text = $('#pb-text').value.trim(); if (!text) return toast('Say or type what went wrong');
    const fd = new FormData(); fd.append('text', text); fd.append('screen', (lastScreen === 'receipts' ? rxName() : SCREEN_NAME[lastScreen]) || lastScreen); fd.append('ua', navigator.userAgent); fd.append('lastError', lastProblem); fd.append('size', `${innerWidth}x${innerHeight}`);
    if (img.files[0]) fd.append('image', img.files[0]);
    const b = $('#pb-send'); b.disabled = true; b.textContent = 'Sending…';
    try { await api('/problems', { method: 'POST', body: fd }); toast('Sent. Thank you!'); $('#pb-text').value = ''; img.value = ''; $('#pb-imgname').textContent = ''; } catch (e) { toast(e.message); }
    b.disabled = false; b.textContent = 'Send report'; drawProblems();
  };
  drawProblems();
}
async function drawProblems() {
  let r; try { r = await api('/problems'); } catch { return; }
  const pic = (p) => p.photo ? `<a href="/api/problems/${encodeURIComponent(p.id)}/image?${fileQ()}" target="_blank" rel="noopener"><img class="pbthumb" alt="Screenshot" src="/api/problems/${encodeURIComponent(p.id)}/image?${fileQ()}"></a>` : '';
  const when = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  if (!r.admin && $('#pb-mine')) $('#pb-mine').innerHTML = r.problems.length ? `<div style="margin-top:10px"><b>Your reports</b>${r.problems.map(p => `<div class="drow"><div>${esc(p.text)}<div class="mute">${esc(when(p.at))} · <span class="${p.status === 'fixed' ? 'pos' : ''}">${esc(p.statusLabel)}</span>${p.reply ? ` · ${esc(p.reply)}` : ''}</div></div>${pic(p)}</div>`).join('')}</div>` : '';
  if (!r.admin) return;
  $('#pb-count').innerHTML = r.open ? `<span class="obadge">${r.open}</span>` : '';
  $('#pb-all').innerHTML = r.problems.map(p => { const d = p.details || {};
    return `<div class="drow pbrow ${p.status}"><div style="flex:1;min-width:0"><b>${esc(p.by)}</b> <span class="mute">${esc(p.org)} · ${esc(when(p.at))}</span><div>${esc(p.text)}</div>
      <div class="mute">${esc([d.screen && `Screen: ${d.screen}`, d.version && `SaDina ${d.version}`, d.size, d.profile === 'voice' ? 'voice only' : ''].filter(Boolean).join(' · '))}</div>
      ${d.lastError ? `<div class="mute">Last error: ${esc(d.lastError)}</div>` : ''}${d.phone ? `<details><summary class="mute">Phone</summary><div class="mute" style="word-break:break-all">${esc(d.phone)}</div></details>` : ''}
      <div class="mute">${p.status === 'fixed' ? `<span class="pos">✓ Fixed</span> by ${esc(p.fixedBy || '')} ${esc(p.fixedAt ? when(p.fixedAt) : '')}${p.reply ? ` · "${esc(p.reply)}"` : ''}` : '<span class="bad">Open</span>'}</div>
      <div class="row" style="margin-top:6px;gap:6px">${p.status === 'open' ? `<button class="btn sm" data-pbfix="${esc(p.id)}">✓ Mark fixed</button>` : `<button class="btn alt sm" data-pbopen="${esc(p.id)}">Reopen</button>`}<button class="btn alt sm" data-pbdel="${esc(p.id)}">Delete</button></div></div>${pic(p)}</div>`; }).join('') || '<div class="mute">No problems reported. 🎉</div>';
  document.querySelectorAll('[data-pbfix]').forEach(b => b.onclick = async () => { const reply = prompt('Mark fixed. Add a note for them? (optional, e.g. "Fixed in 0.21.2, close and open SaDina")', ''); if (reply == null) return;
    try { await api(`/problems/${b.dataset.pbfix}/status`, { method: 'POST', json: { status: 'fixed', reply } }); toast('Marked fixed. They have been told.'); } catch (e) { toast(e.message); } drawProblems(); });
  document.querySelectorAll('[data-pbopen]').forEach(b => b.onclick = async () => { try { await api(`/problems/${b.dataset.pbopen}/status`, { method: 'POST', json: { status: 'open' } }); } catch (e) { toast(e.message); } drawProblems(); });
  document.querySelectorAll('[data-pbdel]').forEach(b => b.onclick = async () => { if (!confirm('Delete this report and its screenshot?')) return; try { await api(`/problems/${b.dataset.pbdel}`, { method: 'DELETE' }); } catch (e) { toast(e.message); } drawProblems(); });
}

// ---------- V0.21.3: phone alerts for chat messages ----------
// Per phone: Settings > "Alert me when a chat message comes in". On iPhone, SaDina must be on the Home Screen and opened from there.
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const deviceName = () => { const u = navigator.userAgent; return (isIOS() ? (/iPad/.test(u) ? 'iPad' : 'iPhone') : /Android/.test(u) ? 'Android phone' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows computer' : 'This device') + (/CriOS|Chrome/.test(u) && !/Edg/.test(u) ? ' (Chrome)' : /Firefox|FxiOS/.test(u) ? ' (Firefox)' : /Edg/.test(u) ? ' (Edge)' : /Safari/.test(u) ? ' (Safari)' : ''); };
const keyBytes = (s) => { const r = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
async function pushSub() { if (!pushOk()) return null; try { const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription(); } catch { return null; } }
async function pushOn() {
  if (!pushOk()) throw new Error(isIOS() && !isStandalone() ? 'On iPhone, add SaDina to the Home Screen first (Share, then Add to Home Screen), open it from there, and turn this on again.' : 'This phone or browser cannot show alerts.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Alerts are blocked for SaDina. Allow notifications for SaDina in the phone\'s Settings, then turn this on again.');
  const { publicKey } = await api('/push'), reg = await navigator.serviceWorker.ready, key = keyBytes(publicKey);
  let sub = await reg.pushManager.getSubscription();
  try { if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); }
  catch { if (sub) await sub.unsubscribe().catch(() => {}); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); }
  await api('/push/subscribe', { method: 'POST', json: { subscription: sub.toJSON(), device: deviceName() } });
}
async function pushOff() { const sub = await pushSub(); if (!sub) return; try { await api('/push/unsubscribe', { method: 'POST', json: { endpoint: sub.endpoint } }); } catch {} try { await sub.unsubscribe(); } catch {} }
// After signing in: if this phone already has alerts on, make sure they go to whoever is signed in now
async function pushRefresh() { const sub = await pushSub(); if (sub && Notification.permission === 'granted') api('/push/subscribe', { method: 'POST', json: { subscription: sub.toJSON(), device: deviceName() } }).catch(() => {}); }
async function wireAlerts() {
  const box = $('#alerts'), note = $('#alerts-note'); if (!box) return;
  const draw = async () => {
    const sub = await pushSub(), on = !!sub && pushOk() && Notification.permission === 'granted';
    let srv = null; try { srv = await api('/push'); } catch {}
    const mine = srv?.devices?.find(d => sub && d.endpoint === sub.endpoint);
    box.checked = on && !!mine;
    if (!pushOk()) note.innerHTML = isIOS() && !isStandalone() ? 'On iPhone, alerts work once SaDina is on the Home Screen: tap <b>Share</b>, then <b>Add to Home Screen</b>, open SaDina from there, and turn this on.' : 'This browser cannot show alerts.';
    else if (pushOk() && Notification.permission === 'denied') note.textContent = 'Alerts are blocked for SaDina on this phone. Allow notifications for SaDina in the phone\'s Settings.';
    else if (box.checked) note.innerHTML = `On for this ${esc(deviceName().split(' (')[0])}. Muted chats stay quiet. <button class="linkbtn" id="alerts-test">Send a test alert</button>`;
    else note.textContent = 'Off on this phone. Turn it on to hear about new messages even when SaDina is closed.';
    $('#alerts-test')?.addEventListener('click', async () => { try { await api('/push/test', { method: 'POST', json: {} }); toast('Test alert sent'); } catch (e) { toast(e.message); } });
  };
  box.onchange = async () => { const want = box.checked; box.disabled = true;
    try { if (want) { await pushOn(); toast('Alerts on'); } else { await pushOff(); toast('Alerts off'); } } catch (e) { toast(e.message); }
    box.disabled = false; draw(); };
  draw();
}
async function openChatFrom(id) {
  if (me?.profile === 'voice') return;
  let t = null; try { const r = await api('/chat/threads'); t = [...r.threads, ...(r.archived || [])].find(x => x.id === id); } catch {}
  chatThread = { id, name: t?.name || 'Chat', group: !!t?.group }; go('chat');
}

// ---------- V0.21.3: types of work ("Tell me about your shift"), per organisation ----------
let wtOrg = null;
async function drawWorkTypesCard() {
  const box = $('#wt-card'); if (!box) return;
  let r; try { r = await api('/worktypes' + (wtOrg != null ? '?org=' + encodeURIComponent(wtOrg) : '')); } catch { return; }
  if (!r.canEdit) return;
  box.innerHTML = `<div class="card"><b>Types of work</b><div class="mute">What people pick when they say what they worked on. It shows on timesheets and the Daily Report. One per line.</div>
    ${r.orgs ? `<select id="wt-org" style="margin-top:8px">${r.orgs.map(o => `<option ${o === r.org ? 'selected' : ''}>${esc(o || '(no organisation)')}</option>`).join('')}</select>` : `<div class="mute">${esc(r.org)}</div>`}
    <textarea id="wt-list" rows="6" style="margin-top:8px">${esc(r.types.join('\n'))}</textarea>
    <div class="row" style="margin-top:8px"><button class="btn sm" id="wt-save">Save types of work</button><button class="btn alt sm" id="wt-reset">Back to the usual list</button></div></div>`;
  $('#wt-org')?.addEventListener('change', (e) => { wtOrg = e.target.value; drawWorkTypesCard(); });
  const save = async (types) => { try { await api('/worktypes', { method: 'PUT', json: { types, ...(r.orgs ? { org: r.org } : {}) } }); toast('Types of work saved'); drawWorkTypesCard(); } catch (e) { toast(e.message); } };
  $('#wt-save').onclick = () => save($('#wt-list').value.split('\n'));
  $('#wt-reset').onclick = () => { if (confirm(`Go back to: ${r.defaults.join(', ')}?`)) save(r.defaults); };
}

// ---------- V0.21.4: photos and videos (Chat and Notes), and the media viewer ----------
const mediaUrl = (id) => `/api/media/${encodeURIComponent(id)}${tokenQ()}`;
function mediaHtml(md, small) {
  if (md.kind === 'photo') return `<button class="mmedia ${small ? 'small' : ''}" data-media="${esc(md.id)}" data-mk="photo" aria-label="Open photo"><img alt="Photo" loading="lazy" src="${mediaUrl(md.id)}"></button>`;
  if (md.kind === 'video') return small ? `<button class="mmedia small vid" data-media="${esc(md.id)}" data-mk="video" aria-label="Play video">🎥 Video ▶</button>`
    : `<video class="mvideo" controls playsinline preload="metadata" src="${mediaUrl(md.id)}#t=0.1"></video><button class="msave" data-msave="${esc(md.id)}" data-mk="video">⬇ Save video</button>`;   // V0.21.7
  return '<span class="mute">(photo or video no longer here)</span>';
}
function wireMedia(root) { root?.querySelectorAll('[data-media]').forEach(b => b.onclick = (e) => { e.stopPropagation(); showMedia(b.dataset.media, b.dataset.mk); });
  root?.querySelectorAll('[data-msave]').forEach(b => b.onclick = (e) => { e.stopPropagation(); saveMedia(b.dataset.msave, b.dataset.mk); }); }
// V0.21.7: save a photo or video from a chat or a note. On a phone the share menu opens ("Save Image" / "Save Video" puts it in Photos);
// on a computer it goes to Downloads. The file is named "SaDina photo 2026-12-11 14.30.jpg".
async function saveMedia(id, kind) {
  let file;
  try {
    file = await withBusy(kind === 'video' ? 'Getting the video' : 'Getting the photo', async () => {
      const r = await fetch(mediaUrl(id) + '&dl=1'); if (!r.ok) throw new Error(r.status === 404 ? 'That photo or video is no longer here.' : 'Could not get it. Check the connection and try again.');
      const name = decodeURIComponent((r.headers.get('content-disposition') || '').match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i)?.[1] || '') || `SaDina ${kind === 'video' ? 'video.mp4' : 'photo.jpg'}`, blob = await r.blob();
      return new File([blob], name, { type: blob.type || (kind === 'video' ? 'video/mp4' : 'image/jpeg') });
    });
  } catch (e) { return toast(e.message); }
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return offerShare(file);
  saveFile(file);
}
function showMedia(id, kind) {
  document.querySelector('.lightbox')?.remove();
  const el = document.createElement('div'); el.className = 'lightbox'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', kind === 'video' ? 'Video' : 'Photo');
  el.innerHTML = `<div class="lbbar"><span>${kind === 'video' ? 'Video' : 'Photo'}</span><button class="lbbtn" id="lb-save">⬇ Save</button><button class="lbbtn" id="lb-x" aria-label="Close">✕</button></div>
    <div class="lbimg">${kind === 'video' ? `<video controls playsinline autoplay src="${mediaUrl(id)}" style="max-width:100%;max-height:100%;margin:auto"></video>` : `<img alt="Photo" src="${mediaUrl(id)}">`}</div>`;
  document.body.appendChild(el);
  const close = () => { el.remove(); document.removeEventListener('keydown', key); }, key = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key); el.querySelector('#lb-x').onclick = close; el.querySelector('#lb-save').onclick = () => saveMedia(id, kind); el.onclick = (e) => { if (e.target === el) close(); };
  const img = el.querySelector('img'); if (img) img.onclick = () => img.classList.toggle('big');
}
// Photos are made smaller on the phone first; videos go as they are (up to 60 MB)
async function uploadMedia(f) {
  const video = /^video\//.test(f.type) || /\.(mov|mp4|m4v|webm|3gp)$/i.test(f.name || '');
  if (video && f.size > 60 * 1024 * 1024) { toast(`That video is ${Math.round(f.size / 1048576)} MB. The limit is 60 MB, about a minute. Send a shorter one.`); return null; }
  const fd = new FormData();
  try { fd.append('file', video ? f : await shrinkPhoto(f, { maxSide: 2000 }), video ? (f.name || 'video.mp4') : 'photo.jpg'); } catch { fd.append('file', f); }
  try { return await withBusy(video ? 'Sending the video' : 'Sending the photo', () => api('/media', { method: 'POST', body: fd })); } catch (e) { toast(e.message); return null; }
}
// Chats list: swipe a chat left for Archive (or Unarchive in Archived), like WhatsApp
function wireChatSwipe(list) {
  const W = 96;
  document.querySelectorAll('.tswipe').forEach(row => {
    const body = row.querySelector('.thread'); let x0 = null, y0 = 0, dx = 0, drag = false, pid = null;
    const set = (v, anim) => { body.style.transition = anim ? 'transform .18s' : 'none'; body.style.transform = v ? `translateX(${v}px)` : ''; };
    body.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; drag = false; pid = e.pointerId; });
    body.addEventListener('pointermove', (e) => {
      if (x0 == null || e.pointerId !== pid) return; const mx = e.clientX - x0, my = e.clientY - y0;
      if (!drag) { if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) { x0 = null; return; } if (Math.abs(mx) < 10) return; drag = true;
        document.querySelectorAll('.tswipe.opened').forEach(o => { if (o !== row) { o.classList.remove('opened'); o.querySelector('.thread').style.transform = ''; } }); try { body.setPointerCapture(pid); } catch {} }
      dx = Math.min(0, Math.max(-W - 20, (row.classList.contains('opened') ? -W : 0) + mx)); set(dx);
    });
    const end = () => { if (x0 == null) return; x0 = null; if (!drag) return; const on = dx < -W / 2; row.classList.toggle('opened', on); set(on ? -W : 0, true); row._swiped = Date.now(); };
    body.addEventListener('pointerup', end); body.addEventListener('pointercancel', end);
    row.querySelector('[data-tarch]').onclick = async (ev) => { ev.stopPropagation(); const t = list.find(x => x.id === row.dataset.tsw); if (!t) return;
      try { await api(`/chat/${encodeURIComponent(t.id)}/prefs`, { method: 'POST', json: { archived: !chatArchived } }); toast(chatArchived ? 'Back in your chats' : 'Archived. Find it under Archived at the top of Chats.'); } catch (e) { toast(e.message); }
      renderChat(); };
  });
}

// ---------- V0.21.4: "A new version is ready", like a phone update, and What's new ----------
// The open app checks the version every few minutes and whenever it comes back on screen. A new one shows a bar with Update;
// after the update, What's new shows once. Account shows the version and the date it came out.
let updateBar = false;
async function checkVersion() {
  if (!cfg?.version || updateBar) return;
  let v; try { v = await (await fetch('/api/version', { cache: 'no-store' })).json(); } catch { return; }
  if (!v?.version || v.version === cfg.version) return;
  updateBar = true; const el = document.createElement('div'); el.className = 'updbar'; el.setAttribute('role', 'status');
  el.innerHTML = `<span><b>A new version of SaDina is ready</b><small>${esc(v.version)}${v.released ? ' · ' + esc(longDate(v.released)) : ''}${v.notes?.[0] ? ' · ' + esc(v.notes[0]) : ''}</small></span><button class="btn sm" id="upd-go">Update</button><button class="lbbtn" id="upd-x" aria-label="Later">✕</button>`;
  document.body.appendChild(el);
  el.querySelector('#upd-go').onclick = async () => { el.querySelector('#upd-go').textContent = 'Updating…'; try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update(); } catch {} location.reload(); };
  el.querySelector('#upd-x').onclick = () => { el.remove(); setTimeout(() => { updateBar = false; }, 30 * 60000); };
}
const longDate = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
async function showWhatsNew(all) {
  let v; try { v = await (await fetch('/api/version', { cache: 'no-store' })).json(); } catch { return; }
  document.querySelector('.wnsheet')?.remove();
  const list = all ? v.history : v.history.filter(r => r.version === v.version);
  const el = document.createElement('div'); el.className = 'wnsheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', "What's new");
  el.innerHTML = `<div class="wncard"><div class="wnhead"><img class="wncoin" src="/icon-192.png" alt=""><div><b>What's new in SaDina</b><small>Version ${esc(v.version)}${v.released ? ' · updated ' + esc(longDate(v.released)) : ''}</small></div></div>
    ${list.map(r => `<div class="wnver">${all ? `<b>${esc(r.version)}</b> <span class="mute">${esc(longDate(r.date))}</span>` : ''}<ul>${r.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>`).join('')}
    <button class="btn" id="wn-ok" style="width:100%">OK</button></div>`;
  document.body.appendChild(el); el.querySelector('#wn-ok').onclick = () => el.remove(); el.onclick = (e) => { if (e.target === el) el.remove(); };
}
function afterUpdate() {
  const k = 'sadina_seen_version', seen = localStorage.getItem(k);
  if (seen && seen !== cfg.version) showWhatsNew(false);   // updated since this phone last opened SaDina
  try { localStorage.setItem(k, cfg.version); } catch {}
  setInterval(checkVersion, 5 * 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
}

// ---------- V0.21.6: Metrics (the admin only), and the check-in that counts time in the app ----------
// While SaDina is open on screen, it checks in once a minute with the screen being used; nothing is sent while it is hidden.
function startPing() {
  const ping = () => { if (document.hidden || !me) return; fetch('/api/ping', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + localStorage.getItem('mpl_token') },
    body: JSON.stringify({ screen: me.profile === 'voice' ? 'voice' : tab, standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true }), keepalive: true }).catch(() => {}); };
  ping(); setInterval(ping, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) ping(); });
  startLive();
}
let metricsDays = 30;
const AREA_NAME = { home: 'Home', chat: 'Chat', notes: 'Notes', time: 'Schedule & timesheets', receipts: 'Receipts', daily: 'Daily Report', gmonth: 'Monthly Report', vat: 'VAT', files: 'Shares', account: 'Account', more: 'Settings', person: "A person's page", people: 'Users', metrics: 'Metrics', voice: 'Voice only', other: 'Other' };
async function renderMetrics() {
  if (me.role !== 'admin') return go('home');
  let m; try { m = await api('/metrics?days=' + metricsDays); } catch (e) { toast(e.message); return go('more'); }
  if (tab !== 'metrics') return;
  const t = m.tiles, hm = (min) => min >= 60 ? `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, '0')}m` : `${Math.round(min)} min`;
  const ago = (iso) => { if (!iso) return 'never'; const s = (Date.now() - Date.parse(iso)) / 1000; return s < 300 ? 'now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} days ago`; };
  const when = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const maxDay = Math.max(1, ...m.days.map(d => d.minutes)), maxScreen = Math.max(1, ...m.screens.map(s => s.minutes)), maxCountry = Math.max(1, ...m.countries.map(c => c.minutes));
  $('#view').innerHTML = backBar('Metrics') + `
    <div class="chips" style="margin:-2px 0 10px">${[7, 14, 30, 90].map(n => `<button class="chip ${n === metricsDays ? 'on' : ''}" data-mdays="${n}">Last ${n} days</button>`).join('')}</div>
    ${m.estimatedBefore ? `<div class="dwarn">Before ${esc(dname(m.estimatedBefore.slice(0, 10)))}, time and visits are <b>estimated</b> from what people did (receipts, clock, shifts, chat, notes, Daily Report). Countries and devices start from then.</div>` : ''}
    <div class="mtiles">
      <div><small>Used SaDina</small><b>${t.activePeople}<span> of ${t.people}</span></b></div>
      <div><small>Time in SaDina</small><b>${hm(t.minutes)}</b><span>${t.sessions} visits · ${t.avgSession} min each</span></div>
      <div><small>Sign-ins</small><b>${t.signIns}</b><span class="${t.failed ? 'neg' : ''}">${t.failed} failed</span></div>
      <div><small>On now</small><b>${t.onlineNow}</b><span>${t.countries} ${t.countries === 1 ? 'country' : 'countries'}</span></div></div>
    <div class="card"><b>Each day</b> <span class="mute">time in SaDina · people</span>
      <div class="mbars">${m.days.map(d => `<div class="mbar" title="${esc(d.day)}: ${hm(d.minutes)}, ${d.people} people, ${d.signIns} sign-ins"><i style="height:${Math.max(2, Math.round(d.minutes / maxDay * 100))}%"></i><span>${d.people || ''}</span></div>`).join('')}</div>
      <div class="mbaraxis"><span>${esc(dname(m.period.from))}</span><span>${esc(dname(m.period.to))}</span></div></div>
    <div class="card"><b>People</b> <span class="mute">most time first</span>
      ${m.people.filter(p => p.used).map(p => `<details class="mperson"><summary><div><b>${esc(p.name)}</b> <span class="mute">${esc(p.org)}${p.role ? ' · ' + esc(p.role) : ''}</span>
          <div class="mute">${p.signIns} sign-in${p.signIns === 1 ? '' : 's'} · ${p.sessions} visit${p.sessions === 1 ? '' : 's'} · ${p.daysActive} day${p.daysActive === 1 ? '' : 's'} · last seen ${esc(ago(p.lastSeen))}</div></div>
          <div class="dright"><b>${hm(p.minutes)}</b>${p.countries.length ? `<span>${p.countries.map(c => c.flag).join(' ')}</span>` : ''}</div></summary>
        <div class="mute" style="padding:4px 2px 8px">${p.estimatedMinutes ? `${hm(p.estimatedMinutes)} of this is estimated. ` : ''}Average visit ${p.avgSession} min.${p.failed ? ` <span class="bad">${p.failed} failed sign-in${p.failed === 1 ? '' : 's'}.</span>` : ''}<br>
          Countries: ${p.countries.length ? p.countries.map(c => `${c.flag} ${esc(c.name)}`).join(', ') : 'not recorded yet'}<br>Devices: ${p.devices.length ? esc(p.devices.join('; ')) : 'not recorded yet'}
          ${p.lastSignIn ? `<br>Last sign-in: ${esc(when(p.lastSignIn))}` : ''}</div></details>`).join('') || '<div class="mute">Nobody yet in this period.</div>'}
      ${m.neverUsed.length ? `<div style="margin-top:8px"><b>Not used in this period</b><div class="mute">${m.neverUsed.map(p => `${esc(p.name)}${p.org ? ` (${esc(p.org)})` : ''}`).join(', ')}</div></div>` : ''}</div>
    <div class="card"><b>Countries</b>${m.countries.map(c => `<div class="mrow"><span>${c.flag} ${esc(c.name)} <small class="mute">${c.people} ${c.people === 1 ? 'person' : 'people'} · ${c.signIns} sign-ins</small></span><b>${hm(c.minutes)}</b><i style="width:${Math.round(c.minutes / maxCountry * 100)}%"></i></div>`).join('') || '<div class="mute">None recorded yet.</div>'}
      <div class="mute" style="margin-top:6px">From the internet address, looked up on SaDina's own server (GeoLite2 data by MaxMind). A VPN shows the VPN's country. Visits before tracking began have no country, so they aren't in this list.</div></div>
    <div class="card"><b>Parts of SaDina used</b>${m.screens.map(s => `<div class="mrow"><span>${esc((s.screen === 'receipts' ? rxName() : AREA_NAME[s.screen]) || s.screen)} <small class="mute">${s.people} ${s.people === 1 ? 'person' : 'people'}</small></span><b>${hm(s.minutes)}</b><i style="width:${Math.round(s.minutes / maxScreen * 100)}%"></i></div>`).join('') || '<div class="mute">Nothing yet.</div>'}</div>
    <details class="card dsec" ${m.failedByName.length ? '' : ''}><summary>Recent sign-ins <span class="mute">${m.recent.length}</span>${t.failed ? ` <span class="bad">${t.failed} failed</span>` : ''}</summary>
      ${m.recent.map(l => `<div class="drow"><div><b>${esc(l.name || '?')}</b> ${l.ok ? '' : `<span class="bad">failed${l.reason ? ': ' + esc(l.reason) : ''}</span>`}<div class="mute">${esc(when(l.at))} · ${l.flag} ${esc(l.countryName)} · ${esc(l.device || '')}</div></div></div>`).join('') || '<div class="mute">None recorded yet. Sign-ins are recorded from this version on.</div>'}
      ${m.failedByName.length ? `<div style="margin-top:6px"><b>Failed sign-ins by name</b><div class="mute">${m.failedByName.map(f => `${esc(f.name)}: ${f.count}`).join(' · ')}</div></div>` : ''}</details>
    <div class="row" style="margin:4px 0 10px"><button class="btn alt" id="m-xlsx" style="flex:1">⬇ Excel</button><button class="btn alt" id="m-pdf" style="flex:1">⬇ PDF</button></div>
    <div class="mute" style="margin-bottom:12px">Only the admin sees this page. Time in SaDina counts while the app is open on screen. Sign-ins and visits are kept for 400 days.</div>`;
  document.querySelectorAll('[data-mdays]').forEach(b => b.onclick = () => { metricsDays = +b.dataset.mdays; renderMetrics(); });
  $('#m-xlsx').onclick = () => download('/metrics/export?days=' + metricsDays, 'Building the metrics');
  $('#m-pdf').onclick = () => download('/metrics/export?days=' + metricsDays + '&format=pdf', 'Building the metrics');
}

async function renderMore() {
  const mem = (me.autonomy || 0) >= 1 ? await api('/agent/memory').catch(() => []) : [];
  const assistantCard = (me.autonomy || 0) >= 1 ? `<div class="card"><b>Assistant</b>
    <input id="ag-in" placeholder="e.g. I bought fuel for $45" style="margin-top:8px"><button class="btn" id="ag-go" style="margin-top:8px">Ask</button><div id="ag-out" style="margin-top:8px"></div>
    ${mem.length ? `<div style="margin-top:10px"><b>What I remember about you</b>${mem.map(m => `<div class="item" style="padding:4px 0"><span>${esc(m.key)}: ${esc(m.value)}</span><button class="btn alt sm" data-forget="${m.id}">Forget</button></div>`).join('')}</div>` : ''}</div>` : '';
  const tog = (id, on, label) => `<label class="switch go setrow"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span>${label}</span></label>`;
  $('#view').innerHTML = backBar('Settings') + `<div class="card"><div class="setname">${avatar(me)}<div><b style="font-size:calc(19px*var(--fs,1))">${esc(me.name)}</b><div class="mute">${esc(me.roleLabel || me.role)}${me.org ? ' · ' + esc(me.org) : ''}</div></div></div>
    ${tog('speak', speakOn(), 'Speak questions out loud')}
    ${tog('alerts', false, 'Alert me when a chat message comes in')}<div class="mute" id="alerts-note" style="margin:-4px 0 6px"></div>
    <div class="setrow"><b>Text size</b>${textSizeChips()}</div>
    <div class="setrow"><b>Voice</b><div class="vgrid">${Object.entries(VOICES).map(([k, v]) => `<button class="chip ${voiceKey() === k ? 'on' : ''}" data-voice="${k}">${v.label}</button>`).join('')}</div></div>
    ${tog('consent', me.speechConsent, 'Use recordings to help SaDina learn')}
    <div class="stack" style="margin-top:10px">${me.profile === 'voice' ? `<button class="btn" id="tovoice">${micCoin()} Back to voice only</button><button class="btn alt" id="toboth">Switch to voice and text</button>` : `<button class="btn alt" id="tovoice">${micCoin()} Switch to voice only</button>`}<button class="btn alt" id="howto">Profile and language</button>
      ${me.perms?.editPeople ? `<button class="btn alt" id="users">👥 Users</button>` : ''}
      <button class="btn alt" id="out">Sign out</button></div></div>
  ${archOn() && can.orgAdmin() ? `<div class="card"><b>Archive</b><div class="mute">Receipts, notes, shifts and report lines that were taken off${me.role === 'admin' ? ', and chat messages and groups' : ''}. Nothing is deleted for good.</div><button class="btn alt" id="arch-open" style="width:100%;margin-top:8px">Show the archive</button><div id="arch-list"></div></div>` : ''}${me.role === 'admin' ? `<div class="card"><b>📊 Metrics</b><div class="mute">Who uses SaDina, how often and for how long, from which country and device, and failed sign-ins. Only you see this.</div><button class="btn alt" id="m-open" style="width:100%;margin-top:8px">Open metrics</button></div>` : ''}<div id="wt-card"></div>${problemCards()}${assistantCard}${cfg.backup ? backupCard(cfg.backup) : ''}${me.role === 'admin' ? `<div class="card"><b>Group chats</b><div class="mute">Every group, including ones you are not in. Delete removes it for everyone.</div><div id="gc-box"><button class="btn alt" id="gc-open" style="width:100%;margin-top:8px">Show the group chats</button></div></div>` : ''}${me.role === 'admin' || me.role === 'ceo' ? `<div class="card"><b>Daily report and spreadsheets</b><div class="mute">The type of daily report (Hospitality or General), and the spreadsheets' colours, columns and daily report parts, for ${me.role === 'admin' ? 'each organisation' : esc(me.org || 'your organisation')}.</div><div id="ss-box"><button class="btn alt" id="ss-open" style="width:100%;margin-top:8px">Set up the daily report and spreadsheets</button></div></div>` : ''}`;
  $('#ss-open')?.addEventListener('click', () => sheetStyleCard());
  wireProblems(); drawWorkTypesCard();
  $('#m-open')?.addEventListener('click', () => go('metrics'));
  // V0.20.1 (review 0.20): the admin's list of every group chat, with Delete
  const groupsCard = async () => { const box = $('#gc-box'); if (!box) return; let gs; try { gs = await api('/chat/groups-all'); } catch (e) { return toast(e.message); }
    box.innerHTML = gs.length ? gs.map(g => `<div class="item" style="cursor:default"><span><b>${esc(g.name)}</b><br><span class="mute">${g.members.length} people · ${g.messages} message${g.messages === 1 ? '' : 's'}</span><br><span class="mute">${esc(g.members.join(', '))}</span></span><button class="btn bad sm" data-gdel="${esc(g.id)}" data-gname="${esc(g.name)}">Delete</button></div>`).join('') : '<p class="mute">No group chats.</p>';
    box.querySelectorAll('[data-gdel]').forEach(b => b.onclick = async () => { if (!confirm(`Delete the group "${b.dataset.gname}" for everyone? All its messages and recordings are removed. This cannot be undone.`)) return;
      try { await api('/chat/groups/' + encodeURIComponent(b.dataset.gdel), { method: 'DELETE' }); toast('Group deleted'); groupsCard(); } catch (e) { toast(e.message); } }); };
  $('#gc-open')?.addEventListener('click', groupsCard);
  $('#arch-open')?.addEventListener('click', archiveCard);
  $('#launch-clear')?.addEventListener('click', async () => { try {
    const x = await api('/launch'), typed = prompt(`This deletes, for ${x.orgs.join(' and ')}:\n\n${x.receipts} receipts and petty cash records (approved and paid too)\n${x.chats} chat messages and ${x.groups} groups\n${x.notes} notes and ${x.todos} to-dos\n${x.clock} clock times and ${x.events} schedule entries\n${x.reports} daily report entries, and all Rocks\n\nThis can be done ONLY ONCE. If you need the hours for pay, download them first. People stay. A backup is made first.\n\nType Matanataki to confirm.`);
    if (typed == null) return;
    const r = await withBusy('Backing up, then clearing', () => api('/launch/clear', { method: 'POST', json: { confirm: typed } })); cfg.started = new Date().toISOString(); toast('Matanataki now starts from zero'); renderMore(); } catch (e) { toast(e.message); } });
  $('#bk-now')?.addEventListener('click', async () => { try { const r = await withBusy('Making a backup', () => api('/backup', { method: 'POST', json: {} })); cfg.backup = r.backup; toast('Backup done'); renderMore(); } catch (e) { toast(e.message); } });
  // V0.13.2: tap a voice to choose it and hear it
  wireTextSize($('#view'));
  document.querySelectorAll('[data-voice]').forEach(b => b.onclick = () => { setVoiceKey(b.dataset.voice); me.voice = b.dataset.voice; api('/me/prefs', { method: 'POST', json: { voice: b.dataset.voice } }).catch(() => {});   // V0.21.7: kept with the person
    document.querySelectorAll('[data-voice]').forEach(x => x.classList.toggle('on', x === b)); speak(b.dataset.voice.startsWith('hi') ? 'Namaste! Bula! I am SaDina.' : 'Bula! I am SaDina.', true); });
  $('#out').onclick = signOut; $('#howto').onclick = () => showWelcome(2);
  $('#tovoice').onclick = () => toVoiceOnly(); $('#toboth')?.addEventListener('click', async () => { try { await api('/me/prefs', { method: 'POST', json: { profile: 'full' } }); localStorage.setItem('sadina_wasvoice_' + me.id, '1'); boot(); } catch (e) { toast(e.message); } });
  $('#users')?.addEventListener('click', () => go('users'));
  wireAlerts();
  $('#speak').onchange = (e) => { localStorage.setItem('sadina_speak13', e.target.checked ? '1' : '0'); if (e.target.checked) speak('I will read questions out loud.'); };
  $('#consent').onchange = async (e) => { try { await api('/me/consent', { method: 'POST', json: { speech: e.target.checked } }); me.speechConsent = e.target.checked; toast(e.target.checked ? 'On' : 'Off'); } catch (err) { toast(err.message); } };
  document.querySelectorAll('[data-forget]').forEach(b => b.onclick = async () => { await api(`/agent/memory/${b.dataset.forget}`, { method: 'DELETE' }); renderMore(); });
  if ($('#ag-go')) {
    let sid = null;
    const turn = async () => {
      const text = $('#ag-in').value.trim(); if (!text) return; $('#ag-in').value = '';
      try {
        const r = await api('/agent/turn', { method: 'POST', json: { text, sessionId: sid } }); sid = r.sessionId;
        $('#ag-out').innerHTML = `<div>${esc(r.say)}</div>` + r.proposals.map(p => `<div class="item" style="padding:6px 0"><span class="mute">${esc(p.flags.join('; '))}</span><span><button class="btn sm" data-yes="${p.id}">Yes, save</button> <button class="btn alt sm" data-no="${p.id}">No</button></span></div>`).join('');
        document.querySelectorAll('[data-yes],[data-no]').forEach(b => b.onclick = async () => {
          const yes = b.dataset.yes; const c = await api('/agent/confirm', { method: 'POST', json: { sessionId: sid, proposalId: yes || b.dataset.no, answer: yes ? 'yes' : 'no' } });
          $('#ag-out').textContent = c.saved ? 'Saved.' : 'Okay, discarded.'; sid = null;
        });
      } catch (e) { toast(e.message); }
    };
    $('#ag-go').onclick = turn; $('#ag-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') turn(); });
  }
}
// V0.14: Users (was People), for managers and the admin: the list, Add user, Roles and Add a role. Making or removing admins, switching
// someone off, the assistant, the speech recordings and the full audit log are the admin's alone.
async function renderUsers() {
  if (!me.perms?.editPeople) return go('more');
  const [users, roles, a] = await Promise.all([api('/users'), api('/roles'), can.orgAdmin() ? api('/audit').catch(() => null) : null]);
  if (tab !== 'users') return;
  $('#view').innerHTML = backBar('Users') + peopleCard(users, roles) + rolesCard(roles)
    + (a ? `<div class="card"><b>Audit trail</b><div class="mute">${a.intact ? '✓ Hash chain intact' : '✕ Audit log has been altered'} · ${a.records.length} recent records${a.org ? ' for ' + esc(a.org) : ''}</div>${auditList(a.records)}</div>` : `<div class="card"><b>Audit trail</b><div class="mute">${cfg.auditIntact ? '✓ Hash chain intact' : '✕ Audit log has been altered'}. The log is for the admin, managers and C-suite.</div></div>`);
  const redraw = renderUsers;
  $('#r-add')?.addEventListener('click', async () => { try { await api('/roles', { method: 'POST', json: { name: $('#r-name').value, base: $('#r-base').value } }); toast('Role added'); redraw(); } catch (e) { toast(e.message); } });
  document.querySelectorAll('[data-rbase]').forEach(sl => sl.onchange = async () => { try { await api('/roles/' + encodeURIComponent(sl.dataset.rbase), { method: 'PATCH', json: { base: sl.value } }); toast('Saved'); } catch (e) { toast(e.message); } redraw(); });
  document.querySelectorAll('[data-rren]').forEach(b => b.onclick = async () => { const n = prompt('New name for ' + b.dataset.rren, b.dataset.rren); if (!n) return; try { await api('/roles/' + encodeURIComponent(b.dataset.rren), { method: 'PATCH', json: { name: n } }); } catch (e) { toast(e.message); } redraw(); });
  document.querySelectorAll('[data-rdel]').forEach(b => b.onclick = async () => { if (!confirm('Remove the role ' + b.dataset.rdel + '?')) return; try { await api('/roles/' + encodeURIComponent(b.dataset.rdel), { method: 'DELETE' }); } catch (e) { toast(e.message); } redraw(); });
  document.querySelectorAll('[data-pxl]').forEach(b => b.onclick = () => download('/export/person/' + b.dataset.pxl, 'Building the full file'));
  document.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person, 'users'));
  // V0.13.1: the assistant is simply on (everything it can do) or off, per person. V0.14: the admin's switch.
  document.querySelectorAll('[data-auto]').forEach(sw => sw.onchange = async () => { try { await api(`/users/${sw.dataset.auto}`, { method: 'PATCH', json: { autonomy: sw.checked ? 3 : 0 } }); toast(sw.checked ? 'Assistant on' : 'Assistant off'); if (sw.dataset.auto === me.id) me.autonomy = sw.checked ? 3 : 0; } catch (e) { sw.checked = !sw.checked; toast(e.message); } });
  // V0.13 (review note 8): the invite goes by text message and by email, with a line saying what the link does. What the server could
  // not send itself (no SMS or email service set up) is one tap away: Messages or Mail opens on this phone with the words filled in.
  const showInvite = (name, r) => {
    if (r.withheld) {   // V0.18 (review 2): another manager's link goes only to their own email or phone
      $('#u-link').innerHTML = `<div class="ask"><b>Invite for ${esc(name)}</b><div>${r.emailed || r.texted ? '✓ ' : '⚠ '}${esc(r.message)}</div>${r.problems?.length ? `<div class="mute">${esc(r.problems.join(' · '))}</div>` : ''}</div>`;
      return $('#u-link').scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    const sms = r.phone ? `sms:${encodeURIComponent(r.phone)}${/iPhone|iPad|Mac/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(r.text)}` : '';
    const mail = r.email ? `mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent(r.subject)}&body=${encodeURIComponent(r.text)}` : '';
    const done = [r.texted ? `✓ Text message sent to ${esc(r.phone)}` : '', r.emailed ? `✓ Email sent to ${esc(r.email)}` : ''].filter(Boolean);
    $('#u-link').innerHTML = `<div class="ask"><b>Invite for ${esc(name)}</b>${done.map(d => `<div>${d}</div>`).join('')}
      <div class="mute" style="margin:6px 0">${esc(r.text)}</div>
      <div class="row" style="flex-wrap:wrap">${sms && !r.texted ? `<a class="btn sm" href="${sms}">💬 Send by text message</a>` : ''}${mail && !r.emailed ? `<a class="btn sm" href="${mail}">✉ Send by email</a>` : ''}<button class="btn alt sm" id="u-copy">Copy the link</button></div>
      ${r.reachNote ? `<div class="warnbox">⚠ ${esc(r.reachNote)}</div>` : ''}
      ${!r.phone && !r.email ? '<div class="mute">Add their mobile number or email (✎ Edit) so SaDina can send it.</div>' : ''}${r.problems?.length ? `<div class="mute">${esc(r.problems.join(' · '))}</div>` : ''}</div>`;
    $('#u-copy').onclick = async () => { try { await navigator.clipboard.writeText(r.link); toast('Link copied'); } catch { prompt('Copy this link', r.link); } };
    $('#u-link').scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  document.querySelectorAll('[data-invite]').forEach(b => b.onclick = async () => { const u = users.find(x => x.id === b.dataset.invite); try { showInvite(u?.firstName || u?.name || 'them', await withBusy('Sending the invite', () => api(`/users/${b.dataset.invite}/invite`, { method: 'POST', json: {} }))); } catch (e) { toast(e.message); } });
  // V0.22.1: the admin removes someone from Matanataki
  document.querySelectorAll('[data-uremove]').forEach(b => b.onclick = async () => { const u = users.find(x => x.id === b.dataset.uremove), n = `${u.firstName} ${u.lastName}`.trim(); if (!confirm(`Remove ${n} from SaDina?\n\nThey cannot sign in and come off every list. Hours they worked stay in past reports until you start from zero. You cannot undo this in the app.`)) return; try { await api(`/users/${u.id}/remove`, { method: 'POST', json: {} }); toast(`${n} removed`); } catch (e) { toast(e.message); } redraw(); });
  document.querySelectorAll('[data-signout]').forEach(b => b.onclick = async () => { const u = users.find(x => x.id === b.dataset.signout); if (!confirm(`Sign ${u?.firstName || u?.name || 'them'} out on every phone? They sign in again with their password or a new invite.`)) return; try { const r = await api(`/users/${b.dataset.signout}/signout`, { method: 'POST', json: {} }); toast(r.sessions ? `Signed out on ${r.sessions} phone${r.sessions === 1 ? '' : 's'}` : 'They were not signed in anywhere'); } catch (e) { toast(e.message); } });
  document.querySelectorAll('[data-toboth]').forEach(b => b.onclick = async () => { try { await api('/users/' + b.dataset.toboth, { method: 'PATCH', json: { profile: 'full' } }); toast('Switched to voice and text. It shows next time their phone opens SaDina.'); redraw(); } catch (e) { toast(e.message); } });
  $('#u-add')?.addEventListener('click', async () => {
    try {
      const r = await withBusy('Adding and sending the invite', () => api('/users', { method: 'POST', json: { firstName: $('#u-first').value, lastName: $('#u-last').value, email: $('#u-email').value, phone: $('#u-phone').value, org: $('#u-org').value, title: $('#u-title').value, roleName: $('#u-role').value, profile: $('#u-profile').value, lang: $('#u-lang').value, password: $('#u-pin').value || null } }));
      toast('User added'); await redraw(); showInvite(r.user.firstName || r.user.name, r);
    } catch (e) { toast(e.message); }
  });
  document.querySelectorAll('[data-pedit]').forEach(b => b.onclick = () => { editPerson = editPerson === b.dataset.pedit ? null : b.dataset.pedit; redraw(); });
  document.querySelectorAll('[data-orgsel]').forEach(sel => { sel.dataset.was = sel.value; sel.onchange = () => {
    if (sel.value !== '__new') return (sel.dataset.was = sel.value);
    const n = (prompt('Name of the new organisation, spelled exactly as it should always appear') || '').trim().replace(/\s+/g, ' ');
    if (!n) return (sel.value = sel.dataset.was);
    const hit = [...sel.options].find(o => o.value.toLowerCase() === n.toLowerCase() && o.value !== '__new');   // already there, perhaps typed differently
    if (!hit) sel.insertAdjacentHTML('afterbegin', `<option value="${esc(n)}">${esc(n)}</option>`);
    sel.value = hit ? hit.value : n; sel.dataset.was = sel.value; if (hit) toast(`${hit.value} is already on the list`);
  }; });
  document.querySelectorAll('[data-psave]').forEach(b => b.onclick = async () => {
    const box = document.querySelector(`[data-pform="${b.dataset.psave}"]`), v = (k) => box.querySelector(`[name="${k}"]`)?.value;
    const body = { firstName: v('firstName'), lastName: v('lastName'), email: v('email'), phone: v('phone'), org: v('org'), title: v('title'), roleName: v('roleName'), profile: v('profile'), lang: v('lang'), voice: v('voice') };
    const act = box.querySelector('[name="active"]'); if (act) body.active = act.checked;
    if (v('pin')) body.password = v('pin');
    try { await api('/users/' + b.dataset.psave, { method: 'PATCH', json: body }); editPerson = null; toast('Saved'); if (b.dataset.psave === me.id) return boot(); redraw(); } catch (e) { toast(e.message); }
  });
}
// V0.14: Account (bottom right). Personal info, Sign-in and security (with a note on what happens to your data), and General.
let accOpen = null;
// ---------- V0.15.1: one person's records (managers and the admin, their own organisation): timesheet, schedule, receipts ----------
let personId = null, personTab = 'timesheet', personMonth = null, personBack = 'home', personSpan = 'week', personWeek = null, personOpenRc = null;
// V0.20.1 (review 0.20): Time, Team, "✎ Shifts" opens the person's Schedule on that week, ready to change
function openPerson(id, back, opts = {}) { personId = id; personTab = opts.tab || 'timesheet'; personMonth = null; personWeek = opts.week || null; personSpan = opts.week ? 'week' : personSpan; personOpenRc = opts.day ? 'sd:' + opts.day : null; personBack = back || tab; go('person'); }
const isoAdd = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const mondayOf = (d) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
// V0.16: SaDina coins in the tabs instead of stock emoji
// V0.18 (review 15): a day, whole: when you started and finished, each break, and the hours worked with breaks taken off
const CLOCK_KIND_LABEL = { in: 'Clock in', break_start: 'Break start', break_end: 'Break end', out: 'Finish' };
function dayParts(events = []) {
  const ev = [...events].sort((a, b) => a.local.localeCompare(b.local)), breaks = []; let open = null;
  for (const e of ev) { if (e.kind === 'break_start') open = e.local; else if (e.kind === 'break_end' && open) { breaks.push([open, e.local]); open = null; } }
  if (open) breaks.push([open, '']);
  return { started: ev.find(e => e.kind === 'in')?.local || '', finished: [...ev].reverse().find(e => e.kind === 'out')?.local || '', breaks };
}
function dayDetailHtml(d) {
  const p = dayParts(d.events), mins = d.workedMinutes ?? d.minutes ?? 0;
  if (!p.started && !p.finished) return '<div class="dayx"><div class="mute">Not clocked in on this day.</div></div>';
  return `<div class="dayx"><div class="dxl"><span>Started</span><b>${esc(p.started || '–')}</b></div>
    ${p.breaks.map(([a, b]) => `<div class="dxl"><span>Break</span><b>${esc(a)} – ${esc(b || 'still on break')}</b></div>`).join('')}
    <div class="dxl"><span>Finished</span><b>${esc(p.finished || (d.state === 'in' || d.state === 'break' ? 'still working' : '–'))}</b></div>
    <div class="dxl tot"><span>Worked${d.breakMinutes ? ` (${d.breakMinutes} min break taken off)` : ''}</span><b>${esc(d.worked || `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m`)}</b></div></div>`;
}
// V0.18 (review 13): the manager changes a day's clock times right where the day is shown. One day at a time, any week.
const FIX_REASONS = ['Forgot to clock in', 'Forgot to clock out', 'Wrong time tapped', 'Break not recorded'];
function dayEditHtml(d) {
  const ev = [...(d.events || [])].sort((a, b) => a.local.localeCompare(b.local));
  const kinds = Object.entries(CLOCK_KIND_LABEL).map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
  const newRow = (k) => `<div class="terow" data-new><select>${kinds.replace(`value="${k}"`, `value="${k}" selected`)}</select><input type="time" step="300"><button class="x" data-rowx aria-label="Take this line off">✕</button></div>`;
  return `<div class="dayx tsedit" data-tsedit="${esc(d.day)}"><b>Change ${esc(dname(d.day))}</b>
    ${ev.map(e => `<div class="terow" data-evid="${esc(e.id)}" data-was="${esc(e.local)}"><span>${CLOCK_KIND_LABEL[e.kind] || esc(e.kind)}</span><input type="time" step="300" value="${esc(e.local)}"><button class="x" data-evx aria-label="Take this time off">✕</button></div>`).join('')}
    ${ev.length ? '' : newRow('in') + newRow('out')}
    <div data-newrows></div><button class="btn alt sm" data-addtime>+ Add a time</button>
    <label>Why the change</label><div class="rqchips">${FIX_REASONS.map(t => `<button class="chip" data-why="${esc(t)}">${esc(t)}</button>`).join('')}</div><input data-reason placeholder="For example: forgot to clock out">
    <div class="row" style="margin-top:8px"><button class="btn sm" data-tssave>Save</button><button class="btn alt sm" data-tscancel>Cancel</button></div>
    <template data-newtpl>${newRow('break_start')}</template></div>`;
}
function wireDayEdit(userId, after) {
  document.querySelectorAll('[data-tsedit]').forEach(box => {
    const day = box.dataset.tsedit;
    box.addEventListener('click', (e) => e.stopPropagation());
    box.querySelector('[data-addtime]').onclick = () => { box.querySelector('[data-newrows]').insertAdjacentHTML('beforeend', box.querySelector('[data-newtpl]').innerHTML); };
    box.addEventListener('click', (e) => { const x = e.target.closest('[data-rowx]'); if (x) x.closest('.terow').remove(); const y = e.target.closest('[data-evx]'); if (y) { const r = y.closest('.terow'); r.dataset.remove = r.dataset.remove ? '' : '1'; r.style.opacity = r.dataset.remove ? .4 : 1; } });
    box.querySelectorAll('[data-why]').forEach(c => c.onclick = () => { box.querySelector('[data-reason]').value = c.dataset.why; });
    box.querySelector('[data-tscancel]').onclick = () => after(null);
    box.querySelector('[data-tssave]').onclick = async () => {
      const changes = [];
      box.querySelectorAll('[data-evid]').forEach(r => { const t = r.querySelector('input').value; if (r.dataset.remove) changes.push({ id: r.dataset.evid, remove: true }); else if (t && t !== r.dataset.was) changes.push({ id: r.dataset.evid, time: t }); });
      box.querySelectorAll('[data-new]').forEach(r => { const t = r.querySelector('input').value; if (t) changes.push({ kind: r.querySelector('select').value, time: t }); });
      if (!changes.length) return toast('Nothing changed.');
      const reason = box.querySelector('[data-reason]').value.trim(); if (!reason) return toast('Say why, for example "Forgot to clock out".');
      try { await api('/clock/override', { method: 'POST', json: { userId, day, reason, changes } }); toast('✓ Saved. They are told.'); after(null); } catch (e) { toast(e.message); }
    };
  });
}
// V0.18 (review 13): the Schedule the same way. Tap a day, change its shifts there: times, break, take one off, add one.
let shiftPlans = false;   // V0.22.4: Matanataki's shifts have room for the work planned
function shiftEditHtml(day, shifts) {
  const brk = (v) => `<select data-bmin>${[[0, 'No break'], [15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hour']].map(([m, l]) => `<option value="${m}" ${Number(v || 0) === m ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const planRow = (e) => shiftPlans ? `<label class="shplan">What will they be working on? (you can leave it blank)<textarea data-wk rows="2" maxlength="300">${esc(e?.plan || '')}</textarea></label>` : '';
  const row = (e) => `<div class="shrow" ${e ? `data-shid="${esc(e.id)}"` : 'data-shnew'}><div class="terow"><span>Start</span><input type="time" step="300" data-st value="${esc(e?.start || '')}"><button class="x" data-shx aria-label="Take this shift off">✕</button></div>
    <div class="terow"><span>End</span><input type="time" step="300" data-en value="${esc(e?.end || '')}"><span class="x" style="visibility:hidden"></span></div>
    <div class="terow"><span>Break at</span><input type="time" step="300" data-bs value="${esc(e?.breakStart || '')}"><span class="x" style="visibility:hidden"></span></div>
    <div class="terow"><span>Break length</span>${brk(e?.breakMin || (e?.breakStart ? 30 : 0))}<span class="x" style="visibility:hidden"></span></div>${planRow(e)}</div>`;
  return `<div class="dayx shedit" data-shedit="${esc(day)}"><b>${esc(dname(day))}</b>${shifts.map(row).join('')}${shifts.length ? '' : row(null)}
    <div data-shnewrows></div><button class="btn alt sm" data-addshift>+ Add a shift</button>
    <div class="row" style="margin-top:8px"><button class="btn sm" data-shsave>Save</button><button class="btn alt sm" data-shcancel>Cancel</button></div>
    ${shifts.length ? `<div class="copyday"><b>Copy this day to</b><div class="chips">${[...Array(7)].map((_, i) => { const d = isoAdd(day, i + 1); return `<button class="chip" data-cpd="${d}">${esc(new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }))}</button>`; }).join('')}</div><button class="btn alt sm" data-cpday disabled>Copy</button></div>` : ''}
    <template data-shtpl>${row(null)}</template></div>`;
}
function wireShiftEdit(userId, after) {
  document.querySelectorAll('[data-shedit]').forEach(box => {
    const day = box.dataset.shedit;
    box.addEventListener('click', (e) => { e.stopPropagation(); const x = e.target.closest('[data-shx]'); if (x) { const r = x.closest('.shrow'); if (r.hasAttribute('data-shnew')) r.remove(); else { r.dataset.remove = r.dataset.remove ? '' : '1'; r.style.opacity = r.dataset.remove ? .4 : 1; } } });
    box.querySelector('[data-addshift]').onclick = () => box.querySelector('[data-shnewrows]').insertAdjacentHTML('beforeend', box.querySelector('[data-shtpl]').innerHTML);
    box.querySelector('[data-shcancel]').onclick = () => after(null);
    // V0.19 (review 21): copy this day's shifts to other days in one go
    const picks = new Set(), go = box.querySelector('[data-cpday]');
    box.querySelectorAll('[data-cpd]').forEach(c => c.onclick = () => { const d = c.dataset.cpd; picks.has(d) ? picks.delete(d) : picks.add(d); c.classList.toggle('on', picks.has(d)); if (go) { go.disabled = !picks.size; go.textContent = picks.size ? `Copy to ${picks.size} day${picks.size === 1 ? '' : 's'}` : 'Copy'; } });
    go?.addEventListener('click', async () => { try { const r = await api('/shifts/copy', { method: 'POST', json: { userId, source: 'day', date: day, targets: [...picks] } }); toast(`✓ ${r.added} shift${r.added === 1 ? '' : 's'} added${r.replaced ? `, ${r.replaced} replaced` : ''}`); after(null); } catch (e) { toast(e.message); } });
    box.querySelector('[data-shsave]').onclick = async () => {
      const rows = [...box.querySelectorAll('.shrow')].filter(r => !r.closest('template'));
      try {
        for (const r of rows) {
          const v = (k) => r.querySelector(k).value, start = v('[data-st]'), end = v('[data-en]'), bs = v('[data-bs]'), bm = Number(v('[data-bmin]')) || 0;
          const br = bs && bm ? { break_start: bs, break_min: bm } : { break_start: null, break_min: null }; if (shiftPlans) br.plan = v('[data-wk]');
          if (r.dataset.remove) await api('/shifts/' + r.dataset.shid, { method: 'DELETE' });
          else if (r.dataset.shid) await api('/shifts/' + r.dataset.shid, { method: 'PATCH', json: { date: day, start, end, ...br } });
          else if (start || end) await api('/shifts', { method: 'POST', json: { userId, date: day, start, end, ...br } });
        }
        toast('✓ Schedule saved'); after(null);
      } catch (e) { toast(e.message); after('sd:' + day); }
    };
  });
}
// V0.19 (review 19): the week arrows sit under the days, as the same round orange buttons with the yellow arrow as the voice screens
const ARROW_SVG = (dir) => `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#FF6A1A" stroke="#7E392F" stroke-width="4"/><path d="${dir < 0 ? 'M37 18 L23 32 L37 46' : 'M27 18 L41 32 L27 46'}" fill="none" stroke="#FFE21A" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const arrowNav = (prevId, nextId, label, { nextOff = false, what = 'week' } = {}) => `<div class="arrownav"><button class="rarrow" id="${prevId}" aria-label="${what === 'month' ? 'Month before' : 'Week before'}">${ARROW_SVG(-1)}</button><b>${esc(label)}</b><button class="rarrow" id="${nextId}" aria-label="${what === 'month' ? 'Month after' : 'Week after'}" ${nextOff ? 'disabled' : ''}>${ARROW_SVG(1)}</button></div>`;
const coinTab = (k, coin, label, on, attr) => `<button role="tab" ${attr}="${k}" class="${on ? 'on' : ''} cointab" aria-selected="${on}"><span class="tcoin">${coin}</span>${label}</button>`;
const planLine = (list, day) => { const p = [...new Set((list || []).filter(e => e.date === day && e.plan).map(e => e.plan))].join('; '); return p ? `<br>Planned: ${esc(p)}` : ''; };
async function renderPerson() {
  if (!can.review() || !personId) return go('home');
  const q = personSpan === 'week' ? `?week=${personWeek || cfg.today}` : personMonth ? `?month=${personMonth}` : '';
  let r; try { r = await api(`/people/${encodeURIComponent(personId)}/records${q}`); } catch (e) { toast(e.message); return go(personBack === 'person' ? 'home' : personBack); }
  if (tab !== 'person') return;
  if (personSpan === 'week') personWeek = r.from; else personMonth = r.month;
  shiftPlans = !!cfg.noVat && /matanataki/i.test(r.person.org || '');
  const P = r.person, T = r.totals, $$ = (n) => `$${Number(n || 0).toFixed(2)}`;
  // V0.17.2: Notes, the fourth tab: what is on their list (★ main list first), and what they have ticked off lately
  let notesHtml = '';
  if (personTab === 'notes') {
    let nt = { items: [] }; try { nt = await api(`/todos?user=${encodeURIComponent(personId)}`); } catch (e) { toast(e.message); }
    if (tab !== 'person') return;
    const open = nt.items.filter(i => i.status === 'open').sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0)), done = nt.items.filter(i => i.status === 'done').reverse();
    // V0.20.4: a manager or the admin deletes a done (crossed-out) note for good, with the bin; notes not done yet are theirs to remove
    const line = (i, isDone) => `<div class="drow nrow ${isDone ? 'ndone' : ''}"><div style="flex:1">${isDone ? '<span class="ntick">✓</span> ' : i.starred ? '★ ' : ''}<b>${esc(i.text)}</b><div class="mute">${esc(i.category || '')}${i.createdAt ? ` · ${esc(dname(i.createdAt.slice(0, 10)))}` : ''}</div></div>${isDone ? `<button class="sact bin" data-ptdel="${esc(i.id)}" aria-label="Delete for good">${BIN_SVG}</button>` : ''}</div>`;
    notesHtml = (open.length ? `<div class="mute nhead">On their list (${open.length})</div>${open.map(i => line(i, false)).join('')}` : '<div class="mute">Nothing on their list.</div>')
      + (done.length ? `<div class="mute nhead">Done in the last two weeks (${done.length})</div>${done.map(i => line(i, true)).join('')}<div class="mute" style="margin-top:6px">Done notes are deleted by themselves after 30 days.</div>` : '');
  }
  const atEnd = personTab === 'schedule' ? false : personSpan === 'week' ? r.to >= cfg.today : r.month >= cfg.today.slice(0, 7);   // V0.18: the Schedule goes into later weeks too
  const spanLabel = personSpan === 'week' ? `${dname(r.from)} – ${dname(r.to)}` : monthName(r.month, true);
  const nowLine = { none: 'Not clocked in today', in: `In since ${r.now.firstIn}`, break: 'On a break', out: `Finished today at ${r.now.lastOut} · ${r.now.worked}` }[r.now.state] || '';
  const tabsHtml = coinTab('timesheet', clockCoin(), 'Timesheet', personTab === 'timesheet', 'data-pt') + coinTab('schedule', calendarCoin(), 'Schedule', personTab === 'schedule', 'data-pt') + coinTab('receipts', receiptCoin(), rxName(), personTab === 'receipts', 'data-pt') + coinTab('notes', noteCoin(), 'Notes', personTab === 'notes', 'data-pt');   // V0.17.2: Notes, the fourth tab
  // V0.17.2: a week's timesheet shows all seven days, Monday to Sunday, like the schedule (not only days with clock times)
  const tsDays = personSpan === 'week' ? [...Array(7)].map((_, k) => { const day = isoAdd(r.from, k); return r.timesheet.find(d => d.day === day) || { day, empty: true }; }) : r.timesheet;
  const mayFixHere = me.perms?.overrideClock && (personId !== me.id || ['ceo', 'admin'].includes(me.role));
  const tsOpen = (d) => personOpenRc === 'ts:' + d.day ? (mayFixHere && d.day <= cfg.today && !d.locked ? dayDetailHtml(d) + dayEditHtml(d) : dayDetailHtml(d) + (d.locked ? '<div class="mute">This month is signed off. Reopen it in Downloads &amp; shares to change it.</div>' : '')) : '';
  const ts = tsDays.map(d => (d.empty ? `<div class="drow tap ${d.day === cfg.today ? 'today' : ''}" data-tsday="${esc(d.day)}"><div><b>${esc(dname(d.day))}</b><div class="mute">${(r.schedule || []).filter(e => e.date === d.day && e.category === 'Shift').map(e => `Rostered ${esc(e.start)}–${esc(e.end)} · `).join('')}not clocked in${planLine(r.schedule, d.day)}</div></div><div class="dright"><b>–</b><span class="chev">›</span></div></div>` : `<div class="drow tap" data-tsday="${esc(d.day)}"><div><b>${esc(dname(d.day))}</b><div class="mute">${d.shift ? `Rostered ${esc(d.shift.start)}–${esc(d.shift.end)} · ` : ''}in ${esc(d.firstIn || '–')} · out ${esc(d.lastOut || (d.state === 'in' || d.state === 'break' ? 'still in' : '–'))}${d.breakMinutes ? ` · break ${d.breakMinutes}m` : ''}${d.changed ? ' · changed by a manager' : ''}${planLine(r.schedule, d.day)}</div>
      ${d.flags.map(f => `<div class="st bad">${esc(f)}</div>`).join('')}${d.notes.length ? `<div class="mute">📝 ${esc(d.notes.join(' / '))}</div>` : ''}</div><div class="dright"><b>${esc(d.worked)}</b><span class="chev">›</span></div></div>`) + tsOpen(d.empty ? { ...d, events: [] } : d)).join('') || `<div class="mute">No clock times this ${personSpan}.</div>`;
  // Schedule: a week is seven days, Monday first, empty days shown; a month is a calendar you tap a day in
  const byDay = {}; for (const e of r.schedule) (byDay[e.date] ||= []).push(e);
  // V0.17.3: a shift shows its break, and ✓ once a manager has confirmed it (⏳ while it waits)
  const item = (e) => `<div class="sitem ${e.category === 'Shift' ? 'shift' : ''}"><span class="stime"><b>${esc(e.start)}${e.end ? '–' + esc(e.end) : ''}</b> ${esc(e.title || e.category)}${e.breakStart ? ` <span class="mute">· break ${esc(e.breakStart)} (${e.breakMin} min)</span>` : ''}${e.category === 'Shift' ? (e.confirmed ? ` <span class="sconf ok" title="Confirmed by ${esc(e.confirmed.by)}">✓</span>` : ' <span class="sconf wait" title="Waiting to be confirmed">⏳</span>') : ''}${e.plan ? `<span class="splan">${esc(e.plan)}</span>` : ''}</span>${e.category === 'Shift' ? shiftActs(e.id, 'pshift') : ''}</div>`;
  const toConfirm = (r.schedule || []).filter(e => e.category === 'Shift' && !e.confirmed), mayConfirm = personId !== me.id || ['ceo', 'admin'].includes(me.role);
  let sc;
  const shiftsOn = (d) => (byDay[d] || []).filter(e => e.category === 'Shift');
  const shOpen = (d) => personOpenRc === 'sd:' + d || personOpenRc === 'd:' + d;
  if (personSpan === 'week') sc = [...Array(7)].map((_, k) => { const d = isoAdd(r.from, k); return `<div class="wday tap ${d === cfg.today ? 'today' : ''} ${shOpen(d) ? 'open' : ''}" data-sday="${d}"><div class="wdn">${esc(dname(d))} <span class="chev">✎</span></div><div>${(byDay[d] || []).map(item).join('') || '<span class="mute">–</span>'}</div></div>${shOpen(d) ? shiftEditHtml(d, shiftsOn(d)) : ''}`; }).join('');
  else {
    const first = r.from, start = mondayOf(first), days = []; for (let d = start; d <= r.to || days.length % 7; d = isoAdd(d, 1)) days.push(d);
    sc = `<div class="mcal"><div class="mhead">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<span>${x}</span>`).join('')}</div><div class="mgrid">${days.map(d => { const ev = byDay[d] || [], inM = d >= r.from && d <= r.to;
      return `<button class="mcell ${inM ? '' : 'out'} ${d === cfg.today ? 'today' : ''} ${personOpenRc === 'd:' + d ? 'sel' : ''}" data-md="${d}" ${inM ? '' : 'disabled'}><span class="mn">${+d.slice(8)}</span>${ev.slice(0, 2).map(e => `<span class="mev ${e.category === 'Shift' ? 'shift' : ''}">${esc(e.start)}</span>`).join('')}${ev.length > 2 ? `<span class="mev more">+${ev.length - 2}</span>` : ''}</button>`; }).join('')}</div></div>`
      + (personOpenRc?.startsWith('d:') ? `<div class="mdaylist"><b>${esc(dname(personOpenRc.slice(2)))}</b>${(byDay[personOpenRc.slice(2)] || []).filter(e => e.category !== 'Shift').map(item).join('')}</div>${shiftEditHtml(personOpenRc.slice(2), shiftsOn(personOpenRc.slice(2)))}` : '<div class="mute" style="margin-top:6px">Tap a day to see it and change it.</div>');
  }
  if (!r.schedule.length && personSpan === 'week') sc += '<div class="mute" style="margin-top:6px">Nothing on the schedule this week.</div>';
  if (toConfirm.length && mayConfirm) sc += `<button class="btn" id="p-confirm" style="width:100%;margin-top:10px">✓ Confirm ${toConfirm.length} shift${toConfirm.length === 1 ? '' : 's'} this ${personSpan}</button><div class="mute" style="margin-top:4px">${esc(P.name.split(' ')[0])} sees ⏳ on these days until you confirm them, then ✓.</div>`;
  // Receipts: each with its photo (tap for full size) and its own Approve, Resubmit and Ask buttons
  const status = (e) => e.state === 'paid' ? 'Paid' : e.state === 'approved' ? `Approved${e.approvedBy ? ' by ' + esc(e.approvedBy) : ''}` : e.query?.open ? (e.query.why === 'explain' ? 'Asked to explain' : 'Sent back to resubmit') : e.query?.answer ? 'Answered: check again' : e.toCheck ? 'To check' : 'To approve';
  // V0.20.6: the admin has a bin on every receipt (approved and paid too), and "Clear all" for a clean slate
  const pArch = !!cfg.started && /matanataki/i.test(P.org || '');   // V0.22.1: this person's records are archived, not deleted
  const adminDel = me.role === 'admin' || (['manager', 'ceo'].includes(me.role) && !!me.org && (P.org || '') === me.org);   // V0.21.2: managers and C-suite in their organisation
  const rc = (adminDel && !pArch ? `<div class="row" style="justify-content:flex-end;margin-bottom:8px"><button class="btn bad sm" id="rc-clear">🗑 Clear all of ${esc(P.name.split(' ')[0])}'s receipts</button></div>` : '') + r.receipts.map(e => { const open = personOpenRc === e.id;
    return `<div class="rcard ${e.state === 'submitted' ? 'wait' : ''}"><div class="rtop">${adminDel ? `<button class="sact bin rcbin" data-rcdel="${esc(e.id)}" aria-label="Delete this record">${BIN_SVG}</button>` : ''}${e.receiptId ? `<button class="rphoto" data-zoom="${esc(e.receiptId)}" data-pages="${e.pages || 1}" aria-label="See the receipt full size"><img alt="Receipt" src="/api/receipts/${e.receiptId}/image${tokenQ()}"><span>🔍</span></button>` : '<div class="rphoto none">No photo</div>'}
      <div style="flex:1;min-width:0"><b class="ramt">${e.kind === 'petty_cash_in' ? '+' : ''}${money(e.amount, e.currency)}</b>${e.currency && e.currency !== 'FJD' ? ` <span class="curtag">${esc(e.currency)}</span>` : ''} ${esc(e.party)}<div class="mute">${esc(dname(e.date))} · ${esc(e.kindName)}${e.category ? ' · ' + esc(e.category) : ''}${e.vat != null ? ` · VAT ${$$(e.vat)}` : ''}</div>${e.description ? `<div class="mute">${esc(e.description)}</div>` : ''}
        <div class="st ${e.state === 'submitted' ? 'bad' : 'okc'}">${status(e)}</div>
        ${e.flags.length && e.state === 'submitted' ? `<div class="rflags">${e.flags.map(f => `<div>⚠ ${esc(f)}</div>`).join('')}</div>` : ''}
        ${e.query ? `<div class="rq"><b>${e.query.why === 'explain' ? 'Asked' : 'Resubmit'}:</b> ${esc(e.query.note)} <span class="mute">(${esc(e.query.by)})</span>${e.query.answer ? `<div><b>Answer:</b> ${esc(e.query.answer.text)}</div>` : ''}</div>` : ''}</div></div>
      ${e.canApprove ? `<div class="racts"><button class="btn sm" data-rap="${esc(e.id)}" data-chk="${e.toCheck ? 1 : 0}">✓ Approve</button><button class="btn alt sm" data-rret="${esc(e.id)}" data-why="resubmit">↩ Resubmit</button><button class="btn alt sm" data-rret="${esc(e.id)}" data-why="explain">? Ask to explain</button></div>
        ${open ? `<div class="rform"><div class="rqchips">${['Is this in New Zealand dollars?', 'Is this in Fiji dollars?', 'What was this for?', 'The photo is hard to read. Please take it again.'].map(t => `<button class="chip" data-rqt="${esc(t)}">${esc(t)}</button>`).join('')}</div><textarea id="rq-note" rows="2" placeholder="${personOpenRc === e.id && window.__rqWhy === 'explain' ? 'What do you want explained? For example: What was the $40 for?' : 'What needs fixing? For example: The photo is blurry, please take it again.'}"></textarea><div class="row"><button class="btn sm" id="rq-send">Send to ${esc(P.name.split(' ')[0])}</button><button class="btn alt sm" id="rq-cancel">Cancel</button></div></div>` : ''}` : ''}</div>`; }).join('') || `<div class="mute">No receipts this ${personSpan}.</div>`;
  $('#view').innerHTML = `<div class="phead">${avatar(P, 'av big')}<div><h1 class="ptitle" style="margin:0">${esc(P.name)}</h1><div class="mute">${esc([P.title || P.roleLabel, P.org].filter(Boolean).join(' · '))}${P.voice ? ' · 🎤 voice only' : ''}</div><div class="nowline">${esc(nowLine)}</div></div></div>
    <div class="seg spanseg" role="tablist"><button role="tab" data-ps="week" class="${personSpan === 'week' ? 'on' : ''}">Week</button><button role="tab" data-ps="month" class="${personSpan === 'month' ? 'on' : ''}">Month</button></div>
    <div class="dnav"><b class="pmonth">${esc(spanLabel)}</b></div>
    <div class="pstats"><span><b>${T.hours}h</b><small>${T.daysWorked} days worked</small></span><span><b>${T.shifts}</b><small>shifts rostered</small></span><span><b>${T.spentBy ? moneyTotals(T.spentBy) : $$(T.spent)}</b><small>spent</small></span><span class="${T.toApprove ? 'neg' : ''}"><b>${T.toApprove}</b><small>to approve</small></span></div>
    <div class="seg big cointabs" role="tablist">${tabsHtml}</div>
    <div class="${personTab === 'receipts' ? '' : 'card'}">${personTab === 'timesheet' ? ts : personTab === 'schedule' ? sc : personTab === 'notes' ? notesHtml : rc}</div>
    ${personTab === 'schedule' && personSpan === 'week' ? `<div class="copybar"><b>Copy this week to</b><div class="chips">${[[1, 'Next week'], [2, 'Next 2 weeks'], [4, 'Next 4 weeks'], [8, 'Next 8 weeks']].map(([n, l]) => `<button class="chip" data-cpw="${n}">${l}</button>`).join('')}</div></div>` : ''}
    ${arrowNav('p-prev', 'p-next', spanLabel, { nextOff: atEnd, what: personSpan })}
    ${personTab === 'timesheet' ? `<div class="mute" style="margin:2px 0 10px">Tap a day to see it whole${mayFixHere ? ' and change its times' : ''}.</div>` : personTab === 'schedule' ? '<div class="mute" style="margin:2px 0 10px">Tap a day to change it.</div>' : ''}`;   // V0.18 (review 13): no Fix times, full Excel file or Message buttons here; the full file is in Downloads & shares
  document.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { personTab = b.dataset.pt; personOpenRc = null; renderPerson(); });
  document.querySelectorAll('[data-ps]').forEach(b => b.onclick = () => { personSpan = b.dataset.ps; personOpenRc = null; if (personSpan === 'week') personWeek = (personMonth && personMonth !== cfg.today.slice(0, 7)) ? personMonth + '-01' : cfg.today; else personMonth = (personWeek || cfg.today).slice(0, 7); renderPerson(); });
  $('#p-prev').onclick = () => { personOpenRc = null; if (personSpan === 'week') personWeek = isoAdd(r.from, -7); else personMonth = monthAdd(r.month, -1); renderPerson(); };
  $('#p-next').onclick = () => { if (atEnd) return; personOpenRc = null; if (personSpan === 'week') personWeek = isoAdd(r.from, 7); else personMonth = monthAdd(r.month, 1); renderPerson(); };
  document.querySelectorAll('[data-md]').forEach(b => b.onclick = () => { personOpenRc = personOpenRc === 'd:' + b.dataset.md ? null : 'd:' + b.dataset.md; renderPerson(); });
  document.querySelectorAll('[data-tsday]').forEach(b => b.onclick = () => { personOpenRc = personOpenRc === 'ts:' + b.dataset.tsday ? null : 'ts:' + b.dataset.tsday; renderPerson(); });
  // V0.20.3: the pencil opens that day to change it; the bin takes the shift off (they are told)
  document.querySelectorAll('[data-rcdel]').forEach(b => b.onclick = async () => { const e = r.receipts.find(x => x.id === b.dataset.rcdel); if (!e) return;
    if (!confirm(aw(`Delete ${money(e.amount, e.currency)} ${e.party || ''} (${dname(e.date)})${e.state !== 'submitted' ? `, which is ${e.state === 'paid' ? 'paid' : 'approved'}` : ''}? The photo goes too. This cannot be undone.`, pArch))) return;
    try { await api('/entries/' + encodeURIComponent(e.id), { method: 'DELETE' }); toast(aw('Deleted', pArch)); } catch (err) { toast(err.message); } renderPerson(); });
  $('#rc-clear')?.addEventListener('click', async () => { const first = P.name.split(' ')[0];
    const typed = prompt(`This deletes ALL of ${P.name}'s receipts, reimbursements and petty cash, from every month, approved and paid too, with their photos. It cannot be undone.\n\nType ${first} to confirm.`);
    if (typed == null) return;
    try { const x = await api(`/people/${encodeURIComponent(P.id)}/clear-receipts`, { method: 'POST', json: { confirm: typed } }); toast(`Deleted ${x.deleted} record${x.deleted === 1 ? '' : 's'}`); } catch (err) { toast(err.message); } renderPerson(); });
  document.querySelectorAll('[data-ptdel]').forEach(b => b.onclick = async () => { if (!confirm(aw('Delete this done note for good? It is gone for them too.', pArch))) return;
    try { await api('/todos/' + encodeURIComponent(b.dataset.ptdel), { method: 'DELETE' }); toast(aw('Deleted', pArch)); } catch (e) { toast(e.message); } renderPerson(); });
  document.querySelectorAll('[data-pshift]').forEach(b => b.onclick = (ev) => { ev.stopPropagation(); const e = r.schedule.find(x => x.id === b.dataset.pshift); if (e) { personOpenRc = 'sd:' + e.date; renderPerson(); } });
  document.querySelectorAll('[data-pshiftdel]').forEach(b => b.onclick = async (ev) => { ev.stopPropagation(); const e = r.schedule.find(x => x.id === b.dataset.pshiftdel); if (!e || !confirm(`Take ${P.name.split(' ')[0]}'s shift off on ${dname(e.date)}, ${e.start}–${e.end}? They are told.`)) return;
    try { await api('/shifts/' + e.id, { method: 'DELETE' }); toast('Shift taken off'); } catch (err) { toast(err.message); } renderPerson(); });
  document.querySelectorAll('[data-sday]').forEach(b => b.onclick = () => { personOpenRc = shOpen(b.dataset.sday) ? null : 'sd:' + b.dataset.sday; renderPerson(); });
  const reopen = (k) => { personOpenRc = k; renderPerson(); };
  wireDayEdit(P.id, reopen); wireShiftEdit(P.id, reopen);
  // V0.19 (review 21): copy the whole week to the next weeks. Shifts already on those days are replaced.
  const r0from = r.from;
  document.querySelectorAll('[data-cpw]').forEach(b => b.onclick = async () => {
    const n = +b.dataset.cpw; if (!confirm(`Copy ${P.firstName || P.name}'s shifts for ${spanLabel} to the ${n === 1 ? 'next week' : `next ${n} weeks`}? Shifts already on those days are replaced.`)) return;
    try { const r = await withBusy('Copying shifts', () => api('/shifts/copy', { method: 'POST', json: { userId: P.id, source: 'week', date: r0from, targets: [...Array(n)].map((_, k) => isoAdd(r0from, 7 * (k + 1))) } })); toast(`✓ ${r.added} shifts added${r.replaced ? `, ${r.replaced} replaced` : ''}`); renderPerson(); } catch (e) { toast(e.message); }
  });
  document.querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => showPhoto(b.dataset.zoom, +b.dataset.pages || 1));
  document.querySelectorAll('[data-rap]').forEach(b => b.onclick = async () => {
    const id = b.dataset.rap; let body = {};
    if (b.dataset.chk === '1') { if (!confirm('This receipt was flagged (see the ⚠ lines). Have you checked it?')) return; body = { checked: true }; }
    try { await api(`/entries/${id}/approve`, { method: 'POST', json: body }); toast('✓ Approved'); renderPerson(); }
    catch (e) { if (e.data?.needsOverride) { const why = prompt('This receipt did not pass the checks.\n\nTo approve it anyway, type the reason below (it is kept in the audit log). A reason is needed.'); if (why === null) return; if (!why.trim()) return toast('Not approved: a reason is needed to approve it anyway.'); try { await api(`/entries/${id}/approve`, { method: 'POST', json: { ...body, checked: true, override: why } }); toast('✓ Approved'); renderPerson(); } catch (e2) { toast(e2.message); } } else toast(e.message); }
  });
  document.querySelectorAll('[data-rret]').forEach(b => b.onclick = () => { window.__rqWhy = b.dataset.why; personOpenRc = personOpenRc === b.dataset.rret && window.__rqLast === b.dataset.why ? null : b.dataset.rret; window.__rqLast = b.dataset.why; renderPerson(); setTimeout(() => $('#rq-note')?.focus(), 50); });
  $('#rq-cancel')?.addEventListener('click', () => { personOpenRc = null; renderPerson(); });
  document.querySelectorAll('[data-rqt]').forEach(b => b.onclick = () => { const t = $('#rq-note'); if (t) { t.value = b.dataset.rqt; t.focus(); } });
  $('#p-confirm')?.addEventListener('click', async () => { try { const x = await api('/shifts/confirm', { method: 'POST', json: { user: personId, ids: toConfirm.map(e => e.id) } }); toast(`✓ ${x.confirmed} shift${x.confirmed === 1 ? '' : 's'} confirmed. ${P.name.split(' ')[0]} is told.`); renderPerson(); } catch (e) { toast(e.message); } });
  $('#rq-send')?.addEventListener('click', async () => { try { await api(`/entries/${personOpenRc}/return`, { method: 'POST', json: { why: window.__rqWhy, note: $('#rq-note').value } }); toast(`Sent to ${P.name.split(' ')[0]}. It is in your chat with them too.`); personOpenRc = null; renderPerson(); } catch (e) { toast(e.message); } });
}
// V0.16: a receipt photo full size, over everything. Pinch or double-tap to zoom (the phone does that); ‹ › for more pages; tap ✕ to close.
function showPhoto(receiptId, pages = 1, n = 1) {
  document.querySelector('.lightbox')?.remove();
  const el = document.createElement('div'); el.className = 'lightbox'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Receipt photo');
  el.innerHTML = `<div class="lbbar"><span>${pages > 1 ? `Page ${n} of ${pages}` : 'Receipt'}</span><a class="lbbtn" href="/api/receipts/${receiptId}/image${tokenQ()}&n=${n}" target="_blank" rel="noopener">Open</a><button class="lbbtn" id="lb-x" aria-label="Close">✕</button></div>
    <div class="lbimg"><img alt="Receipt photo, page ${n}" src="/api/receipts/${receiptId}/image${tokenQ()}&n=${n}"></div>
    ${pages > 1 ? `<div class="lbnav"><button class="lbbtn" id="lb-p" ${n <= 1 ? 'disabled' : ''}>‹ Page before</button><button class="lbbtn" id="lb-n" ${n >= pages ? 'disabled' : ''}>Next page ›</button></div>` : ''}`;
  document.body.appendChild(el);
  const close = () => { el.remove(); document.removeEventListener('keydown', key); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  el.querySelector('#lb-x').onclick = close; el.onclick = (e) => { if (e.target === el) close(); };
  const img = el.querySelector('img'); img.onclick = () => img.classList.toggle('big');
  el.querySelector('#lb-p')?.addEventListener('click', () => showPhoto(receiptId, pages, n - 1));
  el.querySelector('#lb-n')?.addEventListener('click', () => showPhoto(receiptId, pages, n + 1));
}
// Any receipt thumbnail in the app opens full size when tapped
document.addEventListener('click', (e) => {
  const img = e.target.closest?.('img.thumb'); if (!img || img.closest('.lightbox')) return;
  const m = /\/api\/receipts\/([^/]+)\/image.*?(?:[?&]n=(\d+))?$/.exec(img.getAttribute('src') || ''); if (!m) return;
  const all = img.closest('.thumbs')?.querySelectorAll('img.thumb').length || 1;
  showPhoto(m[1], all, +(m[2] || 1));
});

// ---------- V0.15: VAT so far (managers): today, this week and month to date ----------
async function renderVatSoFar() {
  if (!can.review()) return go('home');
  let v; try { v = await api('/vat/sofar' + (dailyOrg != null && can.admin() ? '?org=' + encodeURIComponent(dailyOrg) : '')); } catch (e) { return toast(e.message); }
  if (tab !== 'vat') return;
  const $$ = (n) => `$${Number(n || 0).toFixed(2)}`, pct = Math.round(v.rate * 1000) / 10;
  $('#view').innerHTML = backBar('VAT') + `<div class="mute" style="margin:-4px 2px 10px">${esc(v.org || me.org || '')} · VAT ${pct}%${v.registered ? (v.pricesIncludeVat ? ', prices include VAT' : ', VAT added on top of prices') : ' · set as not VAT registered (Daily report, Setup)'}</div>
    ${v.periods.map(p => `<div class="card vatcard"><div class="vhead"><b>${esc(p.label)}</b><span class="mute">${p.from === p.to ? esc(dname(p.from)) : `${esc(dname(p.from))} to ${esc(dname(p.to))}`}</span></div>
      <div class="vgrid2"><span>Sales (takings)</span><b>${$$(p.sales)}</b><span>VAT in sales</span><b>${$$(p.outputVat)}</b>
        <span>Purchases (receipts)</span><b>${$$(p.purchases)}</b><span>VAT on purchases</span><b>– ${$$(p.inputVat)}</b>
        <span class="vnet">VAT to pay so far</span><b class="vnet ${p.net < 0 ? 'neg' : ''}">${p.net < 0 ? 'Refund ' + $$(-p.net) : $$(p.net)}</b></div>
      <div class="mute">${p.daysWithTakings} day${p.daysWithTakings === 1 ? '' : 's'} with takings entered${p.receiptsWithoutVat ? ` · ${p.receiptsWithoutVat} receipt${p.receiptsWithoutVat === 1 ? '' : 's'} with no VAT shown` : ''}</div></div>`).join('')}
    <div class="card mute">Sales come from the takings on the Daily report; purchases from receipts. This is an estimate to watch day by day. The VAT return is worked out from your accounts (Xero).</div>
    <button class="btn alt" id="v-more" style="width:100%">VAT on receipts and the Xero replay</button>`;
  if (cfg.noVat) $('#v-more').remove(); else $('#v-more').onclick = () => { vatOpen = true; go('receipts'); };
}
// ---------- V0.15: the Daily report (managers): costs against takings, day by day. From Nathan's Naivuatolu Cafe draft (v2). ----------
let dailyDay = null, dailyOrg = null, dailyDraft = null, dailyText = '';
const DS = (o) => Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
async function renderDaily() {
  if (!can.review()) return me.dailyType === 'general' ? renderDailyComments() : go('home');
  const q = DS({ day: dailyDay || undefined, org: can.admin() && dailyOrg != null ? dailyOrg : undefined });
  let r; try { r = await api('/daily?' + q); } catch (e) { return toast(e.message); }
  if (tab !== 'daily') return;
  if (r.type === 'general') return renderGeneral(r);   // V0.21
  dailyDay = r.day; const S = r.setupFull, g = r.glance, $$ = (n) => (n == null ? '–' : `$${Number(n).toFixed(2)}`), today = r.day === r.today;
  const shift = (n) => { const d = new Date(r.day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const opt = (list, cur) => list.map(x => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const del = (id) => `<button class="xbtn" data-dl="${esc(id)}" aria-label="Remove">✕</button>`;
  const cu = r.cash ? r.takings : null;
  $('#view').innerHTML = backBar('Daily Report') + `
    ${r.orgs ? `<select id="d-org" style="margin-bottom:8px">${r.orgs.map(o => `<option ${o === r.org ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : ''}
    <div class="dnav"><button class="btn alt sm" id="d-prev" aria-label="Day before">‹</button><input type="date" id="d-day" value="${esc(r.day)}" max="${esc(r.today)}"><button class="btn alt sm" id="d-next" aria-label="Day after" ${today ? 'disabled' : ''}>›</button>${today ? '' : '<button class="btn alt sm" id="d-today">Today</button>'}</div>
    ${cfg.noVat && can.admin() && !/matanataki/i.test(r.org || '') ? `<button class="btn alt sm" id="d-vat" style="margin-bottom:8px">VAT for ${esc(r.org)}</button>` : ''}
    <div class="mute" style="margin:0 2px 8px">${esc(S.cafeName || r.org)}${S.managerName ? ` · ${esc(S.managerName)}${S.managerTitle ? ', ' + esc(S.managerTitle) : ''}` : ''}${r.opened ? ` · open ${esc(r.opened)}–${esc(r.closed || '…')}` : ''}${r.weather ? ` · ${esc(r.weather)}` : ''}</div>
    ${r.warnings.map(w => `<div class="dwarn">⚠ ${esc(w)}</div>`).join('')}
    <div class="card glance"><b>Day at a glance</b><div class="ggrid">
      <span>Daily sales</span><b>${r.cash ? $$(g.takings) : '–'}</b><span>Costs</span><b>${$$(g.expenditure)}</b>
      <span>Sales less costs</span><b class="${g.net < 0 ? 'neg' : 'pos'}">${r.cash ? $$(g.net) : '–'}</b><span>Cash in till over / (short)</span><b class="${g.overShort < 0 ? 'neg' : ''}">${g.overShort == null ? 'Not counted' : $$(g.overShort)}</b>
      <span>Staff hours</span><b>${Math.floor(g.hours)}h ${String(Math.round((g.hours % 1) * 60)).padStart(2, '0')}m</b><span>Late / left early / absent</span><b>${g.late} / ${g.leftEarly} / ${g.absent}</b>
      <span>Dishes cooked · drinks served</span><b>${g.dishesMade} · ${g.drinksSold}</b><span>Complaints · accidents</span><b>${g.complaints}${g.unresolved ? ` (${g.unresolved} open)` : ''} · ${g.accidents}</b></div>
      ${g.on ? `<div class="whoon"><div><small>${today ? 'On now' : 'Worked'} (${g.on.length})</small>${g.on.map(p => `<span class="wpill on">${esc(p.name)} <i>${esc(p.note)}</i></span>`).join('') || '<span class="mute">Nobody</span>'}</div>
        <div><small>Off (${g.off.length})</small>${g.off.map(p => `<span class="wpill">${esc(p.name)}${p.note ? ` <i>${esc(p.note)}</i>` : ''}</span>`).join('') || '<span class="mute">Nobody</span>'}</div></div>` : ''}</div>
    <div class="card"><b>Say or type</b><div class="mute">For example "Cash 520, EFTPOS 300, M-PAiSA 85, counted 598. Beef curry made 20 sold 18. Table 4 waited 30 minutes, gave a free drink."</div>
      <textarea id="d-text" rows="3" placeholder="What happened today?">${esc(dailyText)}</textarea>
      <div class="row" style="margin-top:6px">${isText() ? '' : '<button class="btn alt sm" id="d-mic">🎤 Talk</button>'}<button class="btn sm" id="d-read">Fill it in</button></div>
      ${dailyDraft ? draftBox(dailyDraft) : ''}</div>
    <details class="card dsec" open><summary>Daily sales and cash check</summary>
      <div class="dform two">${r.payMethods.map(([k, l]) => `<label>${esc(l)}<input inputmode="decimal" data-cu="${k}" value="${cu ? esc(cu.find(t => t.key === k).amount ?? '') : ''}" placeholder="0.00"></label>`).join('')}
        <label>Opening float<input inputmode="decimal" data-cu="float" value="${r.cash && !r.cash.floatStandard ? r.cash.float : ''}" placeholder="${S.float} (standard)"></label>
        <label>Cash counted at close<input inputmode="decimal" data-cu="counted" value="${r.cash?.counted ?? ''}" placeholder="Count the till"></label>
        <label>Counted by<input data-cu="countedBy" value="${esc(r.countedBy)}"></label><label>Opened at<input type="time" data-cu="opened" value="${esc(r.opened)}"></label>
        <label>Closed at<input type="time" data-cu="closed" value="${esc(r.closed)}"></label><label>Weather / events<input data-cu="weather" value="${esc(r.weather)}"></label></div>
      <button class="btn sm" id="d-cusave" style="margin-top:8px">Save sales</button>
      ${r.cash ? `<div class="ledger"><span>Daily sales</span><b>${$$(r.totalTakings)}</b><span>Opening float${r.cash.floatStandard ? ' (standard)' : ''}</span><b>${$$(r.cash.float)}</b><span>Add: cash sales</span><b>${$$(r.cash.cashSales)}</b>
        <span>Less: paid from till cash</span><b>– ${$$(r.cash.tillOut)}</b><span>Expected in till</span><b>${$$(r.cash.expected)}</b><span>Counted</span><b>${$$(r.cash.counted)}</b>
        <span>Over / (short)</span><b class="${r.cash.overShort < 0 ? 'neg' : 'pos'}">${r.cash.overShort == null ? 'Not counted' : $$(r.cash.overShort)}</b></div>` : ''}</details>
    <details class="card dsec" open><summary>Costs (expenses) <span class="mute">${$$(r.totalExpenses)}</span></summary>
      ${r.expenses.map(x => `<div class="drow"><div><b>${$$(x.amount)}</b> ${esc(x.paidTo || '')}${x.what ? ` · ${esc(x.what)}` : ''}<div class="mute">${esc([x.category, x.paidFrom, x.receiptNo ? '#' + x.receiptNo : '', x.fromReceipt ? 'from Receipts' : '', x.notes].filter(Boolean).join(' · '))}</div></div>${x.fromReceipt ? '' : del(x.id)}</div>`).join('') || '<div class="mute">No costs yet. Receipts for this day show here by themselves.</div>'}
      <div class="dform"><input id="ex-to" placeholder="Paid to"><input id="ex-what" placeholder="What was bought"><div class="row"><select id="ex-cat">${opt(S.expenseCategories)}</select><select id="ex-from">${opt(S.paidFrom, 'Till cash')}</select></div>
        <div class="row"><input id="ex-amt" inputmode="decimal" placeholder="Amount $"><input id="ex-no" placeholder="Receipt #"></div><button class="btn alt sm" id="ex-add">＋ Add cost</button></div></details>
    <details class="card dsec"><summary>Staff attendance <span class="mute">${g.hours}h</span></summary>
      ${r.attendance.map(a => `<div class="drow"><div><b>${a.id ? `<button class="linkbtn big" data-person="${esc(a.id)}">${esc(a.name)} ›</button>` : esc(a.name)}</b>${a.role ? ` <span class="mute">${esc(a.role)}</span>` : ''}<div class="mute">${esc(a.rostered || 'Not rostered')} · in ${esc(a.arrived || '–')} · out ${esc(a.left || '–')} · break ${a.breakMinutes}m</div></div><div class="dright"><b>${a.hours}h</b><span class="st ${/Late|early|Absent|not clock/i.test(a.status) ? 'bad' : ''}">${esc(a.status)}</span></div></div>`).join('') || '<div class="mute">Nobody rostered or clocked in.</div>'}
      <div class="mute">From clock-in and clock-out. Fix times in Schedule &amp; timesheets.</div></details>
    <details class="card dsec"><summary>Dishes cooked and drinks served</summary>
      ${r.kitchen.map(k => `<div class="drow"><div><b>${esc(k.item)}</b> <span class="mute">${k.type}</span><div class="mute">made ${k.made ?? '–'} · sold ${k.sold ?? '–'} · left ${k.left ?? '–'}${k.notes ? ' · ' + esc(k.notes) : ''}</div></div>${del(k.id)}</div>`).join('') || '<div class="mute">Nothing yet.</div>'}
      <div class="dform"><select id="k-item">${opt(S.menu.map(m => m.item))}</select><div class="row"><input id="k-made" inputmode="numeric" placeholder="Made"><input id="k-sold" inputmode="numeric" placeholder="Sold"></div><input id="k-notes" placeholder="Notes"><button class="btn alt sm" id="k-add">＋ Add</button></div></details>
    <details class="card dsec"><summary>Guest complaints ${g.unresolved ? `<span class="bad">${g.unresolved} open</span>` : ''}</summary>
      ${r.complaints.map(c => `<div class="drow ${c.resolved === 'Y' ? '' : 'open'}"><div><b>${esc(c.time || '')} ${esc(c.guest || '')}</b> <span class="mute">${esc(c.type || '')}</span><div>${esc(c.text)}</div><div class="mute">${c.action ? esc(c.action) : ''}</div></div><div class="dright"><button class="btn alt sm" data-res="${esc(c.id)}" data-v="${c.resolved === 'Y' ? 'N' : 'Y'}">${c.resolved === 'Y' ? '✓ Resolved' : 'Mark resolved'}</button>${del(c.id)}</div></div>`).join('') || '<div class="mute">No complaints.</div>'}
      <div class="dform"><div class="row"><input id="c-time" type="time"><input id="c-guest" placeholder="Guest / table"></div><select id="c-type">${opt(S.complaintTypes)}</select><input id="c-text" placeholder="What was the complaint?"><input id="c-act" placeholder="Action taken"><button class="btn alt sm" id="c-add">＋ Add</button></div></details>
    <details class="card dsec"><summary>Accidents and injuries ${g.accidents ? `<span class="bad">${g.accidents}</span>` : ''}</summary>
      ${r.accidents.map(a => `<div class="drow"><div><b>${esc(a.time || '')} ${esc(a.person || '')}</b> <span class="mute">${esc(a.who)} · ${esc(a.where || '')}</span><div>${esc(a.what)}</div><div class="mute">First aid: ${a.firstAid === 'Y' ? 'yes' : 'no'}${a.action ? ' · ' + esc(a.action) : ''}</div></div>${del(a.id)}</div>`).join('') || '<div class="mute">No accidents recorded.</div>'}
      <div class="dform"><div class="row"><input id="a-time" type="time"><input id="a-person" placeholder="Person"></div><div class="row"><select id="a-who"><option>Staff</option><option>Guest</option><option>Other</option></select><input id="a-where" placeholder="Where"></div>
        <input id="a-what" placeholder="What happened, and the injury"><div class="row"><select id="a-aid"><option value="Y">First aid given</option><option value="N">No first aid</option></select><input id="a-act" placeholder="Action / who was told"></div><button class="btn alt sm" id="a-add">＋ Add</button></div></details>
    <div class="card"><b>Manager's comments</b><textarea id="d-com" rows="3" placeholder="Anything to remember about today">${esc(r.comments)}</textarea><button class="btn alt sm" id="d-comsave" style="margin-top:6px">Save comments</button>
      <h4 style="margin:12px 0 4px">Sign-off</h4>${r.signoffs.map(x => `<div>✓ <b>${esc(x.role)}</b> ${esc(x.by)} <span class="mute">${esc(new Date(x.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</span></div>`).join('') || '<div class="mute">Not signed yet.</div>'}
      ${r.signoffs.length < 2 && !r.signoffs.some(x => x.by === me.name) ? `<button class="btn sm" id="d-sign" style="margin-top:6px">✍ Sign as ${r.signoffs.length ? 'reviewed' : 'prepared'} by ${esc(me.name.split(' ')[0])}</button>` : ''}</div>
    <div class="row" style="margin:4px 0 10px"><button class="btn alt" id="d-xlsx" style="flex:1">⬇ Excel</button><button class="btn alt" id="d-pdf" style="flex:1">⬇ PDF</button></div>
    <details class="card dsec"><summary>⚙ Setup</summary>
      <div class="dform two"><label>Cafe name<input id="s-cafe" value="${esc(S.cafeName)}"></label><label>Manager name<input id="s-mgr" value="${esc(S.managerName)}"></label><label>Manager title<input id="s-title" value="${esc(S.managerTitle)}"></label>
        <label>Late after (minutes)<input id="s-grace" inputmode="numeric" value="${S.graceMinutes}"></label><label>Standard float $<input id="s-float" inputmode="decimal" value="${S.float}"></label>
        <label>Standard start<input id="s-start" type="time" value="${esc(S.start)}"></label><label>Standard finish<input id="s-finish" type="time" value="${esc(S.finish)}"></label><label>Standard break (min)<input id="s-break" inputmode="numeric" value="${S.breakMinutes}"></label></div>
      <label>Menu (one a line: item, Food or Drink)</label><textarea id="s-menu" rows="6">${esc(S.menu.map(m => `${m.item}, ${m.type}`).join('\n'))}</textarea>
      <label>Cost categories (one a line)</label><textarea id="s-cats" rows="4">${esc(S.expenseCategories.join('\n'))}</textarea>
      <label>Complaint types (one a line)</label><textarea id="s-ctypes" rows="4">${esc(S.complaintTypes.join('\n'))}</textarea>
      <label class="switch go"><input type="checkbox" id="s-vat" ${S.vatRegistered ? 'checked' : ''}><span>VAT registered</span></label>
      <label class="switch go"><input type="checkbox" id="s-incl" ${S.pricesIncludeVat ? 'checked' : ''}><span>Menu prices include VAT</span></label>
      <button class="btn sm" id="s-save" style="margin-top:8px">Save setup</button>
      ${reportTypeBox(r)}</details>`;
  const reload = () => renderDaily();
  const body = (extra) => ({ day: r.day, ...(r.orgs ? { org: r.org } : {}), ...extra });
  const add = async (kind, data, msg = 'Added') => { try { await api('/daily/log', { method: 'POST', json: body({ kind, data }) }); toast(msg); reload(); } catch (e) { toast(e.message); } };
  const go2 = (d) => { dailyDay = d; dailyDraft = null; reload(); };
  $('#d-prev').onclick = () => go2(shift(-1)); $('#d-next').onclick = () => go2(shift(1)); $('#d-today')?.addEventListener('click', () => go2(r.today));
  $('#d-day').onchange = (e) => e.target.value && go2(e.target.value);
  $('#d-org')?.addEventListener('change', (e) => { dailyOrg = e.target.value; dailyDraft = null; reload(); });
  $('#d-vat')?.addEventListener('click', () => { dailyOrg = r.org; go('vat'); });   // V0.22.1: the admin's way to another organisation's VAT
  $('#d-text').oninput = (e) => { dailyText = e.target.value; };
  $('#d-read').onclick = async () => { const text = $('#d-text').value.trim(); if (!text) return toast('Say or type what happened'); try { dailyDraft = await withBusy('Reading it', () => api('/daily/parse', { method: 'POST', json: body({ text }) })); if (!draftCount(dailyDraft)) toast('I could not find anything to fill in. Try the forms below.'); reload(); } catch (e) { toast(e.message); } };
  $('#d-mic')?.addEventListener('click', dailyMic);
  wireDraft(r, body, reload);
  $('#d-cusave').onclick = () => { const d = {}; document.querySelectorAll('[data-cu]').forEach(i => { d[i.dataset.cu] = i.value; }); add('cashup', d, 'Takings saved'); };
  $('#ex-add').onclick = () => add('expense', { paidTo: $('#ex-to').value, what: $('#ex-what').value, category: $('#ex-cat').value, paidFrom: $('#ex-from').value, amount: $('#ex-amt').value, receiptNo: $('#ex-no').value });
  $('#k-add').onclick = () => add('kitchen', { item: $('#k-item').value, made: $('#k-made').value, sold: $('#k-sold').value, notes: $('#k-notes').value });
  $('#c-add').onclick = () => add('complaint', { time: $('#c-time').value, guest: $('#c-guest').value, type: $('#c-type').value, text: $('#c-text').value, action: $('#c-act').value, resolved: 'N' });
  $('#a-add').onclick = () => add('accident', { time: $('#a-time').value, person: $('#a-person').value, who: $('#a-who').value, where: $('#a-where').value, what: $('#a-what').value, firstAid: $('#a-aid').value, action: $('#a-act').value });
  $('#d-comsave').onclick = () => add('cashup', { comments: $('#d-com').value }, 'Comments saved');
  document.querySelectorAll('[data-dl]').forEach(b => b.onclick = async () => { if (!confirm('Remove this line?')) return; try { await api('/daily/log/' + b.dataset.dl, { method: 'DELETE' }); reload(); } catch (e) { toast(e.message); } });
  document.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person, 'daily'));
  document.querySelectorAll('[data-res]').forEach(b => b.onclick = async () => { try { await api('/daily/log/' + b.dataset.res, { method: 'PATCH', json: { data: { resolved: b.dataset.v } } }); reload(); } catch (e) { toast(e.message); } });
  $('#d-sign')?.addEventListener('click', async () => { if (!confirm(`Sign the report for ${dname(r.day)}? A sign-off cannot be taken back.`)) return; try { await api('/daily/signoff', { method: 'POST', json: body({}) }); toast('Signed'); reload(); } catch (e) { toast(e.message); } });
  const exq = DS({ day: r.day, org: r.orgs ? r.org : undefined });
  $('#d-xlsx').onclick = () => download('/daily/export?' + exq, 'Building the daily report');
  $('#d-pdf').onclick = () => download('/daily/export?' + exq + '&format=pdf', 'Building the daily report');
  wireReportType(r);
  $('#s-save').onclick = async () => {
    const lines = (id) => $(id).value.split('\n').map(x => x.trim()).filter(Boolean);
    const menu = lines('#s-menu').map(l => { const m = /^(.*?)(?:\s*[,–-]\s*(food|drink))?$/i.exec(l); return { item: m[1].trim(), type: /drink/i.test(m[2] || '') ? 'Drink' : 'Food' }; });
    try { await api('/daily/setup' + (r.orgs ? '?org=' + encodeURIComponent(r.org) : ''), { method: 'PUT', json: { cafeName: $('#s-cafe').value, managerName: $('#s-mgr').value, managerTitle: $('#s-title').value, graceMinutes: $('#s-grace').value, float: $('#s-float').value,
      start: $('#s-start').value, finish: $('#s-finish').value, breakMinutes: $('#s-break').value, menu, expenseCategories: lines('#s-cats'), complaintTypes: lines('#s-ctypes'), vatRegistered: $('#s-vat').checked, pricesIncludeVat: $('#s-incl').checked } }); toast('Setup saved'); reload(); }
    catch (e) { toast(e.message); }
  };
}
const draftCount = (d) => (d.cashup ? 1 : 0) + d.kitchen.length + d.expenses.length + d.complaints.length + d.accidents.length;
const CU_LABEL = { cash: 'Cash', card: 'EFTPOS', mobile: 'Mobile money', account: 'On account', other: 'Other', float: 'Float', counted: 'Counted', countedBy: 'Counted by', opened: 'Opened', closed: 'Closed', weather: 'Weather', comments: 'Comments' };
function draftBox(d) {
  if (!draftCount(d)) return '';
  const line = (k, i, text) => `<div class="drow draft"><span>${text}</span><button class="xbtn" data-dx="${k}:${i}" aria-label="Leave out">✕</button></div>`;
  return `<div class="draftbox"><b>Check, then save</b>
    ${d.cashup ? line('cashup', 0, 'Takings: ' + Object.entries(d.cashup).map(([k, v]) => `${CU_LABEL[k] || k} ${typeof v === 'number' ? '$' + v.toFixed(2) : esc(v)}`).join(', ')) : ''}
    ${d.kitchen.map((k, i) => line('kitchen', i, `Kitchen: ${esc(k.item)}, made ${k.made ?? '–'}, sold ${k.sold ?? '–'}`)).join('')}
    ${d.expenses.map((x, i) => line('expenses', i, `Cost: $${x.amount.toFixed(2)} ${esc(x.paidTo)} ${esc(x.what)} (${esc(x.paidFrom)})`)).join('')}
    ${d.complaints.map((c, i) => line('complaints', i, `Complaint: ${esc(c.guest)} ${esc(c.text)}`)).join('')}
    ${d.accidents.map((a, i) => line('accidents', i, `Accident: ${esc(a.person)} ${esc(a.what)}`)).join('')}
    <div class="row" style="margin-top:6px"><button class="btn sm" id="dd-save">Save all</button><button class="btn alt sm" id="dd-drop">Cancel</button></div></div>`;
}
function wireDraft(r, body, reload) {
  if (!dailyDraft) return;
  document.querySelectorAll('[data-dx]').forEach(b => b.onclick = () => { const [k, i] = b.dataset.dx.split(':'); if (k === 'cashup') dailyDraft.cashup = null; else dailyDraft[k].splice(+i, 1); reload(); });
  $('#dd-drop')?.addEventListener('click', () => { dailyDraft = null; reload(); });
  $('#dd-save')?.addEventListener('click', async () => {
    const d = dailyDraft, jobs = [...(d.cashup ? [['cashup', d.cashup]] : []), ...d.kitchen.map(x => ['kitchen', x]), ...d.expenses.map(x => ['expense', x]), ...d.complaints.map(x => ['complaint', x]), ...d.accidents.map(x => ['accident', x])];
    try { await withBusy('Saving', async () => { for (const [kind, data] of jobs) await api('/daily/log', { method: 'POST', json: body({ kind, data }) }); }); dailyDraft = null; dailyText = ''; toast(`✓ Saved ${jobs.length}`); reload(); }
    catch (e) { toast(e.message); reload(); }
  });
}
// Talk into the Daily report box: record, then SaDina writes it down (kept like any other recording).
let drec = null;
async function dailyMic() {
  const b = $('#d-mic');
  if (!drec) {
    try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), mr = new MediaRecorder(stream), parts = []; mr.ondataavailable = (e) => e.data.size && parts.push(e.data); mr.start(); drec = { mr, parts, stream }; b.textContent = '⏹ Stop'; b.classList.add('rec'); }
    catch { toast('Allow the microphone'); }
    return;
  }
  const { mr, parts, stream } = drec; drec = null;
  await new Promise(res => { mr.onstop = res; mr.stop(); }); stream.getTracks().forEach(t => t.stop());
  const fd = new FormData(); fd.append('audio', new Blob(parts, { type: mr.mimeType || 'audio/webm' }), 'daily.webm'); fd.append('lang', curLang());
  if (window.__mockTranscript) fd.append('mockTranscript', window.__mockTranscript);
  try { const t = await withBusy('Writing it down', () => api('/transcribe', { method: 'POST', body: fd })); dailyText = [$('#d-text').value.trim(), t.text].filter(Boolean).join(' '); renderDaily(); }
  catch (e) { toast(e.message); renderDaily(); }
}

// ---------- V0.21: two kinds of daily report. Hospitality (above) and General (Matanataki): who worked and when, payments made and how,
// what is owed back, petty cash, what is outstanding, and comments from the staff with their names. Plus the General Monthly Report. ----------
const money2 = (n) => (n == null ? '–' : `$${Number(n).toFixed(2)}`);
const hmOf = (h) => `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`;
const atTime = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
// Setup: which kind of daily report this organisation uses (C-suite of that organisation or the admin)
function reportTypeBox(r) {
  const cur = r.type === 'general' ? 'general' : 'hospitality';
  return `<div style="margin-top:12px"><label>Type of daily report</label>${r.canSetType ? `<select id="s-type">${(r.reportTypes || []).map(([k, l]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
    <div class="mute">Hospitality: sales, cash check, kitchen, VAT (cafes and restaurants). General: payments, reimbursements, petty cash, staff hours and comments, plus a monthly report.</div>` : `<div class="mute">${cur === 'general' ? 'General' : 'Hospitality'}. C-suite or the admin can change this here or in Settings.</div>`}</div>`;
}
function wireReportType(r) {
  $('#s-type')?.addEventListener('change', async (e) => {
    const v = e.target.value; if (!confirm(`Switch ${r.org || 'this organisation'} to the ${v === 'general' ? 'General' : 'Hospitality'} daily report? Nothing already saved is lost.`)) { e.target.value = r.type === 'general' ? 'general' : 'hospitality'; return; }
    try { await api('/daily/setup' + (r.orgs ? '?org=' + encodeURIComponent(r.org) : ''), { method: 'PUT', json: { reportType: v } }); toast('Switched'); renderDaily(); } catch (err) { toast(err.message); }
  });
}
function commentList(list, canDelete) {
  return list.map(c => `<div class="drow gcom"><div><b>${esc(c.by)}</b> <span class="mute">${esc(atTime(c.at))}</span><div>${esc(c.text)}</div></div>${canDelete(c) ? `<button class="xbtn" data-cdel="${esc(c.id)}" aria-label="Delete comment">✕</button>` : ''}</div>`).join('') || '<div class="mute">No comments yet.</div>';
}
function wireComments(day, org, reload) {
  $('#gc-add')?.addEventListener('click', async () => {
    const text = $('#gc-text').value.trim(); if (!text) return toast('Write or say the comment first');
    try { await api('/daily/comment', { method: 'POST', json: { day, text, ...(org != null ? { org } : {}) } }); toast('Comment added'); reload(); } catch (e) { toast(e.message); }
  });
  document.querySelectorAll('[data-cdel]').forEach(b => b.onclick = async () => { if (!confirm('Delete this comment?')) return; try { await api('/daily/comment/' + b.dataset.cdel, { method: 'DELETE' }); reload(); } catch (e) { toast(e.message); } });
}
const commentBox = () => `<textarea id="gc-text" rows="2" placeholder="Add a comment (your name goes with it)"></textarea><button class="btn sm" id="gc-add" style="margin-top:6px">Add comment</button>`;

// Staff (workers) on a General organisation: today's comments only, and their own box.
async function renderDailyComments() {
  let r; try { r = await api('/daily/comments'); } catch (e) { return toast(e.message); }
  if (tab !== 'daily') return;
  $('#view').innerHTML = backBar("Today's report") + `<div class="mute" style="margin:-4px 2px 10px">${esc(r.org || '')} · ${esc(dname(r.day))}</div>
    <div class="card"><b>Comments</b><div class="mute">Anything the manager should know about today. Your name and the time go with it.</div>
      <div style="margin-top:6px">${commentList(r.comments, c => c.mine)}</div>${commentBox()}</div>`;
  wireComments(r.day, null, renderDailyComments);
}

async function renderGeneral(r) {
  const S = r.setupFull, g = r.glance, today = r.day === r.today;
  const shift = (n) => { const d = new Date(r.day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const opt = (list, cur) => list.map(x => `<option ${x === cur ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const label = Object.fromEntries(r.paidBy);
  $('#view').innerHTML = backBar('Daily Report') + `
    ${r.orgs ? `<select id="d-org" style="margin-bottom:8px">${r.orgs.map(o => `<option ${o === r.org ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` : ''}
    <div class="dnav"><button class="btn alt sm" id="d-prev" aria-label="Day before">‹</button><input type="date" id="d-day" value="${esc(r.day)}" max="${esc(r.today)}"><button class="btn alt sm" id="d-next" aria-label="Day after" ${today ? 'disabled' : ''}>›</button>${today ? '' : '<button class="btn alt sm" id="d-today">Today</button>'}</div>
    <div class="mute" style="margin:0 2px 8px">${esc(r.setup.companyName || r.org)}${r.setup.managerName ? ` · ${esc(r.setup.managerName)}${r.setup.managerTitle ? ', ' + esc(r.setup.managerTitle) : ''}` : ''}</div>
    ${r.warnings.map(w => `<div class="dwarn">⚠ ${esc(w)}</div>`).join('')}
    <div class="card glance"><b>Day at a glance</b><div class="ggrid">
      <span>Spent today (${g.payments} payment${g.payments === 1 ? '' : 's'})</span><b>${money2(g.spent)}</b>
      <span>Approved</span><b class="pos">${money2(g.approved)}</b><span>Waiting for approval</span><b class="${g.waiting > 0 ? 'neg' : ''}">${money2(g.waiting)}</b>
      <span>Petty cash paid out</span><b>${money2(g.pettyOut)}</b><span>Company card / bank</span><b>${money2(g.company)}</b>
      <span>Owed to suppliers</span><b>${money2(g.owed)}</b><span>Still to reimburse (personal funds)</span><b class="${g.toReimburse > 0 ? 'neg' : ''}">${money2(g.toReimburse)}</b>
      <span>Staff hours (${g.staff} ${g.staff === 1 ? 'person' : 'people'})</span><b>${hmOf(g.hours)}</b><span>Comments</span><b>${g.comments}</b></div></div>
    ${r.atWork ? `<div class="card"><b>At work now</b> <span class="mute">${r.atWork.people.length ? `${r.atWork.people.length} ${r.atWork.people.length === 1 ? 'person' : 'people'} at work · ${hmOf(r.atWork.hoursToday)} worked so far today` : 'Nobody is at work right now'}</span>
      ${r.atWork.people.map(p => `<div class="drow"><div><b>${esc(p.name)}</b>${p.role ? ` <span class="mute">${esc(p.role)}</span>` : ''}<div class="mute">On since ${esc(p.since)}${p.onBreak ? ' · <b>on a break</b>' : ''}</div></div><div class="dright"><b>${hmOf(p.hours)}</b><span class="mute">worked</span></div></div>`).join('')}</div>` : ''}
    ${r.monthToDate ? `<div class="card glance"><div class="ggrid"><span><b>Spent month to date</b> <span class="mute">${esc(dname(r.monthToDate.from))} to ${esc(dname(r.day))}</span></span><b>${money2(r.monthToDate.spent)}</b>${/matanataki/i.test(r.org || '') ? `<span><b>To reimburse month to date</b> <span class="mute">still owed</span></span><b>${money2(r.monthToDate.toReimburse)}</b>` : ''}</div></div>` : ''}
    ${r.sentIn?.length ? `<div class="card"><b>Sent in ${today ? 'today' : 'this day'}, dated another day</b><div class="mute">These count on the date on the receipt. If a date is wrong, open the receipt and fix it.</div>
      ${r.sentIn.map(p => `<div class="drow"><div><b>${money2(p.amount)}</b> ${esc(p.paidTo || p.what || '')}<div class="mute">${esc(dname(p.date))} · ${esc([p.methodLabel, p.stateLabel].filter(Boolean).join(' · '))}</div></div><button class="btn alt sm" data-gday="${esc(p.date)}">Open day</button></div>`).join('')}</div>` : ''}
    <div class="card"><b>Comments</b><div class="mute">From the team. Each shows who wrote it and when. Staff add theirs from Home.</div>
      <div style="margin-top:6px">${commentList(r.comments, () => true)}</div>${commentBox()}</div>
    <details class="card dsec" open><summary>Who worked <span class="mute">${hmOf(g.hours)}</span></summary>
      ${r.staff.map(p => `<div class="drow"><div><b><button class="linkbtn big" data-person="${esc(p.id)}">${esc(p.name)} ›</button></b>${p.role ? ` <span class="mute">${esc(p.role)}</span>` : ''}
        <div>${esc(p.times || 'no times')}${p.breakMinutes ? ` <span class="mute">· break ${p.breakMinutes} min</span>` : ''}</div>${p.work ? `<div class="mute">${esc(p.work)}</div>` : ''}</div>
        <div class="dright"><b>${hmOf(p.hours)}</b><span class="st ${/not clock|Did not/i.test(p.status) ? 'bad' : ''}">${esc(p.status)}</span></div></div>`).join('') || '<div class="mute">Nobody clocked in.</div>'}
      <div class="mute">From clock-in and clock-out. Fix times in Schedule &amp; timesheets.</div></details>
    <details class="card dsec" open><summary>Payments made <span class="mute">${money2(r.totals.total)}</span></summary>
      ${r.payments.map(p => `<div class="drow"><div><b>${p.currency !== 'FJD' ? esc(p.currency) + ' ' + Number(p.amount).toFixed(2) : money2(p.amount)}</b> ${esc(p.paidTo || '')}${p.what ? ` · ${esc(p.what)}` : ''}
        <div class="mute">${esc([p.methodLabel, p.category, p.receiptNo ? '#' + p.receiptNo : '', p.stateLabel, p.source === 'manual' ? 'added by ' + p.by : ''].filter(Boolean).join(' · '))}
        ${p.receiptId ? ` · <a href="/api/receipts/${encodeURIComponent(p.receiptId)}/image?${fileQ()}" target="_blank" rel="noopener">receipt photo</a>` : p.source === 'receipt' ? ' · <span class="bad">no photo</span>' : ''}</div></div>
        ${p.source === 'manual' ? `<button class="xbtn" data-dl="${esc(p.id)}" aria-label="Remove">✕</button>` : ''}</div>`).join('') || '<div class="mute">No payments yet. Receipts sent in by staff show here by themselves.</div>'}
      <div class="ledger" style="margin-top:8px">${r.paidBy.map(([k, l]) => `<span>${esc(l)}</span><b>${money2(r.totals.byMethod[k])}</b>`).join('')}<span><b>Total spent</b></span><b>${money2(r.totals.total)}</b></div>
      <div class="dform"><div class="mute">Add a payment that has no receipt in SaDina (paid by company card, by bank, or bought on credit). Personal money goes through ${rxName()}, so it is approved and paid back.</div>
        <input id="gp-to" placeholder="Paid to"><input id="gp-what" placeholder="What for"><div class="row"><select id="gp-cat">${opt(me.cats || [])}</select><select id="gp-how">${r.manualPaidBy.map(k => `<option value="${k}" ${k === 'company' ? 'selected' : ''}>${esc(label[k])}</option>`).join('')}</select></div>
        <div class="row"><input id="gp-amt" inputmode="decimal" placeholder="Amount $"><input id="gp-no" placeholder="Receipt / invoice #"></div><button class="btn alt sm" id="gp-add">＋ Add payment</button></div></details>
    <details class="card dsec" ${r.reimburse.length ? 'open' : ''}><summary>Reimburse personal funds <span class="mute">${money2(g.toReimburse)} owed</span></summary>
      ${r.reimburse.map(x => `<div class="drow"><div><b>${esc(x.name)}</b><div class="mute">claimed ${money2(x.claimed)}${x.paid ? ` · paid back ${money2(x.paid)}` : ''}${x.waiting ? ` · ${money2(x.waiting)} waiting for approval` : ''}</div></div><div class="dright"><b class="${x.owed > 0 ? 'neg' : 'pos'}">${x.owed > 0 ? money2(x.owed) : 'Paid'}</b></div></div>`).join('') || '<div class="mute">Nobody used their own money today.</div>'}</details>
    <details class="card dsec"><summary>Petty cash</summary><div class="ledger"><span>Put in today</span><b>${money2(r.petty.inToday)}</b><span>Paid out today</span><b>– ${money2(r.petty.outToday)}</b>
      <span>Month so far: in</span><b>${money2(r.petty.monthIn)}</b><span>Month so far: out</span><b>– ${money2(r.petty.monthOut)}</b><span>Month so far: in less out</span><b class="${r.petty.monthNet < 0 ? 'neg' : ''}">${money2(r.petty.monthNet)}</b>
      ${r.petty.balance != null ? `<span>Petty cash on record (all cash in less all paid out)</span><b class="${r.petty.balance < 0 ? 'neg' : ''}">${money2(r.petty.balance)}</b>` : ''}</div></details>
    <details class="card dsec" ${r.outstanding.length ? 'open' : ''}><summary>Outstanding ${r.outstanding.length ? `<span class="bad">${r.outstanding.length}</span>` : ''}</summary>
      ${r.outstanding.map(o => `<div class="drow open"><div>${esc(o.text)}</div></div>`).join('') || '<div class="mute">Nothing outstanding.</div>'}</details>
    <div class="card"><b>Sign-off</b>${r.signoffs.map(x => `<div>✓ <b>${esc(x.role)}</b> ${esc(x.by)} <span class="mute">${esc(new Date(x.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</span></div>`).join('') || '<div class="mute">Not signed yet.</div>'}
      ${r.signoffs.length < 2 && !r.signoffs.some(x => x.by === me.name) ? `<button class="btn sm" id="d-sign" style="margin-top:6px">✍ Sign as ${r.signoffs.length ? 'reviewed' : 'prepared'} by ${esc(me.name.split(' ')[0])}</button>` : ''}</div>
    <div class="row" style="margin:4px 0 10px"><button class="btn alt" id="d-xlsx" style="flex:1">⬇ Excel</button><button class="btn alt" id="d-pdf" style="flex:1">⬇ PDF</button></div>
    ${r.canMonthly ? `<button class="btn" id="g-month" style="width:100%;margin-bottom:10px">📅 Monthly Report</button>` : ''}
    <details class="card dsec"><summary>⚙ Setup</summary>
      <div class="dform two"><label>Company name<input id="s-cafe" value="${esc(S.cafeName)}"></label><label>Manager name<input id="s-mgr" value="${esc(S.managerName)}"></label><label>Manager title<input id="s-title" value="${esc(S.managerTitle)}"></label></div>
      <button class="btn sm" id="s-save" style="margin-top:8px">Save setup</button>${reportTypeBox(r)}</details>`;
  const reload = () => renderDaily(), go2 = (d) => { dailyDay = d; reload(); };
  const body = (extra) => ({ day: r.day, ...(r.orgs ? { org: r.org } : {}), ...extra });
  $('#d-prev').onclick = () => go2(shift(-1)); $('#d-next').onclick = () => go2(shift(1)); $('#d-today')?.addEventListener('click', () => go2(r.today));
  $('#d-day').onchange = (e) => e.target.value && go2(e.target.value);
  $('#d-org')?.addEventListener('change', (e) => { dailyOrg = e.target.value; reload(); });
  wireComments(r.day, r.orgs ? r.org : null, reload);
  $('#gp-add').onclick = async () => { try { await api('/daily/log', { method: 'POST', json: body({ kind: 'payment', data: { paidTo: $('#gp-to').value, what: $('#gp-what').value, category: $('#gp-cat').value, method: $('#gp-how').value, amount: $('#gp-amt').value, receiptNo: $('#gp-no').value } }) }); toast('Payment added'); reload(); } catch (e) { toast(e.message); } };
  document.querySelectorAll('[data-dl]').forEach(b => b.onclick = async () => { if (!confirm('Remove this payment?')) return; try { await api('/daily/log/' + b.dataset.dl, { method: 'DELETE' }); reload(); } catch (e) { toast(e.message); } });
  document.querySelectorAll('[data-person]').forEach(b => b.onclick = () => openPerson(b.dataset.person, 'daily'));
  document.querySelectorAll('#view [data-gday]').forEach(b => b.onclick = () => go2(b.dataset.gday));
  $('#d-sign')?.addEventListener('click', async () => { if (!confirm(`Sign the report for ${dname(r.day)}? A sign-off cannot be taken back.`)) return; try { await api('/daily/signoff', { method: 'POST', json: body({}) }); toast('Signed'); reload(); } catch (e) { toast(e.message); } });
  const exq = DS({ day: r.day, org: r.orgs ? r.org : undefined });
  $('#d-xlsx').onclick = () => download('/daily/export?' + exq, 'Building the daily report');
  $('#d-pdf').onclick = () => download('/daily/export?' + exq + '&format=pdf', 'Building the daily report');
  $('#g-month')?.addEventListener('click', () => { gMonth = r.day.slice(0, 7); go('gmonth'); });
  wireReportType(r);
  $('#s-save').onclick = async () => { try { await api('/daily/setup' + (r.orgs ? '?org=' + encodeURIComponent(r.org) : ''), { method: 'PUT', json: { cafeName: $('#s-cafe').value, managerName: $('#s-mgr').value, managerTitle: $('#s-title').value } }); toast('Setup saved'); reload(); } catch (e) { toast(e.message); } };
}

// The General Monthly Report (the manager, C-suite or the admin): the month's daily reports added up.
let gMonth = null;
async function renderGeneralMonth() {
  const q = DS({ month: gMonth || undefined, org: can.admin() && dailyOrg != null ? dailyOrg : undefined });
  let m; try { m = await api('/daily/month?' + q); } catch (e) { toast(e.message); return go('daily'); }
  if (tab !== 'gmonth') return;
  gMonth = m.month; const g = m.glance, label = Object.fromEntries([['petty', 'Petty cash'], ['personal', 'Personal funds (to reimburse)'], ['company', 'Company card / bank'], ['owed', 'Owed to supplier (on credit)'], ['other', 'Other']]);
  const thisMonth = m.today.slice(0, 7);
  $('#view').innerHTML = backBar('Monthly Report') + `<div class="mute" style="margin:-4px 2px 8px">${esc(m.setup?.cafeName || m.org || '')}</div>
    <div class="dnav"><input type="month" id="gm-month" value="${esc(m.month)}" max="${esc(thisMonth)}"><button class="btn alt sm" id="gm-back">‹ Daily report</button></div>
    <div class="card glance"><b>Month at a glance</b><div class="ggrid">
      <span>Total expenditure (${g.payments} payments)</span><b>${money2(g.spent)}</b><span>Reimbursed (paid back)</span><b>${money2(g.reimbursedPaid)}</b>
      <span>Still to reimburse</span><b class="${g.toReimburse > 0 ? 'neg' : ''}">${money2(g.toReimburse)}</b><span>Staff hours</span><b>${hmOf(g.staffHours)}</b>
      <span>Days with spending</span><b>${g.daysWithSpending}</b><span>Days signed off</span><b>${g.daysSigned} of ${m.byDay.length}</b><span>Comments</span><b>${g.comments}</b></div></div>
    <div class="card"><b>How it was paid</b><div class="ledger">${Object.entries(label).map(([k, l]) => `<span>${esc(l)}</span><b>${money2(m.totals.byMethod[k])}</b>`).join('')}<span><b>Total</b></span><b>${money2(m.totals.total)}</b></div></div>
    <details class="card dsec" open><summary>Reimbursements <span class="mute">${money2(g.toReimburse)} owed</span></summary>
      ${m.reimburse.map(x => `<div class="drow"><div><b>${esc(x.name)}</b><div class="mute">claimed ${money2(x.claimed)} · paid back ${money2(x.paid)}${x.waiting ? ` · ${money2(x.waiting)} waiting for approval` : ''}${x.approved ? ` · ${money2(x.approved)} approved, not paid` : ''}</div></div><div class="dright"><b class="${x.owed > 0 ? 'neg' : 'pos'}">${x.owed > 0 ? money2(x.owed) : 'Paid'}</b></div></div>`).join('') || '<div class="mute">No personal funds used this month.</div>'}</details>
    <details class="card dsec"><summary>Petty cash</summary><div class="ledger"><span>Cash put in</span><b>${money2(m.petty.in)}</b><span>Paid out</span><b>– ${money2(m.petty.out)}</b><span>In less out</span><b class="${m.petty.net < 0 ? 'neg' : ''}">${money2(m.petty.net)}</b>
      ${m.petty.balance != null ? `<span>Petty cash on record</span><b>${money2(m.petty.balance)}</b>` : ''}</div></details>
    <details class="card dsec"><summary>By category</summary><div class="ledger">${m.byCategory.map(c => `<span>${esc(c.category)} (${c.count})</span><b>${money2(c.amount)}</b>`).join('') || '<span class="mute">Nothing spent</span><b></b>'}</div></details>
    <details class="card dsec"><summary>Staff hours <span class="mute">${hmOf(m.hours)}</span></summary>${m.staff.map(p => `<div class="drow"><div><b>${esc(p.name)}</b><div class="mute">${p.days} day${p.days === 1 ? '' : 's'}${p.notClockedOut ? ` · ${p.notClockedOut} not clocked out` : ''}</div></div><div class="dright"><b>${hmOf(p.hours)}</b></div></div>`).join('') || '<div class="mute">No hours this month.</div>'}</details>
    <details class="card dsec"><summary>Day by day</summary>${m.byDay.map(d => `<div class="drow tap" data-gday="${esc(d.day)}"><div><b>${esc(dname(d.day))}</b><div class="mute">${d.payments} payment${d.payments === 1 ? '' : 's'} · ${d.staff} worked · ${hmOf(d.hours)}${d.comments ? ` · ${d.comments} comment${d.comments === 1 ? '' : 's'}` : ''}${d.signed ? ' · ✓ signed' : ''}</div></div><div class="dright"><b>${money2(d.spent)}</b></div></div>`).join('') || '<div class="mute">Nothing yet this month.</div>'}</details>
    <details class="card dsec" ${m.outstanding.length ? 'open' : ''}><summary>Outstanding ${m.outstanding.length ? `<span class="bad">${m.outstanding.length}</span>` : ''}</summary>${m.outstanding.map(o => `<div class="drow open"><div><span class="mute">${esc(dname(o.day))}</span> ${esc(o.text)}</div></div>`).join('') || '<div class="mute">Nothing outstanding.</div>'}</details>
    <div class="row" style="margin:4px 0 10px"><button class="btn alt" id="gm-xlsx" style="flex:1">⬇ Excel</button><button class="btn alt" id="gm-pdf" style="flex:1">⬇ PDF</button></div>`;
  $('#gm-month').onchange = (e) => { if (e.target.value) { gMonth = e.target.value; renderGeneralMonth(); } };
  $('#gm-back').onclick = () => go('daily');
  document.querySelectorAll('[data-gday]').forEach(b => b.onclick = () => { dailyDay = b.dataset.gday; go('daily'); });
  const xq = DS({ month: m.month, org: can.admin() && dailyOrg != null ? dailyOrg : undefined });
  $('#gm-xlsx').onclick = () => download('/daily/month/export?' + xq, 'Building the monthly report');
  $('#gm-pdf').onclick = () => download('/daily/month/export?' + xq + '&format=pdf', 'Building the monthly report');
}

async function renderAccount() {
  const p = cfg.providers, prov = (r) => r.provider === 'claude' ? 'Claude, run by Anthropic (in the United States)' : r.provider === 'mock' ? 'a test stand-in (nothing leaves this computer)' : `${r.model || 'a model'}${r.baseUrl ? ' at ' + r.baseUrl.replace(/^https?:\/\//, '').split('/')[0] : ''}`;
  const parseWhere = prov(p.parse), sttWhere = p.stt.configured ? (p.stt.provider === 'mock' ? prov(p.stt) : `the speech service at ${String(p.stt.baseUrl || '').replace(/^https?:\/\//, '').split('/')[0] || 'the configured address'}`) : 'nobody (speech is off)';
  const dobText = me.dob ? new Date(me.dob + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  $('#view').innerHTML = backBar('Account') + `<div class="accthead">${avatar(me, 'av big')}<div><b style="font-size:calc(21px*var(--fs,1))">${esc(me.name)}</b><div class="mute">${esc(me.roleLabel || me.role)}${me.org ? ' · ' + esc(me.org) : ''}</div></div></div>
    <div class="card acc"><h3>Personal info</h3>
      <div class="photorow">${avatar(me, 'av big')}<div class="stack"><label class="btn alt sm" style="margin:0">📷 ${me.photoV ? 'Change photo' : 'Add a photo'}<input type="file" id="a-photo" accept="image/*" hidden></label>${me.photoV ? '<button class="btn alt sm" id="a-nophoto">Remove photo</button>' : ''}</div></div>
      <div class="mute">Your photo shows in Chat instead of your initials (${esc(initials(me.name))}).</div>
      <div class="row"><div><label>First name</label><input id="a-first" value="${esc(me.firstName)}" autocomplete="given-name"></div><div><label>Last name</label><input id="a-last" value="${esc(me.lastName)}" autocomplete="family-name"></div></div>
      <label>Date of birth</label><input id="a-dob" type="date" value="${esc(me.dob || '')}" max="${esc(cfg.today)}" min="1900-01-01">${dobText ? `<div class="mute">${esc(dobText)}</div>` : ''}
      <button class="btn" id="a-save1" style="width:100%;margin-top:10px">Save personal info</button></div>
    <div class="card acc"><h3>Sign-in &amp; security</h3>
      <label>Email (you can log in with it)</label><input id="a-email" type="email" autocapitalize="off" value="${esc(me.email || '')}" placeholder="name@example.com">
      <label>Mobile</label><input id="a-phone" type="tel" inputmode="tel" value="${esc(me.phone || '')}" placeholder="+679 912 3456">
      <button class="btn" id="a-save2" style="width:100%;margin-top:10px">Save email and mobile</button>
      <h4>Password</h4>
      ${accOpen === 'pw' ? `<div class="mute">At least 8 letters, numbers or signs. A few words together works well.</div>
        <label>New password</label><div class="pwbox"><input id="a-p1" type="password" autocomplete="new-password" autocapitalize="off">${PW_EYE}</div>
        <label>Type it again</label><div class="pwbox"><input id="a-p2" type="password" autocomplete="new-password" autocapitalize="off">${PW_EYE}</div>
        <div class="row" style="margin-top:8px"><button class="btn sm" id="a-pwsave">Save password</button><button class="btn alt sm" id="a-pwcancel">Cancel</button></div>`
        : `<button class="btn alt" id="a-pw" style="width:100%">🔑 Change password</button>`}
      <button class="btn alt" id="a-out" style="width:100%;margin-top:8px">Sign out my other phones</button>
      <h4>Your data</h4>
      <div class="datanote">
        <p><b>Where it is kept.</b> Your records, receipt photos and voice recordings are kept by SaDina on the computer ${esc(me.org || 'your organisation')} runs it on, not on this phone.</p>
        <p><b>Who can see it.</b> You, the managers of ${esc(me.org || 'your organisation')}, and the admin. Messages are seen by the people you send them to.</p>
        <p><b>Your password</b> is kept scrambled (hashed), so nobody can read it, not even the admin. Sign-in links work once and run out.</p>
        <p><b>Every change</b> (records, approvals, payments, edits) is written in a log that shows if anyone tampers with it.</p>
        <p><b>To understand your words and receipts</b>, SaDina sends them to ${esc(parseWhere)}. Recordings are written down by ${esc(sttWhere)}.${p.sovereign ? ' Sovereign mode is on: nothing is sent anywhere else.' : ''}</p>
        <p><b>Recordings</b> are kept so a manager can check a record.${me.speechConsent ? ' You have also said yes to them helping SaDina learn accents; turn that off in Settings.' : ' They are not used to teach SaDina, because you turned that off in Settings.'}</p>
      </div></div>
    <div class="card acc"><h3>General</h3>
      <div class="item" style="cursor:default"><span>Version</span><b>sadinaOS ${esc(cfg.version || '')}</b></div>
      <div class="item" style="cursor:default"><span>Updated</span><b>${cfg.released ? esc(longDate(cfg.released)) : '–'}</b></div>
      <button class="btn alt sm" id="a-whatsnew" style="margin:6px 0">What's new</button> <button class="btn alt sm" id="a-checkupd" style="margin:6px 0">Check for an update</button>
      <div class="item" style="cursor:default"><span>Signed in as</span><span>${esc(me.email || me.name)}</span></div>
      <div class="item" style="cursor:default"><span>Organisation</span><span>${esc(me.org || '–')}</span></div></div>`;
  wireEyes();
  const saveMe = async (body, msg) => { try { const r = await api('/me/account', { method: 'POST', json: body }); Object.assign(me, r.user); toast(msg); remember(me); $('#badge').innerHTML = `${avatar(me)}${esc(me.name.split(' ')[0])} ▾`; renderAccount(); } catch (e) { toast(e.message); } };
  $('#a-save1').onclick = () => saveMe({ firstName: $('#a-first').value, lastName: $('#a-last').value, dob: $('#a-dob').value }, 'Saved');
  $('#a-save2').onclick = () => saveMe({ email: $('#a-email').value, phone: $('#a-phone').value }, 'Saved');
  $('#a-pw')?.addEventListener('click', () => { accOpen = 'pw'; renderAccount(); setTimeout(() => $('#a-p1')?.focus(), 50); });
  $('#a-whatsnew')?.addEventListener('click', () => showWhatsNew(true));   // V0.21.4
  $('#a-checkupd')?.addEventListener('click', async () => { updateBar = false; await checkVersion(); if (!document.querySelector('.updbar')) toast(`You have the latest version (${cfg.version}).`); });
  $('#a-out').onclick = async () => { if (!confirm('Sign out SaDina on every other phone and computer? This one stays signed in.')) return; try { const r = await api('/me/signout-others', { method: 'POST', json: {} }); toast(r.sessions ? `Signed out on ${r.sessions} other${r.sessions === 1 ? '' : 's'}` : 'You were not signed in anywhere else'); } catch (e) { toast(e.message); } };
  $('#a-pwcancel')?.addEventListener('click', () => { accOpen = null; renderAccount(); });
  $('#a-pwsave')?.addEventListener('click', async () => {
    if ($('#a-p1').value !== $('#a-p2').value) return toast('The two passwords are different');
    try { await api('/me/password', { method: 'POST', json: { password: $('#a-p1').value } }); accOpen = null; toast('New password saved'); renderAccount(); } catch (e) { toast(e.message); }
  });
  $('#a-photo').onchange = async (e) => {
    const f0 = e.target.files[0]; e.target.value = ''; if (!f0) return;   // V0.19 (review 22): the same photo can be chosen again after a failure
    try { const fd = new FormData(); fd.append('image', await shrinkPhoto(f0, { maxSide: 1200 }));
      const r = await withBusy('Adding your photo', () => api('/me/photo', { method: 'POST', body: fd })); me.photoV = r.photoV; me.hasPhoto = true; toast('Photo added'); $('#badge').innerHTML = `${avatar(me)}${esc(me.name.split(' ')[0])} ▾`; renderAccount(); } catch (err) { toast(err.message); }
  };
  $('#a-nophoto')?.addEventListener('click', async () => { if (!confirm('Remove your photo?')) return; try { await api('/me/photo', { method: 'DELETE' }); me.photoV = ''; me.hasPhoto = false; $('#badge').innerHTML = `${avatar(me)}${esc(me.name.split(' ')[0])} ▾`; renderAccount(); } catch (e) { toast(e.message); } });
}

// ---------- V1.0: Team (managers): who is in, shifts, timesheet, and the live VAT estimate ----------
let teamTimer = null, teamDay = null, vatAsOf = '';
const hm = (m) => `${Math.floor((m || 0) / 60)}h ${String((m || 0) % 60).padStart(2, '0')}m`;
// V0.12: the team part of Schedules and timesheets (managers): who is in, add a shift, fix a time (managers only, with a reason), Excel.
let fixing = null, teamAdd = false;
async function drawTeam() {
  clearInterval(teamTimer);
  const el = $('#teamsec'); if (!el) return;
  let t, users, asks = [];
  try { [t, users, asks] = await Promise.all([api('/clock/team' + (teamDay ? '?day=' + teamDay : '')), api('/users').catch(() => []), me.perms?.overrideClock ? api('/time/requests?scope=team').catch(() => []) : []]); } catch (e) { return toast(e.message); }
  if (tab !== 'time' || !$('#teamsec')) return;
  // V0.13: hours people asked for. Yes makes the change (as a manager fix, with their reason); No tells them.
  // V0.22 (review 0.22): grouped by person, a ✓ tick for each day and "Tick all" for the person, like confirming shifts.
  const byPerson = asks.reduce((o, a) => { (o[a.userId] = o[a.userId] || []).push(a); return o; }, {});
  const askCard = asks.length ? `<div class="card"><b>Hours to tick <span class="obadge">${asks.length}</span></b>${Object.values(byPerson).map(list => `<div class="person"><div class="top"><div><b>${esc(list[0].name)}</b></div>${list.length > 1 ? `<button class="btn ok sm" data-ask-all="${list.map(a => a.id).join(',')}">✓ Tick all ${list.length}</button>` : ''}</div>
      ${list.map(a => `<div class="askrow"><span><b>${esc(dname(a.day))}</b> ${esc(a.start)}–${esc(a.end)}${a.note ? `<span class="mute"> · ${esc(a.note)}</span>` : ''}</span><span class="row">${a.voiceId ? `<button class="btn alt sm mplay" data-v="${esc(a.voiceId)}" aria-label="Play">▶</button>` : ''}<button class="btn ok sm" data-ask-yes="${a.id}" aria-label="Tick ${esc(dname(a.day))}">✓</button><button class="btn alt sm" data-ask-no="${a.id}" aria-label="Say no to ${esc(dname(a.day))}">✕</button></span></div>`).join('')}</div>`).join('')}</div>` : '';
  const chip = (p) => ({ none: ['none', 'Not in'], in: ['verified', 'Working'], break: ['review', 'On break'], out: ['none', 'Finished'] })[p.state];   // V0.18 (review 11): green, yellow, then no colour
  const KL = { in: 'Clock in', break_start: 'Break start', break_end: 'Break end', out: 'Finish' };
  const fixForm = (p) => `<div class="card fixbox"><b>Fix ${esc(p.name.split(' ')[0])}'s times</b>
    ${p.events.map(e => `<div class="row fixrow"><span>${KL[e.kind]}</span><input type="time" data-fx="${e.id}" value="${esc(e.local)}"><label class="mute"><input type="checkbox" data-rm="${e.id}"> remove</label></div>`).join('')}
    <div class="row fixrow"><select id="fx-kind"><option value="">Add a missing time…</option>${Object.entries(KL).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><input type="time" id="fx-time"></div>
    <label>Reason</label><input id="fx-why" placeholder="Forgot to clock out">
    <div class="row" style="margin-top:8px"><button class="btn sm" id="fx-save">Save changes</button><button class="btn alt sm" id="fx-cancel">Cancel</button></div></div>`;
  const people = t.people.map(p => { const [c, l] = chip(p); return `<div class="person"><div class="top"><div><b>${esc(p.name)}</b><div class="mute">${p.shift ? `Shift ${esc(p.shift.start)}–${esc(p.shift.end)} · ${p.shift.plan ? esc(p.shift.plan) + ' · ' : ''}` : ''}${p.firstIn ? 'in ' + esc(p.firstIn) : ''}${p.lastOut ? ' · out ' + esc(p.lastOut) : ''}${p.breakMinutes ? ` · break ${p.breakMinutes} min` : ''}${p.openTodos ? ` · ${p.openTodos} to-dos` : ''}</div></div>
      <div style="text-align:right"><span class="pill ${c}">${l}</span><div><b>${esc(p.worked)}</b></div></div></div>
      ${p.flags.filter(f => f.level !== 'info').map(f => `<div class="flag">⚑ ${esc(f.msg)}</div>`).join('')}${p.events.filter(e => e.note).map(e => `<div class="mute">✎ ${esc(KL[e.kind])} ${esc(e.local)}: ${esc(e.note)}</div>`).join('')}
      <div class="row" style="margin-top:4px;gap:6px">${me.perms?.overrideClock && (p.id !== me.id || ['ceo', 'admin'].includes(me.role)) && fixing !== p.id ? `<button class="btn alt sm" data-fix="${p.id}">✎ Fix times</button>` : ''}<button class="btn alt sm" data-shifts="${p.id}">✎ Shifts</button></div>${fixing === p.id ? fixForm(p) : ''}</div>`; }).join('');
  el.innerHTML = `${askCard}<div class="card"><div class="item" style="cursor:default"><b style="font-size:calc(18px*var(--fs,1))">${t.now ? 'Today' : esc(dname(t.day))}</b><input type="date" id="tm-day" value="${esc(t.day)}" style="width:auto;padding:4px 8px"></div>
      ${people || `<p class="mute">Nobody on ${t.now ? 'today' : 'that day'}.</p>`}</div>
    <details class="rd card" ${teamAdd ? 'open' : ''} id="sh-box"><summary><b>＋ Add a shift</b></summary>
      <div class="row"><div><label>Person</label><select id="sh-who">${users.filter(u => u.active).map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join('')}</select></div><div><label>Date</label><input id="sh-date" type="date" value="${esc(t.day)}"></div></div>
      <div class="row"><div><label>Start</label><input id="sh-start" type="time" value="08:00"></div><div><label>End</label><input id="sh-end" type="time" value="16:00"></div></div>
      ${cfg.noVat ? `<label>What will they be working on? (you can leave it blank)</label><textarea id="sh-plan" rows="2" maxlength="300" placeholder="For example: planting at the nursery"></textarea>` : ''}
      <button class="btn" id="sh-add" style="width:100%;margin-top:8px">Add shift</button>
      <button class="btn alt" id="sh-open" style="width:100%;margin-top:6px">✎ Change this person's shifts</button></details>
    ${pageShare('tx-team', 'Team schedule')}`;
  $('#tm-day').onchange = (e) => { teamDay = e.target.value; drawTeam(); };
  $('#sh-box').ontoggle = (e) => { teamAdd = e.target.open; };
  $('#sh-add').onclick = async () => { try { await api('/shifts', { method: 'POST', json: { userId: $('#sh-who').value, date: $('#sh-date').value, start: $('#sh-start').value, end: $('#sh-end').value, plan: $('#sh-plan')?.value || '' } }); toast('Shift added'); drawTeam(); } catch (e) { toast(e.message); } };
  $('#tx-team').onclick = () => pageFile('/export/time?scope=team', 'Building the team timesheet');
  el.querySelectorAll('[data-fix]').forEach(b => b.onclick = () => { fixing = b.dataset.fix; drawTeam(); });
  const toShifts = (id) => openPerson(id, 'time', { tab: 'schedule', week: t.day, day: t.day });
  el.querySelectorAll('[data-shifts]').forEach(b => b.onclick = () => toShifts(b.dataset.shifts));
  $('#sh-open').onclick = () => toShifts($('#sh-who').value);
  el.querySelectorAll('.mplay').forEach(b => b.onclick = () => playVoice(b.dataset.v, b));
  const decide = async (id, accept) => { const note = accept ? '' : (prompt('Why not? (optional, they will see this)', '') ?? null); if (note === null) return;
    try { const r = await api(`/time/requests/${id}/decide`, { method: 'POST', json: { accept, note } }); toast(accept ? `✓ Ticked.${r.worked ? ' Worked ' + r.worked + '.' : ''}` : 'Told them no.'); } catch (e) { toast(e.message); } drawTeam(); };
  el.querySelectorAll('[data-ask-yes]').forEach(b => b.onclick = () => decide(b.dataset.askYes, true));
  el.querySelectorAll('[data-ask-no]').forEach(b => b.onclick = () => decide(b.dataset.askNo, false));
  el.querySelectorAll('[data-ask-all]').forEach(b => b.onclick = async () => { try { const r = await withBusy('Ticking hours', () => api('/time/requests/approve', { method: 'POST', json: { ids: b.dataset.askAll.split(',') } })); toast(`✓ ${r.approved} day${r.approved === 1 ? '' : 's'} ticked${r.skipped.length ? `, ${r.skipped.length} not` : ''}`); } catch (e) { toast(e.message); } drawTeam(); });
  $('#fx-cancel')?.addEventListener('click', () => { fixing = null; drawTeam(); });
  $('#fx-save')?.addEventListener('click', async () => {
    const p = t.people.find(x => x.id === fixing), changes = [];
    for (const e of p.events) { if (el.querySelector(`[data-rm="${e.id}"]`).checked) changes.push({ id: e.id, remove: true }); else { const v = el.querySelector(`[data-fx="${e.id}"]`).value; if (v && v !== e.local) changes.push({ id: e.id, time: v }); } }
    if ($('#fx-kind').value && $('#fx-time').value) changes.push({ kind: $('#fx-kind').value, time: $('#fx-time').value });
    if (!changes.length) return toast('Nothing changed');
    try { const r = await api('/clock/override', { method: 'POST', json: { userId: p.id, day: t.day, reason: $('#fx-why').value, changes } }); fixing = null; toast(`Saved. ${p.name.split(' ')[0]} worked ${r.worked}.`); drawTeam(); } catch (e) { toast(e.message); }
  });
  if (t.now && !fixing) teamTimer = setInterval(() => { if (tab === 'time' && !fixing && !document.querySelector('#view input:focus, #view select:focus, #view textarea:focus') && !$('#sh-plan')?.value) drawTeam(); else if (tab !== 'time') clearInterval(teamTimer); }, 30000);
}
const renderTeam = drawTeam;
// V0.13.2: the VAT estimate made simple. VAT on the receipts and their total, for the months picked on Downloads and shares,
// then "Export sales tax report". The Xero replay (sales as well as purchases) is still there, folded away under "Xero".
let vatOpen = false;
function simpleVat(r, v) {
  const range = rangeLabel(filesState());
  return `<div class="card vat"><div class="item" style="cursor:default"><b style="font-size:calc(18px*var(--fs,1))">VAT estimate</b><span class="mute">${esc(range)}</span></div>
    ${r ? `<div class="sum"><div><b>${money(r.vat)}</b><span class="mute">VAT</span></div><div><b>${money(r.total)}</b><span class="mute">total, ${r.receipts} receipt${r.receipts === 1 ? '' : 's'}</span></div></div>` : '<p class="mute">Could not work it out.</p>'}
    <button class="btn" id="vat-xl" style="width:100%;margin-top:8px">${SHARE_SVG} Export sales tax report</button>
    <details class="rd"><summary>Xero</summary>${vatCard(v).replace(/^<div class="card[^"]*">/, '<div>')}</details></div>`;
}
// The VAT estimate: replayed from a Xero sales tax export. Always labelled an estimate, never a filing.
function vatCard(v) {
  const imp = `<label class="btn ${v && !v.empty ? 'alt sm' : ''}" style="margin:0">⬆ ${v && !v.empty ? 'Import a new export' : 'Import the Xero sales tax export'}<input type="file" id="vat-file" accept=".csv,.xlsx,.xls,text/csv" hidden></label>`;
  if (!v || v.empty) return `<div class="card"><b style="font-size:calc(18px*var(--fs,1))">VAT estimate</b><p>Import a full year of the sales tax report from Xero (Reports, Sales Tax Report, with transactions; export as Excel or CSV). SaDina replays it and shows the VAT owing for today, the month and the quarter, so you can compare it with the returns you filed.</p>${imp}</div>`;
  const box = (title, x, note) => `<div><span class="mute">${title}</span><b>${money(x.owing)}</b><span class="mute">${note || `${money(x.out)} on sales − ${money(x.in)} on purchases`}</span></div>`;
  return `<div class="card vat"><div class="item" style="cursor:default"><b style="font-size:calc(18px*var(--fs,1))">VAT owing <span class="pill review">estimate</span></b><input type="date" id="vat-asof" value="${esc(v.asOf)}" min="${esc(v.from)}" max="${esc(v.to)}" style="width:auto;padding:4px 8px"></div>
    <div class="mute">As of ${esc(v.asOf)}${v.asOf === v.to && v.to < cfg.today ? ' (the last day in the export; this is a replay)' : ''}. From Xero data ${esc(v.from)} to ${esc(v.to)}.</div>
    <div class="sum vatsum">${box('Today', v.today)}${box('This month', v.month)}${box(v.period === 'monthly' ? 'This quarter' : 'This quarter (return period)', v.quarter)}</div>
    ${v.setAside > 0 ? `<div class="setaside">💰 Sales on ${esc(v.asOf)} included <b>${money(v.setAside)}</b> of VAT. That money belongs to FRCS: move it to the tax account today.</div>` : ''}
    <details class="rd"><summary>Compare with returns you filed</summary>
      <div class="row" style="margin:6px 0"><label style="margin:0;align-self:center">Returns are</label><select id="vat-period" style="width:auto"><option value="quarterly" ${v.period === 'quarterly' ? 'selected' : ''}>quarterly</option><option value="monthly" ${v.period === 'monthly' ? 'selected' : ''}>monthly</option></select></div>
      <table><tr><td class="mute">Period</td><td class="n mute">SaDina</td><td class="n mute">Filed</td><td class="n mute">Gap</td></tr>
      ${v.periods.map(p => `<tr><td>${esc(p.label)}</td><td class="n">${money(p.owing)}</td><td class="n"><input data-filed="${esc(p.period)}" inputmode="decimal" value="${p.filed ?? ''}" style="width:88px;padding:3px 6px;text-align:right"></td><td class="n ${p.gap != null && Math.abs(p.gap) > 1 ? 'gapbad' : ''}">${p.gap == null ? '–' : money(p.gap)}</td></tr>`).join('')}</table>
      <button class="btn sm" id="vat-save" style="margin-top:8px">Save filed amounts</button></details>
    <div class="mute" style="margin-top:8px">${v.import ? `Imported ${esc(v.import.filename || '')}: ${v.import.lines} lines${v.import.skipped ? `, ${v.import.skipped} skipped (totals or blanks)` : ''}. Columns used: ${esc(Object.entries(v.import.columns).map(([k, c]) => `${k} = "${c}"`).join(', '))}.` : ''} Only as accurate as the VAT coding in Xero. Not a VAT return.</div>
    <div style="margin-top:8px">${imp}</div></div>`;
}
function wireVat(v, redraw = renderTeam) {
  $('#vat-file')?.addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const fd = new FormData(); fd.append('file', f);
    try { const r = await withBusy('Reading the Xero export', () => api('/vat/import', { method: 'POST', body: fd })); toast(`Imported ${r.lines} lines (${r.sales} sales, ${r.purchases} purchases)`); vatAsOf = ''; redraw(); }
    catch (err) { toast(err.message); if (err.data?.headers) alert('SaDina could not find a date column and a VAT column. The columns in that file are:\n\n' + err.data.headers.filter(Boolean).join(', ')); }
  });
  $('#vat-asof')?.addEventListener('change', (e) => { vatAsOf = e.target.value; redraw(); });
  $('#vat-period')?.addEventListener('change', async (e) => { await api('/vat/settings', { method: 'POST', json: { period: e.target.value } }); redraw(); });
  $('#vat-save')?.addEventListener('click', async () => {
    const filed = {}; document.querySelectorAll('[data-filed]').forEach(i => filed[i.dataset.filed] = i.value.trim());
    try { await api('/vat/settings', { method: 'POST', json: { filed } }); toast('Saved'); redraw(); } catch (e) { toast(e.message); }
  });
}

// ---------- V1.0: first-use screens. One picture, one line, one button per screen (Facebook and M-PAiSA lessons). ----------
function showWelcome(start = 0) {   // V0.13.1: Settings, Profile and language opens straight at the choices (start 2)
  // V1.1: what SaDina is, the three things you can do, then pick how you use it and your language.
  const PROF = [['full', micCoin() + noteCoin(), 'Voice and text', 'Talk or type, whichever works'], ['voice', micCoin(), 'Voice only', 'Big buttons, nothing to read']];   // V1.1: same cartoon coins as everywhere else; no Text only
  const steps = [
    { pic: seacoin({ cls: '' }), line: `Bula ${esc(me.name.split(' ')[0])}! SaDina keeps your work records for you.`, sub: 'Your hours, receipts and notes, all in one place.' },
    { pic: `<div class="w3">${chatCoin({ cls: '' })}${noteCoin({ cls: '' })}${clockCoin({ cls: '' })}${receiptCoin({ cls: '' })}</div>`, line: 'What you can do', sub: '<b>Team chat</b>: message anyone.<br><b>Notes</b>: say it, SaDina makes your to-do list.<br><b>Schedule</b>: clock in and out.<br><b>' + rxName() + '</b>: snap a photo.' },
    { pic: '', line: 'How do you like to use SaDina?', sub: '', choose: 'profile' },
    ...(cfg.englishOnly ? [] : [{ pic: '', line: 'Which language?', sub: 'You can change it any time.', choose: 'lang' }]),
  ];
  let i = start, profile = me.profile === 'text' ? 'full' : me.profile, lang = LANG_SHORT[me.lang] ? me.lang : 'en';
  const bg = document.createElement('div'); bg.className = 'welcome';
  const draw = () => {
    const st = steps[i];
    const choices = st.choose === 'profile' ? `<div class="wchoices">${PROF.map(([k, ic, l, sub]) => `<button class="wchoice ${profile === k ? 'on' : ''}" data-p="${k}"><span class="wic">${ic}</span><b>${l}</b><span>${sub}</span></button>`).join('')}</div>`
      : st.choose === 'lang' ? `<div class="wchoices">${Object.entries(LANG_SHORT).map(([k, l]) => `<button class="wchoice ${lang === k ? 'on' : ''}" data-l="${k}"><b>${l}</b>${k === 'all' ? '<span>English, Vakaviti, Hindi and Rotuman</span>' : ''}</button>`).join('')}</div>` : '';
    bg.innerHTML = `<div class="wcard">${st.pic ? `<div class="wpic">${st.pic}</div>` : ''}<div class="wline">${st.line}</div>${st.sub ? `<div class="mute wsub">${st.sub}</div>` : ''}${choices}
      <div class="wdots">${steps.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div>
      <button class="btn" id="w-next" style="width:100%;font-size:calc(19px*var(--fs,1));min-height:56px">${i === steps.length - 1 ? 'Start' : 'Next'}</button>
      ${i < 2 ? '<button class="forgot" id="w-skip">Skip</button>' : ''}</div>`;
    bg.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { profile = b.dataset.p; draw(); });
    bg.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { lang = b.dataset.l; draw(); });
    bg.querySelector('#w-next').onclick = () => { if (i < steps.length - 1) { i++; draw(); } else done(true); };
    bg.querySelector('#w-skip')?.addEventListener('click', () => { i = 2; draw(); });
  };
  const done = async (save) => {
    localStorage.setItem('sadina_welcomed_' + me.id, '1'); bg.remove();
    if (!save) return;
    localStorage.setItem('sadina_lang_' + me.id, lang);
    try { await api('/me/prefs', { method: 'POST', json: { profile, lang } }); } catch (e) { return toast(e.message); }
    if (profile !== me.profile) boot(); else { me.lang = lang; go(tab); }
  };
  draw(); document.body.appendChild(bg);
}

// ---------- shell ----------
// V4: people who used this phone. PIN users are listed so switching is one tap plus a PIN.
// Voice-only users (who cannot type) keep their sign-in on this phone, so tapping their name switches straight back.
const recent = () => { try { return JSON.parse(localStorage.getItem('sadina_people2') || '[]').filter(p => p && p.name); } catch { return []; } };
const remember = (u) => localStorage.setItem('sadina_people2', JSON.stringify([{ id: u.id, name: u.name, login: u.email || u.name, voice: u.profile === 'voice' }, ...recent().filter(p => p.id !== u.id)].slice(0, 8)));
const forget = (id) => localStorage.setItem('sadina_people2', JSON.stringify(recent().filter(p => p.id !== id)));
const savedVoice = () => { try { return JSON.parse(localStorage.getItem('sadina_voice_sessions') || '{}'); } catch { return {}; } };
const keepVoice = (id, t) => { const v = savedVoice(); if (t) v[id] = t; else delete v[id]; localStorage.setItem('sadina_voice_sessions', JSON.stringify(v)); };
const initials = (n) => String(n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
// V0.14: a person's photo if they added one, otherwise their initials (JS for Jodi Smith)
const photoUrl = (id, v) => `/api/users/${encodeURIComponent(id)}/photo?${fileQ()}&v=${encodeURIComponent(v)}`;
const avatar = (u, cls = 'av') => u.photoV ? `<span class="${cls} pic"><img src="${photoUrl(u.id, u.photoV)}" alt=""></span>` : `<span class="${cls}">${esc(initials(u.name))}</span>`;
// V0.14: the sign-in pages are all orange, with the sand dollar and SaDina in the middle and no small logo at the top.
const loginPage = (on) => document.body.classList.toggle('loginpage', on);
const PW_EYE = '<button type="button" class="pweye" aria-label="Show password">👁</button>';
const wireEyes = () => document.querySelectorAll('.pweye').forEach(b => b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; b.setAttribute('aria-label', i.type === 'password' ? 'Show password' : 'Hide password'); });
function showLogin(msg, login = '') {
  loginPage(true); $('#nav').style.display = 'none'; $('#badge').innerHTML = ''; $('#gear').hidden = true;
  const people = recent(), voice = savedVoice();
  $('#view').innerHTML = `<div class="login-logo">${seacoin({ cls: '' })}<b>SaDina</b></div>
    <div class="card"><b style="font-size:calc(20px*var(--fs,1))">Log in</b>
    ${people.length ? `<div class="people">${people.map(p => `<span class="pchip"><button class="chip ${p.login === login ? 'on' : ''}" data-person="${esc(p.id)}">${p.voice ? '🎤 ' : ''}${esc(p.name)}</button><button class="pchipx" data-forget="${esc(p.id)}" aria-label="Take ${esc(p.name)} off this list">✕</button></span>`).join('')}</div>` : ''}
    <label>Email or name</label><input id="l-name" type="text" inputmode="email" autocomplete="username" autocapitalize="off" value="${esc(login)}" placeholder="you@example.com">
    <label>Password</label><div class="pwbox"><input id="l-pin" type="password" autocomplete="current-password" autocapitalize="off">${PW_EYE}</div>
    <button class="btn" id="l-go" style="margin-top:12px;width:100%">Log in</button>
    <button class="forgot" id="l-forgot">Forgot password?</button>
    ${msg ? `<p class="mute">${esc(msg)}</p>` : ''}</div>`;
  document.querySelectorAll('[data-person]').forEach(b => b.onclick = () => {
    const p = people.find(x => x.id === b.dataset.person);
    if (p.voice && voice[p.id]) { localStorage.setItem('mpl_token', voice[p.id]); return boot(); }
    if (p.voice) return showLogin(`${p.name} needs a new phone link from the admin (More, People, Phone link).`);
    showLogin(msg, p.login);
  });
  // V0.22.4: the ✕ takes a name off this phone's list. The person's account is not touched, and signing in here again puts the name back.
  document.querySelectorAll('[data-forget]').forEach(b => b.onclick = () => {
    const p = people.find(x => x.id === b.dataset.forget), typed = $('#l-name').value.trim();
    if (p.voice && !confirm(`Take ${p.name} off this phone? They sign in with a phone link, so they will need a new one to use SaDina here again.`)) return;
    forget(p.id); if (p.voice) keepVoice(p.id, null); showLogin(msg, typed === p.login ? '' : typed);
  });
  if (login) $('#l-pin').focus();
  const go = async () => {
    try { const r = await api('/login', { method: 'POST', json: { login: $('#l-name').value.trim(), password: $('#l-pin').value } }); localStorage.setItem('mpl_token', r.token); boot(); }
    catch (e) { toast(e.message); }
  };
  $('#l-go').onclick = go; $('#l-pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  $('#l-forgot').onclick = () => showForgot($('#l-name').value.trim()); wireEyes();
}
// V4: Forgot PIN
function showForgot(login = '') {
  loginPage(true);
  $('#view').innerHTML = `<div class="login-logo">${seacoin({ cls: '' })}<b>SaDina</b></div><div class="card"><b style="font-size:calc(20px*var(--fs,1))">Forgot your password?</b>
    <p>Type your email. We'll send a link that lets you set a new password.</p>
    <label>Email</label><input id="f-login" type="email" autocapitalize="off" value="${esc(login)}">
    <button class="btn" id="f-go" style="margin-top:12px;width:100%">Send me a link</button><button class="forgot" id="f-back">Back to log in</button><p class="mute" id="f-out"></p></div>`;
  $('#f-back').onclick = () => showLogin('', $('#f-login').value.trim());
  $('#f-go').onclick = async () => {
    const v = $('#f-login').value.trim(); if (!v) return toast('Type your email first');
    try { const r = await api('/login/forgot', { method: 'POST', json: { login: v } }); $('#f-out').textContent = r.message; $('#f-go').disabled = true; } catch (e) { toast(e.message); }
  };
}
// V0.14: passwords instead of PINs. After a Forgot password link, or the first time someone signs in with an old PIN.
// V0.21.8: FPIC (free, prior and informed consent) for the pilot. It is the first thing a person sees after signing in, on every phone,
// until they say yes: who can see their account, and that they may say no. Voice only: SaDina reads it out and they tap the tick or
// the cross (nothing to read). A no keeps SaDina shut; the admin is told who said no and how to reach them, and will contact them.
const fpicSay = (text) => sayIt(text, { lang: 'en', token: token(), server: !!cfg?.providers?.tts?.configured }).catch(() => {});
function fpicPage(html) { loginPage(true); $('#nav').style.display = 'none'; $('#gear').hidden = true; $('#badge').innerHTML = ''; $('#view').innerHTML = `<div class="login-logo">${seacoin({ cls: '' })}<b>SaDina</b></div><div class="card fpic">${html}</div>`; }
function showFpic(f) {
  const voice = me.profile === 'voice', first = esc(me.name.split(' ')[0]), words = f.text.join(' ');
  fpicPage(`<b style="font-size:calc(20px*var(--fs,1))">Bula ${first}</b>
    ${f.status === 'declined' ? '<div class="warnbox">Last time you said no. You can say yes now, or no again.</div>' : ''}
    ${f.text.map(p => `<p>${esc(p)}</p>`).join('')}
    ${voice ? `<div class="vrow2" style="justify-content:center;gap:24px;margin:12px 0 52px"><button class="vbtn cam" id="fp-no" aria-label="I do not agree">${noCoin()}<span class="vlab">No</span></button><button class="vbtn cam" id="fp-yes" aria-label="I agree">${yesCoin()}<span class="vlab">Yes</span></button></div>`
      : `<button class="btn" id="fp-yes" style="width:100%;margin-top:12px">I agree</button><button class="btn alt" id="fp-no" style="width:100%;margin-top:8px">I don't agree</button>`}
    <div class="row" style="margin-top:12px;justify-content:space-between"><button class="btn alt sm" id="fp-hear">🔊 ${voice ? 'Hear it again' : 'Read it out to me'}</button><button class="linkbtn" id="fp-out">Sign out</button></div>`);
  const read = () => fpicSay(words + (voice ? ' To agree, tap the green tick. To say no, tap the red cross.' : ''));
  if (voice) read();
  $('#fp-hear').onclick = read; $('#fp-out').onclick = signOut;
  $('#fp-yes').onclick = async () => { try { await api('/fpic', { method: 'POST', json: { agree: true } }); if (voice) fpicSay('Thank you. Vinaka.'); toast('Thank you'); boot(); } catch (e) { toast(e.message); } };
  $('#fp-no').onclick = async () => {
    if (!voice && !confirm('Say no? You cannot use SaDina until you agree. The admin will contact you to talk about it.')) return;
    try { await api('/fpic', { method: 'POST', json: { agree: false } }); showFpicNo(f); } catch (e) { toast(e.message); }
  };
}
function showFpicNo(f) {
  const voice = me.profile === 'voice', who = f.admins?.length ? f.admins.join(' and ') : 'The admin';
  const msg = `You said no, so SaDina stays closed for now. ${who} has been told and will contact you to talk about it. If you change your mind, open SaDina again and say yes.`;
  fpicPage(`<b style="font-size:calc(20px*var(--fs,1))">Thank you</b><p>${esc(msg)}</p>
    ${voice ? `<div class="vrow2" style="justify-content:center;margin:12px 0 52px"><button class="vbtn cam" id="fp-again" aria-label="I changed my mind">${yesCoin()}<span class="vlab">Changed my mind</span></button></div>`
      : `<button class="btn" id="fp-again" style="width:100%;margin-top:12px">I've changed my mind</button>`}
    <div class="row" style="margin-top:12px;justify-content:space-between"><button class="btn alt sm" id="fp-hear">🔊 ${voice ? 'Hear it again' : 'Read it out to me'}</button><button class="linkbtn" id="fp-out">Sign out</button></div>`);
  if (voice) fpicSay(msg);
  $('#fp-hear').onclick = () => fpicSay(msg); $('#fp-out').onclick = signOut;
  $('#fp-again').onclick = () => showFpic({ ...f, status: 'declined' });
}
function showSetPin(after, upgrade = false) {
  loginPage(true); $('#nav').style.display = 'none'; $('#gear').hidden = true; $('#badge').innerHTML = '';
  $('#view').innerHTML = `<div class="login-logo">${seacoin({ cls: '' })}<b>SaDina</b></div><div class="card"><b style="font-size:calc(20px*var(--fs,1))">${upgrade ? 'Choose a password' : 'Set a new password'}, ${esc(me.name.split(' ')[0])}</b>
    ${upgrade ? '<p>SaDina now uses passwords instead of PINs, to keep your records safe. Pick one you will remember.</p>' : ''}
    <div class="mute">At least 8 letters, numbers or signs. A few words together is easy to remember and hard to guess, for example "blue boat Savusavu".</div>
    <label>New password</label><div class="pwbox"><input id="p1" type="password" autocomplete="new-password" autocapitalize="off">${PW_EYE}</div>
    <label>Type it again</label><div class="pwbox"><input id="p2" type="password" autocomplete="new-password" autocapitalize="off">${PW_EYE}</div>
    <button class="btn" id="p-go" style="margin-top:12px;width:100%">Save my password</button></div>`;
  wireEyes();
  $('#p-go').onclick = async () => {
    if ($('#p1').value !== $('#p2').value) return toast('The two passwords are different');
    if ($('#p1').value.length < 8) return toast('At least 8 characters, please');
    try { await api('/me/password', { method: 'POST', json: { password: $('#p1').value } }); toast('New password saved'); after(); } catch (e) { toast(e.message); }
  };
}
async function endSession() {
  if (me?.profile === 'voice') keepVoice(me.id, token());   // keep it, so a voice user can be switched back to with one tap
  else { await pushOff(); try { await api('/logout', { method: 'POST', json: {} }); } catch {} }
  localStorage.removeItem('mpl_token'); drafts = []; questions = []; noteText = ''; rcptText = '';
}
async function signOut() { if (me) { keepVoice(me.id, null); if (me.profile === 'voice') forget(me.id); } await pushOff(); try { await api('/logout', { method: 'POST', json: {} }); } catch {} localStorage.removeItem('mpl_token'); location.href = '/'; }
async function switchUser() { await endSession(); closeSheet(); showLogin('Tap your name, or type your email, then your password.'); }
// V0.12: tapping the sand dollar goes back one screen: a chat to the chat list, Rocks to Settings, any page to Home.
// Unsaved receipts and notes are kept (they are still there when you come back).
// V0.13 (review notes 2 and 3): the sand dollar works everywhere. On Voice only it goes back to the voice home screen. On Notes it
// first stops the mic and closes the keyboard (on iPhone the open keyboard could swallow the tap), then goes home.
function goHome() {
  if (!me) return;
  closeSheet();
  if (me.profile === 'voice') return voiceCtl?.home();
  if (nrec) { const r = nrec; nrec = null; clearInterval(r.timer); clearTimeout(r.limit); clearTimeout(r.cut); try { r.piece?.stop(); } catch {} try { r.mr.stop(); } catch {} r.stream.getTracks().forEach(t => t.stop()); micState(false); }
  if (dict) { try { dict.abort(); } catch {} dict = null; micState(false); }
  document.activeElement?.blur?.();
  if (tab === 'chat' && chatThread) { chatThread = null; return renderChat(); }
  if (tab === 'chat' && (groupForm || contactsOpen)) { groupForm = null; contactsOpen = null; return renderChat(); }
  if (tab === 'person') return go(personBack && personBack !== 'person' ? personBack : 'home');
  go(['rocks', 'users'].includes(tab) ? 'more' : 'home');
}
function closeSheet() { document.querySelector('.sheet-bg')?.remove(); }
function openUserSheet() {
  if (!me || !token()) return;
  closeSheet();
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-label="Signed in"><div class="who">${avatar(me)}<div><b style="font-size:calc(20px*var(--fs,1))">${esc(me.name)}</b><div class="mute">${esc(me.email || me.roleLabel || me.role)}</div></div></div>
    ${drafts.length ? `<div class="note">${drafts.length} unsaved item${drafts.length > 1 ? 's' : ''} will be lost.</div>` : ''}
    <button class="btn" id="sh-acc">Account</button><button class="btn alt" id="sh-set">Settings</button><button class="btn alt" id="sh-out">Sign out</button><button class="btn alt" id="sh-close" style="border:0">Cancel</button></div>`;
  document.body.appendChild(bg);
  bg.onclick = (e) => e.target === bg && closeSheet();
  $('#sh-set').onclick = () => { closeSheet(); go('more'); }; $('#sh-acc').onclick = () => { closeSheet(); go('account'); }; $('#sh-out').onclick = signOut; $('#sh-close').onclick = closeSheet;
}
const views = { metrics: renderMetrics, gmonth: renderGeneralMonth, home: renderHome, chat: renderChat, time: renderTime, receipts: renderReceipts, notes: renderNotes, files: renderFiles, rocks: renderRocks, more: renderMore, account: renderAccount, users: renderUsers, vat: renderVatSoFar, daily: renderDaily, person: renderPerson };
function go(t) { if (t !== 'more' && tab !== 'more') lastScreen = tab; document.body.classList.remove('inthread'); clearInterval(teamTimer); clearInterval(chatTimer); if (t !== 'chat') { chatThread = null; groupForm = null; contactsOpen = null; } if (t !== 'daily') dailyDraft = null; tab = t; open = null; approving = null; editing = null; fixing = null; schedFor = null; document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === t || (b.dataset.tab === 'home' && ['notes', 'time', 'receipts'].includes(t))));
  if (t === 'chat') setChatBadge(0); $('#gear')?.classList.toggle('on', ['more', 'rocks', 'users'].includes(t)); window.scrollTo(0, 0); Promise.resolve().then(views[t]).catch(e => toast(e.message)); }
// V0.17 (review: after "Switch to voice and text" there was no way back). One tap goes back to Voice only: from Settings, and from a
// big button on Home for anyone who came from Voice only.
async function toVoiceOnly() {
  if (me.profile === 'voice') return goHome();
  try { await api('/me/prefs', { method: 'POST', json: { profile: 'voice' } }); localStorage.removeItem('sadina_wasvoice_' + me.id); boot(); } catch (e) { toast(e.message); }
}
async function boot() {
  $('#logo').innerHTML = `<button class="home" aria-label="SaDina home">${seacoin({ cls: 'logo' })}</button>`; $('#logo button').onclick = goHome;
  $('#logo button').addEventListener('touchend', (e) => { e.preventDefault(); goHome(); });   // iPhone: answer the first tap, even with the keyboard open
  $('#busy-logo').innerHTML = seacoin({ cls: '', spin: true });   // V0.13.1: this line had slipped into the comment above, so the spinner was blank
  $('#badge').onclick = openUserSheet;
  const qs = new URLSearchParams(location.search), inv = qs.get('invite') || qs.get('reset'), resetting = !!qs.get('reset');
  if (inv) {
    try { const r = await api('/login/invite', { method: 'POST', json: { token: inv } }); localStorage.setItem('mpl_token', r.token); history.replaceState({}, '', '/'); }
    catch (e) { history.replaceState({}, '', '/'); return showLogin(resetting ? 'That link has expired or was already used. Ask for a new one with Forgot PIN.' : e.message); }
  }
  if (!token()) return showLogin();
  loginPage(false);
  try {
    const m = await api('/me'); cfg = m; me = { ...m.user, settings: m.settings, cats: m.settings.expenseCategories, calCats: m.settings.calendarCategories, notes: m.notes, perms: m.perms, dailyType: m.dailyType };
  } catch { return showLogin(); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  remember(me); if (me.profile === 'voice') keepVoice(me.id, token());
  applyTextSize(me.textSize); if (me.voice) setVoiceKey(me.voice);   // V0.21.7: text size and SaDina's voice follow the person to every phone
  if (cfg.fpic) return showFpic(cfg.fpic);   // V0.21.8: the pilot consent comes first, before anything else opens
  if (resetting && me.profile !== 'voice') return showSetPin(boot);
  if (me.needsPassword) return showSetPin(boot, true);   // V0.14: an old PIN signed in; now choose a password
  loginPage(false);
  $('#badge').innerHTML = `${avatar(me)}${esc(me.name.split(' ')[0])} ▾`;
  if (me.profile === 'voice') {   // someone who cannot read: no tabs, no text, just talk and photograph
    // V0.17 (review): the full Settings cog on Voice only too, at the top right next to the name. The sand dollar comes back.
    $('#nav').style.display = 'none'; $('#gear').hidden = false; $('#gear').innerHTML = cogCoin(); $('#gear').onclick = () => { voiceCtl?.stop?.(); go('more'); };
    voiceCtl = startVoiceHome({ root: $('#view'), api, token: token(), me, cfg, toast, signOut: switchUser, shareFile, showMedia, mediaUrl, backToBoth: async () => { await api('/me/prefs', { method: 'POST', json: { profile: 'full' } }); localStorage.setItem('sadina_wasvoice_' + me.id, '1'); boot(); } });
    return;
  }
  voiceCtl = null; $('#nav').style.display = '';
  // V0.14: the bottom bar is Home, Chat, Shares and Account; the main jobs are the big buttons on Home. Settings is the cog at the top right.
  const tabs = [['home', homeCoin(), 'Home'], ['chat', chatCoin(), 'Chat'], ['files', filesCoin(), 'Shares'], ['account', accountCoin(), 'Account']];
  $('#gear').hidden = false; $('#gear').innerHTML = cogCoin(); $('#gear').onclick = () => go('more');
  $('#nav').innerHTML = tabs.map(([k, ic, l]) => `<button data-tab="${k}"><span class="nic">${ic}</span><span class="nl">${l}</span></button>`).join('');
  document.querySelectorAll('#nav button').forEach(b => b.onclick = () => go(b.dataset.tab));
  go('home');
  if (!localStorage.getItem('sadina_welcomed_' + me.id)) showWelcome();
  // V0.21.3: tapping a chat alert opens that chat (SaDina already open: a message from the service worker; closed: ?chat= in the address)
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.type === 'open-chat' && e.data.thread) openChatFrom(e.data.thread); });
  const fromAlert = new URLSearchParams(location.search).get('chat'); if (fromAlert) { history.replaceState({}, '', '/'); openChatFrom(fromAlert); }
  pushRefresh(); afterUpdate(); startPing();
}
boot();
