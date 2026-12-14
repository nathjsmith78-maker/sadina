// Voice-first profile: for someone who cannot read or type. Nothing on screen needs reading:
// big pictures, one thing at a time, everything spoken, and a record is only saved after a clear "yes".
// System phrases are English for now. Add fj / hif entries to PROMPTS (ideally recorded by a native speaker) to localise them.
const PROMPTS = {
  en: {
    ready: 'Tap the microphone to tell me something, or the camera to show me a receipt.',
    listening: 'I am listening.', thinking: 'One moment.', again: 'I did not catch that. Please try again.',
    askReceiptUse: 'Now tell me what the receipt was for, and how you paid.',
    saved: 'Saved.', flagged: 'I have asked the bookkeeper to check this one.', discarded: 'Okay, I have thrown that away. Tell me again.',
    notReceipt: 'That does not look like a receipt. Please try again.', noSignal: 'No signal. Tap the arrows to try again.', yesNo: 'Say yes or no, or tap.',
    news: 'You have news.', nothing: 'Nothing was recognised. Please try again.',
    allSet: 'Thank you. Here is the record.',
    gotItems: 'Thank you. Things to do:', gotOne: 'Thank you. One thing to do.', starIt: 'Put it on the main list? Yes or no.', starred: 'On the main list.', isDone: 'Is it done?', done: 'Done.', ticked: 'ticked off.', noHear: 'Sorry, I could not hear that. Please try again.',
    b1: 'Money and receipts. Show me the receipt, or tell me about the money. Tap the speaker to hear what is saved.',
    b2: 'Time. Tap the clock to clock in or out. Tap the timesheet to hear your hours, or the calendar for your schedule.',
    b3: 'Notes. Tap the microphone and tell me what happened, or say message and a name to send a message. Tap the speaker to hear your list, or a line to tick it off.',
    none1: 'Nothing saved yet.', none2: 'No shifts or hours yet.', none3: 'Your list is empty.',
    shifts: 'Your shifts:', hours: 'Your hours:', total: 'Total', todo: 'Things to do:', money: 'Saved:',
    toBoth: 'Switch to voice and text? You will see words and buttons again.',
    sendIt: 'Send it?', sentTo: 'Sent to', notSent: 'Okay, not sent.', listInstead: 'Put it on your list instead?', addedList: 'Added to your list.',
    who: 'There is more than one person with that name. Please say the full name.', read: 'Read.', delivered: 'Sent, not read yet.', shared: 'Opening the share menu.',
    workAsk: 'Tell me about your shift.', workSaved: 'Saved with your timesheet.', whereWork: 'Where were you working?', placeSaved: 'Thank you. Saved.',
    noMsgs: 'No new messages. Tap the microphone to talk to the whole team.', reply: 'Tap the microphone to reply.', sent: 'Sent.', says: 'says', sentPhoto: 'sent a photo', sentVideo: 'sent a video', youSentPhoto: 'You sent a photo', youSentVideo: 'You sent a video', withWords: 'It says:', newMsg: 'New message.',
    groupName: 'What is the group called? Tap the microphone and say the name.', groupWho: 'Who is in the group? Tap the microphone and say their names.',
    groupNoOne: 'I could not find those names. Please say them again.', groupOk: 'Is that right?', groupMade: 'The group is made.', notMade: 'Okay, no group.',
    with: 'with', and: 'and', notSure: 'I was not sure about', sendIn: 'Send in', or: 'or', inEnglish: 'In English:', sendIt2: 'Send it?', trWait: 'Translating.', trFail: 'I could not translate it. I will send it as you said it.',
    photoAsk: 'Take your photo? It shows in messages instead of your letters.', photoTake: 'Hold the phone up and take your photo.', photoDone: 'Thank you. Your photo is in.',
    saveAll: 'Save all of them?', savedAll: 'All saved on your schedule.', today: 'Today', tomorrow: 'Tomorrow',
    // V0.17
    isCorrect: 'Is this correct', thanks: 'Thank you.', thanksSaved: 'Thank you. Saved.', retake: 'Do you want to retake the photo? Say yes or no, or tap the tick or the cross.', tapCam: 'Tap the camera to take the photo again.',
    waiting: 'waiting to be accepted', accepted: 'accepted', paidBack: 'paid back', sentBack: 'sent back to you, please look at it',
    delAsk: 'Delete', deleted: 'Deleted.', cantDelete: 'This one is accepted. It cannot be deleted.', removeAsk: 'Take this off your list? Say yes or no, or tap the tick or the cross.', removed: 'Taken off your list.',
    isDoneAlready: 'done.', tsHead: 'Timesheet.', tsWeek: 'This week you worked', tsNone: 'No hours yet this week.',
    schedHead: 'Schedule. Tap the microphone and tell me when you work, for example: Monday to Friday, 8 to 4.', schedWeek: 'This week:', schedNone: 'No shifts this week.',
    heard: 'I heard:', schedHelp: 'I could not find the days and times. Say it like this: Monday to Friday, 8 to 4.', schedSaved: 'Thank you. Your schedule is saved.', schedOff: 'Off',
    groupIs: 'The group is called', groupAgain: 'Okay. Tap the microphone and say the name again.',
    // V0.17.2
    your: 'Your', howAnswer: 'Say yes or no, or tap the tick or the cross.', added: 'Added:', addedN: 'Added', things: 'things', firstOne: 'First,', nextOne: 'Next,', mainList: 'Main list? Yes or no.',
    nowApproved: 'was approved.', nowPaid: 'was paid back.', nowBack: 'was sent back to you. Tap the arrow on it to answer.',
    tapToAnswer: 'Tap the microphone to answer.', tapToRetake: 'Or tap the camera to take the photo again.', youSaid: 'You said:', answerSent: 'Thank you. Your answer is sent.', photoSent: 'Thank you. The new photo is sent.',
    // V0.17.3
    morePhotos: 'Is there more of this receipt? Say yes or no, or tap the tick or the cross.', nextPart: 'Take a photo of the next part of the receipt.', tapCamNext: 'Tap the camera and take a photo of the next part of the receipt.',
    noTotal: 'I could not find the total. Take a photo of the bottom of the receipt, with the total on it? Say yes or no, or tap the tick or the cross.', bottomPart: 'Take a photo of the bottom of the receipt, with the total.', tapCamBottom: 'Tap the camera and take a photo of the bottom of the receipt, with the total.',
    whichCur: 'Is this in Fiji dollars or New Zealand dollars? Tap one, or say it.', curAgain: 'Say Fiji dollars or New Zealand dollars, or tap one.',
    asksAbout: 'asks about your', receiptWord: 'receipt', answerHow: 'Tap the tick if that is correct, the cross if it is not, or the microphone to say your answer.', answerHowCur: 'Tap the right money, or the microphone to say your answer.',
    yesAnswer: 'Yes, that is correct.', noAnswer: 'No, that is not correct.', sayWhatRight: 'Okay. Tap the microphone and say what is right.', curAnswer: 'It is in',
    swipeHelp: 'Tap the pencil to change it, or the bin to take it off.', changeReceipt: 'Tell me what to change. For example: the amount is 47 dollars 18 cents, or it is New Zealand dollars.',
    noChange: 'I could not find what to change. Please try again.', changed: 'Thank you. Changed.', sayNoteAgain: 'Say the note again, the way it should be.', cantChange: 'This one is accepted. It cannot be changed.',
    dayTimes: 'Say the times for', dayEg: 'For example: 8 to 4, with a break at 12. Or say day off.', clearDay: 'Take this day off your schedule? Say yes or no, or tap the tick or the cross.', dayCleared: 'Taken off your schedule.',
    confirmedBy: 'confirmed', waitingConfirm: 'waiting for your manager to confirm', nextWeek: 'Next week.', lastWeek: 'Last week.', thisWeek: 'This week.', weekOf: 'The week of', noShiftsWk: 'No shifts that week.',
    breakAt: 'break at', replacesDay: 'It replaces the shift already on that day.',
  },
};
import { sayIt, stopVoice } from '/voices.js';
import { shrinkPhoto, shrinkAll } from '/photo.js';
import { receiptCoin, seacoin, micCoin, cameraCoin, clockCoin, noteCoin, chatCoin, homeCoin, yesCoin, noCoin, speakerCoin, skipCoin, retryCoin, langCoin, powerCoin, shareCoin, bothCoin, groupCoin, accountCoin, calendarCoin, moneyCoin, pencilCoin } from '/logo.js';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const initials = (n) => String(n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const pad = (n) => String(n).padStart(2, '0');
const RCPT = receiptCoin(), MIC = micCoin(), CAM = cameraCoin(), CLK = clockCoin(), NOTE = noteCoin(), CHAT = chatCoin(), HOME = homeCoin(), YES = yesCoin(), NO = noCoin(), HEAR = speakerCoin(), SKIP = skipCoin(), RETRY = retryCoin();   // V8: the same cartoon coins as the full profile
const P = (lang, k) => (PROMPTS[lang] && PROMPTS[lang][k]) || PROMPTS.en[k];
const SPEECH_LANG = { en: 'en-GB', fj: 'en-GB', hif: 'hi-IN', rtm: 'en-GB', all: 'en-GB' };   // no on-device Fijian voice exists; use a server TTS model for Vakaviti

export function startVoiceHome({ root, api, token, me, cfg, toast, signOut, shareFile, backToBoth, showMedia, mediaUrl }) {
  // V3: any of the three languages. The big language button switches and says the new language out loud.
  const LKEY = 'sadina_lang_' + me.id, LCODE = { en: 'EN', fj: 'FJ', hif: 'HI', rtm: 'RT', all: 'ALL' }, LSAY = { en: 'English', fj: 'Vosa Vakaviti', hif: 'Hindi', rtm: 'Fäeag Rotuạm', all: 'All four languages' };   // V1.1: four languages and All
  let lastSaved = null;
  let lang = LCODE[localStorage.getItem(LKEY)] ? localStorage.getItem(LKEY) : LCODE[me.lang] ? me.lang : 'en'; let busy = false, queue = [], current = null, pendingReceipt = null, audioEl = null, sessionId = null, bucket = null;
  const agentOn = (me.autonomy || 0) >= 1;   // the assistant is off unless an administrator turns it on for this person
  const q = (s) => root.querySelector(s);
  const mockT = () => (cfg.providers.stt.provider === 'mock' ? window.__mockTranscript : undefined);

  // V0.14: photos instead of initials, when the person has added one
  const photo = (id, v) => `/api/users/${encodeURIComponent(id)}/photo?k=${encodeURIComponent(cfg.fileKey || '')}&v=${encodeURIComponent(v)}`;   // V0.18: a file key, not the sign-in key
  const first = () => String(me.firstName || me.first_name || me.name || '').split(' ')[0];
  const isCorrect = () => `${P(lang, 'isCorrect')}, ${first()}?`;
  // V0.17.2: "Create a note to feed the chickens" is saved as "Feed the chickens" (V0.17.3: also when a note is said again with the pencil)
  const NOTE_LEAD = /^(?:please\s+)?(?:(?:can you|could you)\s+)?(?:(?:create|make|add|write|put|take|set)\s+(?:a\s+|an\s+)?(?:new\s+)?(?:note|reminder|to-?do|task)(?:\s+(?:to|that|for|saying|about))?|note(?:\s+(?:to|that))?|remind me(?:\s+(?:to|that))?)[\s:,-]+/i;
  const noRight = (t) => String(t || '').replace(/\s*Is that right\?\s*$/i, '').replace(/[.\s]+$/, '').trim();
  const face = (x) => x.id === 'team' ? '👥' : x.group ? `<span class="vgrp">${esc(initials(x.name))}</span>` : x.photoV ? `<img src="${photo(x.id, x.photoV)}" alt="">` : esc(initials(x.name));
  // ---- speaking
  // V0.13.2: the voice chosen in Settings: Kokoro on the Mac when it is running, otherwise the phone's own voice for that accent
  // V0.17.2: a date written as 2026-09-23 is said as "Wednesday 23 September" (it was read as "2026 to 9 to 23")
  const wordDates = (t) => String(t || '').replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m, y, mo, d) => { const x = new Date(`${y}-${mo}-${d}T12:00:00`); if (isNaN(x)) return m;
    return x.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(y !== String(new Date().getFullYear()) ? { year: 'numeric' } : {}) }); });
  async function say(text, l = lang) { await sayIt(wordDates(text), { lang: l, token, server: true, rate: 0.9 }); }
  function stopAudio() { try { audioEl?.pause(); } catch {} stopVoice(); }
  let readGen = 0;   // V0.13: a tap stops a list being read out, not just the line being spoken
  function stopSpeaking() { readGen++; stopAudio(); }

  // ---- recording
  let rec = null;
  async function startRec() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    // V0.12.1: iPhone records reliably as audio/mp4; collect the audio every second so it is never empty.
    const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t)) || '';
    const chunks = [], r = new MediaRecorder(stream, mime ? { mimeType: mime } : {});
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data); r.start(1000);
    const timer = setTimeout(() => r.state === 'recording' && r.stop(), 40000);
    rec = { stop: () => new Promise(res => { clearTimeout(timer); r.onstop = () => { stream.getTracks().forEach(t => t.stop()); res(new Blob(chunks, { type: r.mimeType || 'audio/mp4' })); }; if (r.state === 'recording') r.stop(); }) };
  }
  async function stopRec() { const r = rec; rec = null; return r ? r.stop() : null; }

  // ---- screens (only big pictures)
  const screen = (html) => { root.innerHTML = `<div class="vp">${html}</div>`; };
  // change 3: the spinning seacoin instead of an hourglass
  const thinking = () => screen(`<div class="spin" role="status" aria-label="Working">${seacoin({ cls: '', spin: true })}</div>`);
  // V1.1: three buckets, the same pictures as the home page. 1 money and receipts, 2 schedule and time, 3 notes.
  // Each bucket opens one screen with its own buttons; the mic in a bucket tells SaDina what kind of thing to expect.
  const BUCKET_CTX = { 1: 'The person tapped the Money and receipts button: expect petty cash or a reimbursement.', 2: 'The person tapped the Schedule and time button: expect a shift or calendar event.', 3: 'The person tapped the Notes button.' };
  function home() {
    clearInterval(chatTimer); stopSpeaking();
    current = null; pendingReceipt = null; busy = false; sessionId = null; bucket = null;
    screen(`<div class="vbuckets">
        <button class="vbtn bucket" id="v-b1" aria-label="Money and receipts">${RCPT}<span class="bnum">1</span></button>
        <button class="vbtn bucket" id="v-b2" aria-label="Schedule and time">${CLK}<span class="bnum">2</span></button>
        <button class="vbtn bucket" id="v-b3" aria-label="Notes">${NOTE}<span class="bnum">3</span></button></div>
      <div class="vrow"><button class="vsmall coin big" id="v-chat" aria-label="Messages">${CHAT}<span class="cbadge" hidden></span></button><button class="vsmall coin big" id="v-me" aria-label="My photo">${me.photoV ? `<span class="vface"><img src="${photo(me.id, me.photoV)}" alt=""></span>` : accountCoin()}</button><button class="vsmall coin big" id="v-both" aria-label="Switch to voice and text">${bothCoin()}</button><button class="vsmall coin big" id="v-out" aria-label="Switch user">${powerCoin()}</button></div>
      <input id="v-selfie" type="file" accept="image/*" capture="user" hidden>`);
    [1, 2, 3].forEach(n => q('#v-b' + n).onclick = () => openBucket(n));
    // V0.13 (review note 1): a way back. Tap the mic-and-keyboard coin, hear the question, say or tap yes.
    q('#v-both').onclick = () => { stopSpeaking(); confirmScreen(P(lang, 'toBoth'), (yes) => yes ? backToBoth() : home()); };
    q('#v-out').onclick = signOut;
    q('#v-chat').onclick = () => onChat();
    q('#v-me').onclick = () => askPhoto();
    // V0.13.1: no language button here. The language is the person's usual one (set by the admin in People, or on Voice and text).
    checkNews();
  }
  function openBucket(n, readOut = false, quiet = false, hi = null) {
    bucket = n; pendingReceipt = null; sessionId = null;
    if (n === 2) return timeScreen(quiet);   // V0.17: Clock, Timesheet and Schedule
    const top = n === 1 ? `<div class="vrow2"><button class="vbtn cam" id="v-cam" aria-label="Photo of a receipt">${CAM}</button><button class="vbtn cam" id="v-mic" aria-label="Talk">${MIC}</button></div><input id="v-file" type="file" accept="image/*" capture="environment" hidden>`
      : `<button class="vbtn mic" id="v-mic" aria-label="Talk">${MIC}</button>`;
    screen(`<div class="vtitle"><span class="bnum">${n}</span></div>${top}
      <div class="vrow"><button class="vsmall coin big" id="v-hear" aria-label="Hear what is saved">${HEAR}</button><button class="vsmall coin big" id="v-share" aria-label="Share">${shareCoin()}</button><button class="vsmall coin big" id="v-home" aria-label="Back">${HOME}</button></div>
      <div class="vlist" id="v-list"></div>`);
    q('#v-mic').onclick = onMic; q('#v-home').onclick = () => { stopSpeaking(); if (rec) stopRec(); home(); };
    q('#v-hear').onclick = () => readSaved(n);
    q('#v-share').onclick = () => { stopSpeaking(); say(P(lang, 'shared')); shareFile(SHARE_PATH[n], 'Getting the file ready'); };
    if (n === 1) { q('#v-cam').onclick = () => q('#v-file').click(); q('#v-file').onchange = (e) => e.target.files[0] && onPhoto(e.target.files[0]); }
    showSaved(n, readOut, hi);
    if (!readOut && !quiet) say(P(lang, 'b' + n));
  }
  // V0.17 (review: shifts and timesheets split in two). Time has three big buttons: the clock (clock in and out, nothing else),
  // the Timesheet (your hours, the clock coin as on the manager's pages) and the Schedule (the calendar coin). No microphone here,
  // so talking can never clock you in or out; the Schedule screen has its own microphone, for the schedule only.
  async function timeScreen(quiet) {
    let c = null; try { c = await api('/clock'); } catch {}
    if (bucket !== 2) return;
    const st = c?.state || 'out', ring = st === 'in' ? 'in' : st === 'break' ? 'brk' : '';
    screen(`<div class="vtitle"><span class="bnum">2</span></div>
      <button class="vbtn cam vclock ${ring}" id="v-clock" aria-label="Clock in or out${ring ? ', ' + (ring === 'in' ? 'working' : 'on break') : ''}">${CLK}${ring ? '<span class="vdot"></span>' : ''}</button>
      ${ring ? `<div class="vstate ${ring}">${ring === 'in' ? 'Working' : 'On break'}</div>` : ''}
      <div class="vrow2 vlabs"><button class="vbtn cam vmid" id="v-ts" aria-label="Timesheet">${clockCoin()}<span class="vlab">Timesheet</span></button><button class="vbtn cam vmid" id="v-sched" aria-label="Schedule">${calendarCoin()}<span class="vlab">Schedule</span></button></div>
      <div class="vrow"><button class="vsmall coin big" id="v-share" aria-label="Share">${shareCoin()}</button><button class="vsmall coin big" id="v-home" aria-label="Back">${HOME}</button></div>`);
    q('#v-clock').onclick = onClock; q('#v-ts').onclick = () => timesheetScreen(); q('#v-sched').onclick = () => scheduleScreen();
    q('#v-home').onclick = () => { stopSpeaking(); home(); };
    q('#v-share').onclick = () => { stopSpeaking(); say(P(lang, 'shared')); shareFile(SHARE_PATH[2], 'Getting the file ready'); };
    if (!quiet) say(P(lang, 'b2'));
    return st;
  }
  const mondayOf = (d) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const isoD = (x) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  // V0.17.2: screens inside a bucket go back with an arrow (Home is for the start screen)
  const BACK = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#FF6A1A" stroke="#7E392F" stroke-width="4"/><path d="M36 18 L22 32 L36 46" fill="none" stroke="#FFE21A" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M23 32 H44" stroke="#FFE21A" stroke-width="7" stroke-linecap="round"/></svg>';
  const subScreen = (icon, body, extra = '') => screen(`<div class="vtitle">${icon}</div>${extra}<div class="vrow"><button class="vsmall coin big" id="v-hear" aria-label="Hear it">${HEAR}</button><button class="vsmall coin big" id="v-back" aria-label="Back">${BACK}</button></div><div class="vlist" id="v-list">${body}</div>`);
  // V0.19 (review 19): the timesheet goes week by week, with the same round arrows under the days as the Schedule
  let tsWk = 0;
  async function timesheetScreen(nav = false) {
    stopSpeaking();
    const mon = addDays(isoD(mondayOf(cfg.today)), 7 * tsWk), sun = addDays(mon, 6);
    let m; try { m = await api(`/clock/mine?from=${mon}&to=${sun < cfg.today ? sun : cfg.today}`); } catch (e) { return toast(e.message); }
    const wk = (m.past || []).filter(d => d.day >= mon && d.day <= sun), mins = wk.reduce((n, d) => n + (d.minutes || 0), 0);
    const hrs = `${Math.floor(mins / 60)}h ${pad(mins % 60)}m`;
    // V0.18 (review 15): tapping a day says it whole: when you started, each break, when you finished, then the hours worked
    const breaksOf = (ev) => { const out = []; let o = null; for (const e of [...(ev || [])].sort((a, b) => a.local.localeCompare(b.local))) { if (e.kind === 'break_start') o = e.local; else if (e.kind === 'break_end' && o) { out.push([o, e.local]); o = null; } } if (o) out.push([o, '']); return out; };
    const items = wk.map(d => d.firstIn ? { show: `${dayShort(d.day)} · ${d.firstIn}–${d.lastOut || '…'}${breaksOf(d.events).map(([a, b]) => ` · ☕ ${a}${b ? '–' + b : ''}`).join('')} · ${d.worked}`,
        say: `${dayWord(d.day)}: started ${spokenTime(d.firstIn)}${breaksOf(d.events).map(([a, b]) => `, break ${spokenTime(a)}${b ? ` to ${spokenTime(b)}` : ''}`).join('')}${d.lastOut ? `, finished ${spokenTime(d.lastOut)}` : ', still working'}. ${spokenHours(d.worked)}.` }
      : { show: `${dayShort(d.day)} · not clocked in`, say: `${dayWord(d.day)}, not clocked in.` });
    const wkName = tsWk === 0 ? P(lang, 'thisWeek') : `${P(lang, 'weekOf')} ${dayWord(mon)}.`;
    const intro = wk.length ? (tsWk === 0 ? `${P(lang, 'tsHead')} ${P(lang, 'tsWeek')} ${spokenHours(hrs)}.` : `${wkName} ${spokenHours(hrs)}.`) : tsWk === 0 ? `${P(lang, 'tsHead')} ${P(lang, 'tsNone')}` : `${wkName} ${P(lang, 'tsNone')}`;
    subScreen(clockCoin(), `<div class="vhead">${esc(`${tsWk === 0 ? 'This week' : `${dayShort(mon)} – ${dayShort(sun)}`}: ${hrs}`)}</div>` + items.map((i, k) => `<button class="vitem" data-k="${k}"><span class="vplay">▶</span><span class="vic">${clockCoin()}</span><span>${esc(i.show)}</span></button>`).join('')
      + `<div class="vnav"><button class="vsmall coin big" id="v-prev" aria-label="Last week">${ARROW(-1)}</button><button class="vsmall coin big" id="v-next" aria-label="Next week" ${tsWk >= 0 ? 'disabled style="opacity:.3"' : ''}>${ARROW(1)}</button></div>`);
    q('#v-prev').onclick = () => { tsWk--; timesheetScreen(true); };
    q('#v-next').onclick = () => { if (tsWk < 0) { tsWk++; timesheetScreen(true); } };
    root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { stopSpeaking(); say(items[+b.dataset.k].say); });
    q('#v-back').onclick = () => { stopSpeaking(); tsWk = 0; openBucket(2, false, true); };
    q('#v-hear').onclick = async () => { stopSpeaking(); const g = readGen; await say(intro); for (const i of items.slice(0, 7)) { if (g !== readGen) return; await say(i.say); } };
    say(intro);
  }
  // V0.17: the Schedule screen. Week (Monday to Sunday, every day shown) or Month (a calendar). The microphone takes the whole schedule
  // in your own words; SaDina reads it back, asks "Is this correct?" and saves only after yes.
  // V0.17.3 (review): arrows under the days go to the week (or month) before and after, and saying a schedule while looking at another
  // week fills that week. Each day has ✓ when a manager has confirmed it and ⏳ while it waits. Swipe a day left for the pencil (say the
  // times for that day, or "day off") and the bin (take that day off). The break said with a schedule is kept and read back.
  let schedSpan = 'week', schedWk = 0, schedMo = 0;
  const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return isoD(x); };
  const ARROW = (dir) => `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#FF6A1A" stroke="#7E392F" stroke-width="4"/><path d="${dir < 0 ? 'M37 18 L23 32 L37 46' : 'M27 18 L41 32 L27 46'}" fill="none" stroke="#FFE21A" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const sayBrk = (e) => e.break_start ? `, ${P(lang, 'breakAt')} ${spokenTime(e.break_start)}` : '';
  const dayState = (list) => !list?.length ? null : list.every(e => e.confirmed) ? { ic: '✓', cls: 'ok', say: P(lang, 'confirmedBy') } : { ic: '⏳', cls: 'wait', say: P(lang, 'waitingConfirm') };
  async function scheduleScreen(quiet = false, said = '') {
    stopSpeaking(); bucket = 2;
    let all = []; try { all = (await api('/entries?kind=event')).filter(e => e.ownerId === me.id && e.category === 'Shift'); } catch (e) { return toast(e.message); }
    const by = {}; for (const e of all) (by[e.date] ||= []).push(e);
    for (const k in by) by[k].sort((a, b) => (a.start || '').localeCompare(b.start || ''));
    const mon = addDays(isoD(mondayOf(cfg.today)), 7 * schedWk), week = [...Array(7)].map((_, i) => addDays(mon, i));
    const line = (d) => (by[d] || []).map(e => `${e.start}–${e.end}${e.break_start ? ` (☕ ${e.break_start})` : ''}`).join(', ');
    let body, head;
    if (schedSpan === 'week') {
      head = `${dayShort(week[0])} – ${dayShort(week[6])}`;
      body = `<div class="vhead">${esc(head)}</div>` + week.map(d => { const st = dayState(by[d]); return `<div class="vswipe">${ACTS}<button class="vitem ${d === cfg.today ? 'today' : ''}" data-d="${d}"><span class="vplay">▶</span><span class="vic">${calendarCoin()}</span><span class="vtxt">${esc(dayShort(d))} · ${esc(line(d) || '–')}</span>${st ? `<span class="vst ${st.cls}">${st.ic}</span>` : ''}</button></div>`; }).join('');
    } else {
      const t = new Date(cfg.today + 'T12:00:00'), f = new Date(t.getFullYear(), t.getMonth() + schedMo, 1, 12), n = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate(), lead = (f.getDay() + 6) % 7;
      head = f.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
      const cells = [...Array(lead)].map(() => '<span></span>').concat([...Array(n)].map((_, i) => { const d = isoD(new Date(f.getFullYear(), f.getMonth(), i + 1, 12)), st = dayState(by[d]); return `<button class="vcal ${by[d] ? 'on' : ''} ${d === cfg.today ? 'today' : ''}" data-d="${d}"><b>${i + 1}</b>${by[d] ? `<i>${esc(by[d][0].start)}</i><em class="${st.cls}">${st.ic}</em>` : ''}</button>`; }));
      body = `<div class="vhead">${esc(head)}</div><div class="vcalgrid">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span class="vcalh">${x}</span>`).join('')}${cells.join('')}</div>`;
    }
    body += `<div class="vnav"><button class="vsmall coin big" id="v-prev" aria-label="${schedSpan === 'week' ? 'Last week' : 'Last month'}">${ARROW(-1)}</button><button class="vsmall coin big" id="v-next" aria-label="${schedSpan === 'week' ? 'Next week' : 'Next month'}">${ARROW(1)}</button></div>`;
    subScreen(calendarCoin(), body, `<button class="vbtn mic" id="v-smic" aria-label="Say your schedule">${MIC}</button>
      <div class="vseg"><button id="v-wk" class="${schedSpan === 'week' ? 'on' : ''}">Week</button><button id="v-mo" class="${schedSpan === 'month' ? 'on' : ''}">Month</button></div>`);
    const sayDay = (d) => { const st = dayState(by[d]); return say(`${dayWord(d)}, ${(by[d] || []).map(e => `${spokenTime(e.start)} to ${spokenTime(e.end)}${sayBrk(e)}`).join(', ') || P(lang, 'schedOff')}${st ? `, ${st.say}` : ''}.`); };
    root.querySelectorAll('[data-d]').forEach(b => {
      const d = b.dataset.d;
      b.onclick = () => { closeActs(); stopSpeaking(); sayDay(d); };
      if (b.classList.contains('vitem')) swipeable(b, { edit: () => editDay(d, by[d] || []), del: () => clearDay(d, by[d] || []) });
    });
    q('#v-wk').onclick = () => { schedSpan = 'week'; scheduleScreen(true); }; q('#v-mo').onclick = () => { schedSpan = 'month'; scheduleScreen(true); };
    const move = (n) => { if (schedSpan === 'week') schedWk += n; else schedMo += n; scheduleScreen(true, 'nav'); };
    q('#v-prev').onclick = () => move(-1); q('#v-next').onclick = () => move(1);
    q('#v-back').onclick = () => { stopSpeaking(); if (rec) stopRec(); schedWk = 0; schedMo = 0; openBucket(2, false, true); };
    const readWeek = async () => { stopSpeaking(); const g = readGen; const on = week.filter(d => by[d]); if (!on.length) return say(schedWk ? P(lang, 'noShiftsWk') : P(lang, 'schedNone')); await say(schedWk ? `${P(lang, 'weekOf')} ${dayWord(week[0])}.` : P(lang, 'schedWeek')); for (const d of on) { if (g !== readGen) return; await sayDay(d); } };
    q('#v-hear').onclick = readWeek;
    const b = q('#v-smic');
    b.onclick = async () => {
      if (!rec) { stopSpeaking(); try { await startRec(); } catch { return toast('Allow the microphone'); } b.classList.add('rec'); return; }
      b.classList.remove('rec'); const blob = await stopRec(); thinking();
      let r; try { const fd = new FormData(); fd.append('audio', blob, 'sched.webm'); fd.append('lang', lang); if (schedWk > 0) fd.append('weekOf', mon); else fd.append('fillWeek', '1'); if (mockT()) fd.append('mockTranscript', mockT()); r = await api('/schedule/say', { method: 'POST', body: fd }); }
      catch (e) { toast(e.message); await say(P(lang, 'noSignal')); return scheduleScreen(true); }
      if (!r.transcript) { await say(P(lang, 'noHear')); return scheduleScreen(true); }
      if (!r.found) { await say(`${P(lang, 'heard')} ${r.transcript}. ${P(lang, 'schedHelp')}`); return scheduleScreen(true); }
      // V0.19: the days already gone this week are filled in by the server now, so the read-back says every one of them
      confirmScreen(`${r.readback} ${isCorrect()}`, async (yes) => {
        if (!yes) { await say(P(lang, 'discarded')); return scheduleScreen(true); }
        thinking();
        try { await api('/schedule/save', { method: 'POST', json: { groups: r.groups.map(g => ({ days: g.days, start: g.start, end: g.end, breakStart: g.breakStart, breakMin: g.breakMin })), voiceId: r.voiceId } }); screen(`<div class="vbig ok">${YES}</div>`); await say(P(lang, 'schedSaved')); }
        catch (e) { toast(e.message); await say(P(lang, 'noSignal')); }
        scheduleScreen(true);
      });
    };
    if (said === 'nav') say(schedSpan === 'week' ? `${schedWk === 0 ? P(lang, 'thisWeek') : `${P(lang, 'weekOf')} ${dayWord(week[0])}.`}` : head);
    else if (!quiet) say(P(lang, 'schedHead'));
  }
  // V0.17.3: the pencil on a day. "Say the times for Wednesday 25 November. For example: 8 to 4, with a break at 12. Or say day off."
  async function editDay(d, list) {
    const blob = await speakScreen(calendarCoin(), `${P(lang, 'dayTimes')} ${dayWord(d)}. ${P(lang, 'dayEg')}`); if (!blob) return scheduleScreen(true);
    let r; try { const fd = new FormData(); fd.append('audio', blob, 'day.webm'); fd.append('lang', lang); fd.append('day', d); if (mockT()) fd.append('mockTranscript', mockT()); r = await api('/schedule/say', { method: 'POST', body: fd }); }
    catch (e) { toast(e.message); await say(P(lang, 'noSignal')); return scheduleScreen(true); }
    if (!r.transcript) { await say(P(lang, 'noHear')); return editDay(d, list); }
    if (!r.found) { await say(`${P(lang, 'heard')} ${r.transcript}. ${P(lang, 'dayEg')}`); return editDay(d, list); }
    if (r.clear) return list.length ? clearDay(d, list) : (await say(`${dayWord(d)}. ${P(lang, 'schedOff')}.`), scheduleScreen(true));
    confirmScreen(`${r.readback}${list.length ? ' ' + P(lang, 'replacesDay') : ''} ${isCorrect()}`, async (yes) => {
      if (!yes) { await say(P(lang, 'discarded')); return scheduleScreen(true); }
      thinking();
      try { await api('/schedule/save', { method: 'POST', json: { day: d, groups: r.groups.map(g => ({ days: g.days, start: g.start, end: g.end, breakStart: g.breakStart, breakMin: g.breakMin })), voiceId: r.voiceId } }); screen(`<div class="vbig ok">${YES}</div>`); await say(P(lang, 'changed')); }
      catch (e) { toast(e.message); await say(P(lang, 'noSignal')); }
      scheduleScreen(true);
    });
  }
  // V0.17.3: the bin on a day, like taking a note off the list: "Wednesday 25 November, 8 am to 4 pm. Take this day off your schedule?"
  function clearDay(d, list) {
    if (!list.length) return say(`${dayWord(d)}. ${P(lang, 'schedOff')}.`);
    confirmScreen(`${dayWord(d)}, ${list.map(e => `${spokenTime(e.start)} to ${spokenTime(e.end)}`).join(', ')}. ${P(lang, 'clearDay')}`, async (yes) => {
      if (yes) { try { for (const e of list) await api('/shifts/' + e.id, { method: 'DELETE' }); await say(P(lang, 'dayCleared')); } catch (e) { toast(e.message); await say(P(lang, 'noSignal')); } }
      scheduleScreen(true);
    });
  }
  // V0.13 (review note 19): each bucket shows what has been saved, as a short list. Tap a line to hear it, the speaker to hear them all,
  // the share coin to send the Excel file (WhatsApp, email, Files). Saying "read my notes" or "what are my shifts" does the same.
  const SHARE_PATH = { 1: '/export/receipts', 2: '/export/time', 3: '/export/todos' };
  const dayWord = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const dayShort = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const dollars = (n) => { const v = Math.round(Math.abs(Number(n) || 0) * 100), d = Math.floor(v / 100), c = v % 100; return `${d} dollar${d === 1 ? '' : 's'}${c ? ` ${c} cent${c === 1 ? '' : 's'}` : ''}`; };
  const spokenTime = (t) => { if (!t) return ''; let [h, m] = t.split(':').map(Number); const pm = h >= 12; h = h % 12 || 12; return `${h}${m ? ' ' + pad(m) : ''} ${pm ? 'p m' : 'a m'}`; };
  const spokenHours = (s) => { const m = /(\d+)h (\d+)m/.exec(s || ''); if (!m) return s || ''; const h = +m[1], mm = +m[2]; return `${h} hour${h === 1 ? '' : 's'}${mm ? ` ${mm} minutes` : ''}`; };
  function tickOff(it) {
    stopSpeaking(); const words = it.text.replace(/[\s,.;:]+$/, '');
    confirmScreen(`${words}. ${P(lang, 'isDone')}`, async (yes) => {
      if (!yes) return openBucket(3, false, true);
      try { await api('/todos/' + it.id, { method: 'PATCH', json: { status: 'done' } }); } catch (e) { toast(e.message); await say(P(lang, 'noSignal')); return openBucket(3, false, true); }
      openBucket(3, false, true, it.id);   // V0.17: the list shows it ticked straight away, then SaDina says so
      await say(`${P(lang, 'done')} ${words}, ${P(lang, 'ticked')}`);
    });
  }
  // V0.17: receipts listed like notes, each with its status (⏳ waiting, ✓ accepted, ✓✓ paid back, ↩ sent back), an arrow for the
  // details, and swipe left to delete while it is still waiting. Notes that are done stay on the list with a tick; swipe left takes one off.
  const STATUS = (e) => e.query?.open ? { ic: '↩', cls: 'back', say: P(lang, 'sentBack') } : e.state === 'paid' ? { ic: '✓✓', cls: 'ok', say: P(lang, 'paidBack') }
    : e.state === 'approved' ? { ic: '✓', cls: 'ok', say: P(lang, 'accepted') } : { ic: '⏳', cls: 'wait', say: P(lang, 'waiting') };
  // V0.17.3: a receipt in another currency shows NZ$ and says "New Zealand dollars"
  const curOf = (e) => e.currency || 'FJD';
  const amountShow = (e) => `${CUR_SHORT[curOf(e)] || '$'}${Number(e.amount || 0).toFixed(2)}`;
  const amountSay = (e) => `${dollars(e.amount)}${curOf(e) !== 'FJD' ? `, ${CUR_NAME[curOf(e)]}` : ''}`;
  async function savedItems(n) {
    if (n === 1) {
      const all = await api('/entries'); const mine = all.filter(e => e.ownerId === me.id && ['reimbursement', 'petty_cash_out', 'petty_cash_in'].includes(e.kind)).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 15);
      return { head: P(lang, 'money'), items: mine.map(e => { const st = STATUS(e); return { id: e.id, entry: e, ic: 'r', status: st, canDelete: e.state === 'submitted' && e.canDelete !== false,
        show: `${dayShort(e.date)} · ${e.party || e.description || 'Receipt'} · ${amountShow(e)}`,
        say: `${e.party || e.description || 'Receipt'}, ${amountSay(e)}, ${dayWord(e.date)}, ${st.say}.` }; }), none: P(lang, 'none1') };
    }
    const t = await api('/todos'); const open = t.items.filter(i => i.status === 'open'), done = t.items.filter(i => i.status === 'done');
    return { head: P(lang, 'todo'), items: [...open.slice(0, 15).map((i, k) => ({ id: i.id, text: i.text, show: `${i.starred ? '★ ' : ''}${k + 1}. ${i.text}`, say: `${k + 1}. ${i.text}.` })),
      ...done.slice(-8).reverse().map(i => ({ id: i.id, text: i.text, done: true, show: i.text, say: `${i.text}, ${P(lang, 'isDoneAlready')}` }))], none: P(lang, 'none3') };
  }
  // V0.17.3 (review: "the Notes way of deleting works well, use it everywhere, and add correct"): swipe a line left and it stays open
  // with two buttons behind it, the pencil (correct it) and the bin (take it off). Each asks first, as Notes did, and says what it did.
  // The same on Notes, Receipts and the Schedule. Tapping anywhere else closes it.
  const ACTS = `<span class="vacts"><button class="vact edit" data-act="edit" aria-label="Change it">${pencilCoin()}</button><button class="vact del" data-act="del" aria-label="Take it off">🗑</button></span>`;
  function closeActs(except) { root.querySelectorAll('.vswipe.open').forEach(w => { if (w !== except) { w.classList.remove('open'); const it = w.querySelector('.vitem'); if (it) it.style.transform = ''; } }); }
  function swipeable(el, acts) {
    let x0 = null, y0 = 0, dx = 0, moved = false; const wrap = el.parentElement;
    el.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; dx = 0; moved = false; });
    el.addEventListener('pointermove', (e) => { if (x0 === null) return; if (!moved && Math.abs(e.clientY - y0) > 14) { x0 = null; return; } dx = Math.min(0, e.clientX - x0) + (wrap.classList.contains('open') ? -132 : 0); if (Math.abs(e.clientX - x0) > 8) { moved = true; el.style.transform = `translateX(${Math.max(dx, -150)}px)`; } });
    const settle = () => { if (x0 === null) return; x0 = null; if (!moved) return; const open = dx < -60; wrap.classList.toggle('open', open); el.style.transform = open ? 'translateX(-132px)' : ''; if (open) { closeActs(wrap); stopSpeaking(); say(P(lang, 'swipeHelp')); } };
    el.addEventListener('pointerup', settle); el.addEventListener('pointercancel', () => { x0 = null; if (!wrap.classList.contains('open')) el.style.transform = ''; });
    el.addEventListener('click', (e) => { if (moved || wrap.classList.contains('open')) { e.stopImmediatePropagation(); e.preventDefault(); if (!moved) { wrap.classList.remove('open'); el.style.transform = ''; } moved = false; } }, true);
    wrap.querySelectorAll('[data-act]').forEach(b => b.onclick = (e) => { e.stopPropagation(); stopSpeaking(); wrap.classList.remove('open'); el.style.transform = ''; acts[b.dataset.act]?.(); });
  }
  // V0.17.2: the receipts list refreshes itself every few seconds while it is open, and SaDina says it when a manager
  // approves one, it is paid back, or it is sent back ("Your Timeless Eats receipt was approved.")
  let lastStates = null, watchTimer = null;
  function watchReceipts() {
    clearInterval(watchTimer);
    watchTimer = setInterval(async () => {
      const el = q('#v-list'); if (bucket !== 1 || !el || !q('#v-cam')) { clearInterval(watchTimer); lastStates = null; return; }
      if (rec || busy || document.hidden || el.querySelector('.vswipe.open')) return;
      let r; try { r = await savedItems(1); } catch { return; }
      const news = [];
      for (const i of r.items) { const was = lastStates?.get(i.id), now = i.status?.ic; if (lastStates && was && now && was !== now) news.push(`${P(lang, 'your')} ${i.entry.party || 'receipt'} ${i.status.cls === 'back' ? P(lang, 'nowBack') : i.entry.state === 'paid' ? P(lang, 'nowPaid') : P(lang, 'nowApproved')}`); }
      if (bucket !== 1 || !q('#v-cam')) return;
      if (news.length || r.items.length !== el.querySelectorAll('[data-k]').length) { await showSaved(1, false); for (const t of news) await say(t); }
    }, 8000);
  }
  async function showSaved(n, readAll, hi = null) {
    let r; try { r = await savedItems(n); } catch { return; }
    const el = q('#v-list'); if (!el || bucket !== n) return;
    if (n === 1) { lastStates = new Map(r.items.map(i => [i.id, i.status?.ic])); if (!watchTimer || !lastStates.size) watchReceipts(); }
    const lines = r.items.filter(i => !i.head);
    el.innerHTML = lines.length ? r.items.map((i, k) => i.head ? `<div class="vhead">${esc(i.head)}</div>`
      : `<div class="vswipe">${ACTS}<button class="vitem ${i.done ? 'done' : ''} ${hi && i.id === hi ? 'new' : ''}" data-k="${k}"><span class="vplay">▶</span>${i.ic ? `<span class="vic">${{ r: receiptCoin, c: calendarCoin, t: clockCoin }[i.ic]()}</span>` : ''}${i.done ? '<span class="vtick">✓</span>' : ''}<span class="vtxt">${esc(i.show)}</span>${i.status ? `<span class="vst ${i.status.cls}">${i.status.ic}</span>` : ''}</button>${i.entry ? `<button class="vmore" data-more="${k}" aria-label="Details">›</button>` : ''}</div>`).join('')
      : `<div class="vhead">${esc(r.none)}</div>`;
    // V0.13.1: on the to-do list, tapping a line asks "Is it done?". Yes ticks it off and says so ("Done. Fuel receipt, ticked off.").
    el.querySelectorAll('[data-k]').forEach(b => {
      const it = r.items[+b.dataset.k];
      b.onclick = () => { closeActs(); if (n === 3 && it.id && !it.done) return tickOff(it); stopSpeaking(); say(it.say); };
      swipeable(b, n === 1 ? { edit: () => editReceipt(it), del: () => deleteReceipt(it) } : { edit: () => editNote(it), del: () => removeNote(it) });
    });
    el.querySelectorAll('[data-more]').forEach(b => b.onclick = () => receiptDetail(r.items[+b.dataset.more]));
    el._items = r;
    if (readAll) readSaved(n, r);
  }
  function deleteReceipt(it, back = () => openBucket(1, false, true)) {
    stopSpeaking();
    if (!it.canDelete) return say(P(lang, 'cantDelete'));
    confirmScreen(`${P(lang, 'delAsk')} ${it.entry.party || 'this receipt'}, ${amountSay(it.entry)}? ${P(lang, 'howAnswer')}`, async (yes) => {
      if (yes) { try { await api('/entries/' + it.id, { method: 'DELETE' }); await say(P(lang, 'deleted')); } catch (e) { toast(e.message); await say(e.message); } return openBucket(1, false, true); }
      back();
    });
  }
  function removeNote(it) {
    stopSpeaking();
    confirmScreen(`${it.text}. ${P(lang, 'removeAsk')}`, async (yes) => {
      if (yes) { try { await api('/todos/' + it.id, { method: 'PATCH', json: { status: 'cleared' } }); await say(P(lang, 'removed')); } catch (e) { toast(e.message); } }
      openBucket(3, false, true);
    });
  }
  // Record one spoken answer on a screen with one big mic (replay, back). Resolves the recording, or null for back.
  function speakScreen(icon, prompt) {
    return new Promise((resolve) => {
      screen(`<div class="vtitle">${icon}</div><button class="vbtn mic" id="v-emic" aria-label="Talk">${MIC}</button>
        <div class="vrow"><button class="vsmall coin big" id="v-replay" aria-label="Hear again">${HEAR}</button><button class="vsmall coin big" id="v-back" aria-label="Back">${BACK}</button></div>`);
      const b = q('#v-emic');
      q('#v-replay').onclick = () => { stopSpeaking(); say(prompt); };
      q('#v-back').onclick = () => { stopSpeaking(); if (rec) stopRec(); resolve(null); };
      b.onclick = async () => {
        if (!rec) { stopSpeaking(); try { await startRec(); } catch { return toast('Allow the microphone'); } b.classList.add('rec'); return; }
        b.classList.remove('rec'); const blob = await stopRec(); thinking(); resolve(blob);
      };
      say(prompt);
    });
  }
  // V0.17.3: the pencil on a receipt. "Tell me what to change": SaDina reads the receipt back with the change and saves it after yes.
  async function editReceipt(it, back = () => openBucket(1, false, true)) {
    stopSpeaking(); const e = it.entry;
    if (e.state !== 'submitted') return say(P(lang, 'cantChange'));
    const blob = await speakScreen(pencilCoin(), P(lang, 'changeReceipt')); if (!blob) return back();
    let r; try { const fd = new FormData(); fd.append('audio', blob, 'c.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', mockT()); r = await api(`/entries/${e.id}/correct`, { method: 'POST', body: fd }); }
    catch (err) { toast(err.message); await say(P(lang, 'noSignal')); return back(); }
    if (!r.transcript) { await say(P(lang, 'noHear')); return editReceipt(it, back); }
    if (!Object.keys(r.changes || {}).length) { await say(`${P(lang, 'heard')} ${r.transcript}. ${P(lang, 'noChange')}`); return editReceipt(it, back); }
    confirmScreen(`${noRight(r.readback)}. ${isCorrect()}`, async (yes) => {
      if (!yes) { await say(P(lang, 'discarded')); return editReceipt(it, back); }
      try { await api('/entries/' + e.id, { method: 'PATCH', json: r.changes }); await say(P(lang, 'changed')); } catch (err) { toast(err.message); await say(P(lang, 'noSignal')); }
      openBucket(1, false, true);
    });
  }
  // V0.17.3: the pencil on a note. Say it again; "You said: ... Is this correct?"; yes changes it.
  async function editNote(it) {
    stopSpeaking();
    const blob = await speakScreen(pencilCoin(), `${it.text}. ${P(lang, 'sayNoteAgain')}`); if (!blob) return openBucket(3, false, true);
    let text = '';
    try { const fd = new FormData(); fd.append('audio', blob, 'n.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', mockT()); text = ((await api('/transcribe', { method: 'POST', body: fd })).text || '').trim(); } catch (err) { toast(err.message); }
    text = text.replace(NOTE_LEAD, '').trim(); if (text) text = text.charAt(0).toUpperCase() + text.slice(1);
    if (!text) { await say(P(lang, 'noHear')); return editNote(it); }
    confirmScreen(`${P(lang, 'youSaid')} ${text}. ${isCorrect()}`, async (yes) => {
      if (!yes) return editNote(it);
      try { await api('/todos/' + it.id, { method: 'PATCH', json: { text } }); await say(P(lang, 'changed')); } catch (err) { toast(err.message); }
      openBucket(3, false, true, it.id);
    });
  }
  // the arrow on a receipt: its photo, big, and everything about it read out. V0.17.2: a back arrow, not Home.
  // V0.17.3 (review): a sent-back question names the receipt ("Nathan asks about your New World Newmarket receipt, 47 dollars 18 cents,
  // Wednesday 25 November: is this New Zealand dollars?") and has clear answers: the tick (that is correct), the cross (it is not; then
  // say what is right), the microphone (say your answer), and for a question about the money, the Fiji and New Zealand coins.
  // A receipt still waiting also has the pencil and the bin here.
  function receiptDetail(it) {
    stopSpeaking(); const e = it.entry, asked = e.query?.open ? e.query : null, back = () => receiptDetail(it);
    const img = e.receiptId ? `<img class="vrimg" alt="" src="/api/receipts/${encodeURIComponent(e.receiptId)}/image?k=${encodeURIComponent(cfg.fileKey || '')}">` : `<div class="vbig">${RCPT}</div>`;
    const curQ = asked && /dollar|currency|money|nzd|fjd|nz\$|fj\$|new zealand|fiji/i.test(asked.note || '');
    const what = `${e.party || P(lang, 'receiptWord')} ${P(lang, 'receiptWord')}, ${amountSay(e)}, ${dayWord(e.date)}`.replace(/ receipt receipt/, ' receipt');
    const note = String(asked?.note || '').trim(), q2 = /[.?!]$/.test(note) ? note : note + (/^(is|are|was|were|did|do|does|can|could|why|what|when|where|who|how|which)\b/i.test(note) ? '?' : '.');
    const ask = asked ? `${asked.by || 'Your manager'} ${P(lang, 'asksAbout')} ${what}: ${q2} ${P(lang, curQ ? 'answerHowCur' : 'answerHow')}${asked.why === 'resubmit' ? ' ' + P(lang, 'tapToRetake') : ''}` : '';
    const words = asked ? ask : `${e.kind === 'petty_cash_in' ? `Cash in from ${e.party || 'the company'}` : e.party || 'Receipt'}, ${amountSay(e)}${e.description ? `, for ${e.description}` : ''}, ${dayWord(e.date)}${e.paid_with ? `, ${String(e.paid_with).toLowerCase()}` : ''}. ${it.status.say}.`;
    const answers = asked ? `<div class="vrow2 vans">${curQ ? `<button class="vbtn cam" id="v-afj" aria-label="Fiji dollars">${moneyCoin('FJD')}<span class="vlab">Fiji</span></button><button class="vbtn cam" id="v-anz" aria-label="New Zealand dollars">${moneyCoin('NZD')}<span class="vlab">New Zealand</span></button>`
        : `<button class="vbtn cam" id="v-ano" aria-label="Not correct">${NO}<span class="vlab">No</span></button><button class="vbtn cam" id="v-ayes" aria-label="That is correct">${YES}<span class="vlab">Yes</span></button>`}</div>
      <div class="vrow"><button class="vsmall coin big" id="v-amic" aria-label="Say your answer">${MIC}</button>${asked.why === 'resubmit' ? `<button class="vsmall coin big" id="v-rcam" aria-label="Take the photo again">${CAM}</button><input id="v-rfile" type="file" accept="image/*" capture="environment" hidden>` : ''}</div>` : '';
    const tools = !asked && e.state === 'submitted' ? `<button class="vsmall coin big" id="v-dedit" aria-label="Change it">${pencilCoin()}</button>${it.canDelete ? '<button class="vsmall coin big vbinbtn" id="v-ddel" aria-label="Delete it">🗑</button>' : ''}` : '';
    screen(`<div class="vtitle"><span class="vst big ${it.status.cls}">${it.status.ic}</span></div>${answers}${img}
      <div class="vrow"><button class="vsmall coin big" id="v-hear" aria-label="Hear it">${HEAR}</button>${tools}<button class="vsmall coin big" id="v-back" aria-label="Back">${BACK}</button></div>`);
    q('#v-hear').onclick = () => { stopSpeaking(); say(words); }; q('#v-back').onclick = () => { stopSpeaking(); if (rec) stopRec(); openBucket(1, false, true); };
    if (tools) { q('#v-dedit').onclick = () => editReceipt(it, back); if (q('#v-ddel')) q('#v-ddel').onclick = () => deleteReceipt(it, back); }
    if (asked) {
      const send = async (text, fix) => {
        thinking();
        try { await api(`/entries/${e.id}/answer`, { method: 'POST', json: { text } }); if (fix) await api('/entries/' + e.id, { method: 'PATCH', json: fix }); screen(`<div class="vbig ok">${YES}</div>`); await say(P(lang, 'answerSent')); }
        catch (err) { toast(err.message); await say(P(lang, 'noSignal')); }
        openBucket(1, false, true);
      };
      const spoken = async (blob) => {
        let text = '';
        try { const fd = new FormData(); fd.append('audio', blob, 'a.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', mockT()); text = ((await api('/transcribe', { method: 'POST', body: fd })).text || '').trim(); } catch (err) { toast(err.message); }
        if (!text) { await say(P(lang, 'noHear')); return receiptDetail(it); }
        const c = curQ ? curWords(text) : null;
        confirmScreen(`${P(lang, 'youSaid')} ${text}. ${isCorrect()}`, (yes) => yes ? send(text, c && c !== curOf(e) ? { currency: c } : null) : receiptDetail(it));
      };
      const b = q('#v-amic');
      b.onclick = async () => {
        if (!rec) { stopSpeaking(); try { await startRec(); } catch { return toast('Allow the microphone'); } b.classList.add('rec'); return; }
        b.classList.remove('rec'); const blob = await stopRec(); thinking(); spoken(blob);
      };
      const pickCur = (c) => { stopSpeaking(); confirmScreen(`${P(lang, 'curAnswer')} ${CUR_NAME[c]}. ${isCorrect()}`, (yes) => yes ? send(`${P(lang, 'curAnswer')} ${CUR_NAME[c]}.`, c !== curOf(e) ? { currency: c } : null) : receiptDetail(it)); };
      if (curQ) { q('#v-afj').onclick = () => pickCur('FJD'); q('#v-anz').onclick = () => pickCur('NZD'); }
      else {
        q('#v-ayes').onclick = () => { stopSpeaking(); send(P(lang, 'yesAnswer')); };
        q('#v-ano').onclick = async () => { stopSpeaking(); const blob = await speakScreen(MIC, P(lang, 'sayWhatRight')); if (!blob) return receiptDetail(it); spoken(blob); };
      }
      if (asked.why === 'resubmit') {
        q('#v-rcam').onclick = () => q('#v-rfile').click();
        q('#v-rfile').onchange = async (ev) => {
          const f = ev.target.files[0]; if (!f) return; thinking();
          try {
            const fd = new FormData(); fd.append('image', await shrinkPhoto(f, { maxSide: 4000, quality: 0.9, onlyOver: 8 * 1024 * 1024 })); const r = await api('/receipt', { method: 'POST', body: fd });
            const c = r.currency?.sure ? r.currency.code : curOf(e);
            confirmScreen(`${noRight(withCur(r.readback, c))}. ${isCorrect()}`, async (yes) => {
              if (!yes) return receiptDetail(it);
              const d = r.draft || {}, fix = { receiptId: r.receiptId, currency: c }; for (const k of ['amount', 'date', 'party', 'vat']) if (d[k] != null && d[k] !== '') fix[k] = d[k];
              try { await api('/entries/' + e.id, { method: 'PATCH', json: fix }); await say(P(lang, 'photoSent')); } catch (err) { toast(err.message); await say(P(lang, 'noSignal')); }
              openBucket(1, false, true);
            });
          } catch (err) { toast(err.message); receiptDetail(it); }
        };
      }
    }
    say(words);
  }

  async function readSaved(n, r) {
    stopSpeaking(); const g = readGen;
    if (!r) { try { r = await savedItems(n); } catch (e) { return toast(e.message); } }
    const lines = r.items.filter(i => !i.head);
    if (!lines.length) return say(r.none);
    if (r.head) await say(r.head);
    for (const i of r.items) { if (bucket !== n || g !== readGen) return; await say(i.head || i.say); }
  }
  // V0.13 (review notes 17 and 20): Messages work like WhatsApp. One conversation at a time, every message in order, mine on the right.
  // Tap a message to hear it (the sender's own voice when it was spoken). ✓ sent, ✓✓ read. The faces at the top are the people;
  // tap one to hear their name and open your messages with them. The mic sends a spoken message to whoever is open.
  let chatTimer = null, voiceLive = null;
  async function onChat(threadId) {
    if (busy) return; stopSpeaking();
    let unread = []; try { unread = await api('/chat/unread'); } catch (e) { return toast(e.message); }
    openThread(threadId || (unread.length ? unread[unread.length - 1].thread : 'team'), true);
  }
  async function openThread(id, playNew = false) {
    clearInterval(chatTimer);
    let th, msgs, unread = [];
    try { [th, unread] = await Promise.all([api('/chat/threads'), api('/chat/unread')]); msgs = await api('/chat/' + encodeURIComponent(id)); } catch (e) { toast(e.message); return home(); }
    const t = th.threads.find(x => x.id === id) || th.threads[0], fresh = unread.filter(m => m.thread === t.id);
    // V0.21.7: what SaDina says for one message. Typed words are read in the person's chosen voice; a spoken message plays the sender's
    // own recording; a photo or video is "Jodi sent a photo", then its words, then it opens big on the screen.
    const sayMsg = async (m, g, withName) => {
      if (m.kind === 'system') return say(m.text);
      const md = !m.deleted && m.media && m.media.kind !== 'gone' ? m.media : null, who = m.fromName.split(' ')[0];
      if (md) {
        await say(m.mine ? P(lang, md.kind === 'video' ? 'youSentVideo' : 'youSentPhoto') : `${who} ${P(lang, md.kind === 'video' ? 'sentVideo' : 'sentPhoto')}`);
        if (g !== readGen) return;
        if (m.text) await say(`${P(lang, 'withWords')} ${m.text}`);
        return;
      }
      if (withName) await say(withName === 'says' ? `${who} ${P(lang, 'says')}` : who);
      if (g !== readGen) return;
      if (!(m.voiceId && await playRecording(m.voiceId))) await say(m.text);
    };
    let talking = 0;   // while SaDina is reading out, a new message waits its turn
    const draw = (list) => {
      const box = q('#v-msgs'); if (!box) return;
      let lastDay = '';
      box.innerHTML = list.map(m => { const d = new Date(m.at), day = d.toDateString(), sep = day !== lastDay ? `<div class="vday">${esc(d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }))}</div>` : ''; lastDay = day;
        if (m.kind === 'system') return `${sep}<button class="vday vsys" data-m="${esc(m.id)}">${esc(m.text)}</button>`;
        if (m.deleted) m.text = `Message deleted by ${m.deletedBy}`;   // V0.20: shown and said that way, and never played
        const md = !m.deleted && m.media && m.media.kind !== 'gone' ? m.media : null;   // V0.21.7: photos and videos are shown, and said
        return `${sep}<button class="vmsg ${m.mine ? 'mine' : ''}" data-m="${esc(m.id)}">${!m.mine && (t.id === 'team' || t.group) ? `<span class="vfrom">${esc(m.fromName.split(' ')[0])}</span>` : ''}${md ? (md.kind === 'photo' && mediaUrl ? `<span class="vmimg"><img alt="" loading="lazy" src="${mediaUrl(md.id)}"></span>` : '<span class="vmvid">🎥</span>') : ''}<span class="vmt"><span class="vplay">${m.voiceId ? '🎤' : md ? (md.kind === 'video' ? '🎥' : '📷') : '▶'}</span>${esc(m.text)}</span><span class="vmeta">${pad(d.getHours())}:${pad(d.getMinutes())}${m.mine && t.id !== 'team' ? `<span class="ticks ${m.read ? 'read' : ''}">${m.read ? '✓✓' : '✓'}</span>` : ''}</span></button>`; }).join('')
        || `<div class="vday">${esc(t.name)}</div>`;
      box.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => {
        stopSpeaking(); const g = readGen, m = list.find(x => x.id === b.dataset.m); b.classList.add('playing'); talking++;
        try {
          const md = !m.deleted && m.media && m.media.kind !== 'gone' ? m.media : null;
          if (md && showMedia) showMedia(md.id, md.kind);   // V0.21.7: the photo or video opens big while SaDina says who sent it
          await sayMsg(m, g, !m.mine && (t.id === 'team' || t.group) ? 'name' : false);
          if (g === readGen && m.mine && m.kind !== 'system' && t.id !== 'team' && !t.group) await say(P(lang, m.read ? 'read' : 'delivered'));
        } finally { talking--; b.classList.remove('playing'); }
      });
      box.scrollTop = box.scrollHeight;
    };
    // V0.17: the team along the top, the one you are writing to highlighted there and shown big at the bottom, with their name
    const ppl = [t, ...th.threads.filter(x => x.id !== t.id)].slice(0, 12);
    screen(`<div class="vpeople"><button class="vav add" id="v-newgrp" aria-label="Create group">${groupCoin()}</button>${ppl.map(x => `<span class="vpp ${x.id === t.id ? 'on' : ''}"><button class="vav ${x.id === t.id ? 'on' : ''}" data-th="${esc(x.id)}" aria-label="${esc(x.name)}">${face(x)}${x.unread && x.id !== t.id ? `<span class="cbadge">${x.unread}</span>` : ''}</button><span class="vppn">${esc(x.id === 'team' ? 'Team' : x.name.split(' ')[0])}</span></span>`).join('')}</div>
      <div class="vmsgs" id="v-msgs"></div>
      <div class="vto"><span class="vav vtoface">${face(t)}</span><span class="vtoname">${esc(t.name)}</span></div>
      <div class="vrow"><button class="vsmall coin big" id="v-cmic" aria-label="Talk to ${esc(t.name)}">${MIC}</button><button class="vsmall coin big" id="v-hear" aria-label="Hear new messages">${HEAR}</button><button class="vsmall coin big" id="v-home" aria-label="Back">${HOME}</button></div>`);
    draw(msgs);
    q('#v-home').onclick = () => { clearInterval(chatTimer); stopSpeaking(); if (rec) stopRec(); home(); };
    q('#v-newgrp').onclick = () => { clearInterval(chatTimer); stopSpeaking(); if (rec) stopRec(); createGroup(); };
    root.querySelectorAll('[data-th]').forEach(b => b.onclick = async () => { stopSpeaking(); const x = th.threads.find(y => y.id === b.dataset.th); if (x.id !== t.id) { openThread(x.id, true); } say(x.name); });
    const playAll = async (list) => {
      stopSpeaking(); const g = readGen; talking++;
      try {
        if (!list.length) return await say(P(lang, 'reply'));
        for (const m of list) { if (g !== readGen) return; await sayMsg(m, g, 'says'); }
        if (g === readGen) await say(P(lang, 'reply'));
      } finally { talking--; }
    };
    q('#v-hear').onclick = () => playAll(fresh.length ? fresh : msgs.filter(m => !m.mine).slice(-3));
    const b = q('#v-cmic');
    b.onclick = async () => {
      if (!rec) { stopSpeaking(); try { await startRec(); } catch { return toast('Allow the microphone'); } b.classList.add('rec'); return; }
      b.classList.remove('rec'); const blob = await stopRec(); b.classList.add('wait');
      // V0.14: someone who speaks Vakaviti or Hindi is asked "Send in Vakaviti or English?". English is translated, said back, and sent
      // only after yes; the message keeps what was said, labelled as translated.
      if (lang !== 'en') { clearInterval(chatTimer); return sendInLanguage(t, blob); }
      try {
        const fd = new FormData(); fd.append('audio', blob, 'chat.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', mockT());
        await api('/chat/' + encodeURIComponent(t.id), { method: 'POST', body: fd });
        msgs = await api('/chat/' + encodeURIComponent(t.id)); draw(msgs); await say(P(lang, 'sent'));
      } catch (e) { toast(e.message); }
      b.classList.remove('wait');
    };
    // new messages and read ticks arrive while the conversation is open
    // V0.21.7: a message that comes in while this chat is open is read out by itself ("New message. Jodi says ..."), once SaDina is not
    // already talking or recording. Messages already on the screen are never read twice.
    const heard = new Set(msgs.map(m => m.id)); let waiting = [];
    const readNew = async () => {
      if (!waiting.length || talking || rec || busy || !q('#v-msgs')) return;
      const list = waiting; waiting = []; const g = readGen; talking++;
      try { await say(P(lang, 'newMsg')); for (const m of list) { if (g !== readGen) return; await sayMsg(m, g, 'says'); } } finally { talking--; }
    };
    const tick = async () => { if (!q('#v-msgs')) { clearInterval(chatTimer); return removeEventListener('sadina-live', onLive); } if (rec) return; try { const n = await api('/chat/' + encodeURIComponent(t.id)); if (JSON.stringify(n) !== JSON.stringify(msgs)) { msgs = n; draw(msgs); }
      for (const m of n) if (!heard.has(m.id)) { heard.add(m.id); if (!m.mine && !m.deleted && m.kind !== 'system') waiting.push(m); }
      readNew(); } catch {} };
    // V0.21.9: a new message in this chat arrives straight away (the server says so); the slow check is only a back-up now
    const onLive = (e) => { if (e.detail?.thread === t.id) tick(); };
    removeEventListener('sadina-live', voiceLive); voiceLive = onLive; addEventListener('sadina-live', onLive);
    chatTimer = setInterval(tick, 20000);
    if (playNew) playAll(fresh); else if (!msgs.length) say(t.name);
  }
  const LNAME = { fj: 'Vakaviti', hif: 'Hindi', rtm: 'Rotuman', all: 'your language', en: 'English' }, LBTN = { fj: 'FJ', hif: 'HI', rtm: 'RT', all: '🗣', en: 'EN' };
  async function sendInLanguage(t, blob) {
    thinking();
    let tr;
    try { const fd = new FormData(); fd.append('audio', blob, 'chat.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', mockT()); tr = await api('/transcribe', { method: 'POST', body: fd }); }
    catch (e) { toast(e.message); return openThread(t.id); }
    if (!tr.text) { await say(P(lang, 'noHear')); return openThread(t.id); }
    const post = async (json) => { thinking(); try { await api('/chat/' + encodeURIComponent(t.id), { method: 'POST', json }); screen(`<div class="vbig ok">${YES}</div>`); await say(P(lang, 'sent')); } catch (e) { toast(e.message); } openThread(t.id); };
    const choice = await chooseLang(`${P(lang, 'sendIn')} ${LNAME[lang]} ${P(lang, 'or')} English?`, lang);
    if (choice !== 'en') return post({ text: tr.text, voiceId: tr.voiceId });
    thinking(); say(P(lang, 'trWait'));
    let en; try { en = await api('/translate', { method: 'POST', json: { text: tr.text, from: lang, to: 'en' } }); } catch { await say(P(lang, 'trFail')); return post({ text: tr.text, voiceId: tr.voiceId }); }
    confirmScreen(`${P(lang, 'inEnglish')} ${en.text}. ${P(lang, 'sendIt2')}`, (yes) => yes ? post({ text: en.text, voiceId: tr.voiceId, original: tr.text, fromLang: lang }) : (say(P(lang, 'notSent')), openThread(t.id)));
  }
  // Two big buttons, the person's language and English. Tap one, or say "English" / "Vakaviti" / "Hindi" (or yes for English).
  function chooseLang(question, mine) {
    return new Promise((resolve) => {
      screen(`<div class="vq">${esc(question)}</div><div class="vrow2"><button class="vbtn cam" id="v-l1" aria-label="${esc(LNAME[mine])}">${langCoin(LBTN[mine])}<span class="vlab">${esc(LNAME[mine])}</span></button><button class="vbtn cam" id="v-l2" aria-label="English">${langCoin('EN')}<span class="vlab">English</span></button></div>
        <div class="vrow"><button class="vsmall coin big" id="v-replay" aria-label="Hear again">${HEAR}</button></div>`);
      let done = false; const pick = (l) => { if (done) return; done = true; stopSpeaking(); if (rec) stopRec(); resolve(l); };
      q('#v-l1').onclick = () => pick(mine); q('#v-l2').onclick = () => pick('en');
      const listen = async () => {
        if (done || rec || !cfg.providers.stt.configured) return;
        try { await startRec(); } catch { return; } const mineRec = rec;
        await new Promise(r => setTimeout(r, 6000)); if (done || rec !== mineRec) return;
        const b = await stopRec(); if (!b || b.size < 800 || done) return;
        try { const fd = new FormData(); fd.append('audio', b, 'r.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', window.__mockReply || '');
          const r = await api('/voice/reply', { method: 'POST', body: fd }); if (r.lang === 'en' || r.intent === 'yes') pick('en'); else if (r.lang) pick(mine); } catch {}
      };
      q('#v-replay').onclick = async () => { await say(question); listen(); };
      say(question).then(listen);
    });
  }
  // V0.14: Create group by voice. SaDina asks for the name, then who is in it, and matches the names to people in SaDina only. It reads the
  // group back ("Chicken team, with Vakasa and Jodi. Is that right?") and makes it only after yes.
  function recordAnswer(prompt) {
    return new Promise((resolve) => {
      screen(`<div class="vtitle">${groupCoin()}</div><button class="vbtn mic" id="v-amic" aria-label="Answer">${MIC}</button>
        <div class="vrow"><button class="vsmall coin big" id="v-replay" aria-label="Hear again">${HEAR}</button><button class="vsmall coin big" id="v-home" aria-label="Back">${HOME}</button></div>`);
      const b = q('#v-amic');
      q('#v-replay').onclick = () => say(prompt);
      q('#v-home').onclick = () => { stopSpeaking(); if (rec) stopRec(); resolve(null); };
      b.onclick = async () => {
        if (!rec) { stopSpeaking(); try { await startRec(); } catch { return toast('Allow the microphone'); } b.classList.add('rec'); return; }
        b.classList.remove('rec'); const blob = await stopRec(); thinking(); resolve(blob);
      };
      say(prompt);
    });
  }
  const andList = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${P(lang, 'and')} ${a[a.length - 1]}`;
  async function createGroup() {
    let blob = await recordAnswer(P(lang, 'groupName')); if (!blob) return onChat();
    // V0.17 (review: "Isaac" came out spelled differently, with no way to fix it): a name in it is matched to the team, so it is
    // spelled the way SaDina has it, then read back. No means say it again.
    let name = '';
    for (let tries = 0; tries < 3; tries++) {
      if (tries) { blob = await recordAnswer(P(lang, 'groupAgain')); if (!blob) return onChat(); }
      name = '';
      try { const fd = new FormData(); fd.append('audio', blob, 'g.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', window.__mockGroupName || mockT()); name = ((await api('/names/fix', { method: 'POST', body: fd })).text || '').trim(); }
      catch (e) { toast(e.message); }
      if (!name) { await say(P(lang, 'noHear')); continue; }
      const ok = await new Promise(res => confirmScreen(`${P(lang, 'groupIs')} ${name}. ${P(lang, 'groupOk')}`, res));
      if (ok) break; name = '';
    }
    if (!name) { await say(P(lang, 'notMade')); return onChat(); }
    let found = null;
    for (let n = 0; n < 3 && !found; n++) {
      blob = await recordAnswer(n ? P(lang, 'groupNoOne') : P(lang, 'groupWho')); if (!blob) return onChat();
      try { const fd = new FormData(); fd.append('audio', blob, 'w.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', window.__mockNames || mockT()); const r = await api('/chat/match', { method: 'POST', body: fd }); if (r.people.length) found = r; }
      catch (e) { toast(e.message); }
    }
    if (!found) { await say(P(lang, 'notMade')); return onChat(); }
    const unsure = found.unclear.filter(u => u.said && u.said.length > 2).map(u => u.said);
    const line = `${name}, ${P(lang, 'with')} ${andList(found.people.map(p => p.name.split(' ')[0]))}.${unsure.length ? ` ${P(lang, 'notSure')} ${andList(unsure)}.` : ''} ${P(lang, 'groupOk')}`;
    confirmScreen(line, async (yes) => {
      if (!yes) { await say(P(lang, 'notMade')); return onChat(); }
      thinking();
      try { const g = await api('/chat/groups', { method: 'POST', json: { name, members: found.people.map(p => p.id) } }); screen(`<div class="vbig ok">${YES}</div>`); await say(P(lang, 'groupMade')); return openThread(g.id); }
      catch (e) { toast(e.message); return onChat(); }
    });
  }
  // V0.14: "Take your photo?" Yes opens the front camera; the photo shows in messages instead of the person's letters.
  function askPhoto() {
    stopSpeaking();
    confirmScreen(P(lang, 'photoAsk'), async (yes) => {
      if (!yes) return home();
      home(); const inp = q('#v-selfie');
      inp.onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return; thinking();
        try { const fd = new FormData(); fd.append('image', await shrinkPhoto(f, { maxSide: 1200 })); const r = await api('/me/photo', { method: 'POST', body: fd }); me.photoV = r.photoV; screen(`<div class="vbig ok">${YES}</div>`); await say(P(lang, 'photoDone')); } catch (err) { toast(err.message); }
        home();
      };
      say(P(lang, 'photoTake')); inp.click();
    });
  }
  async function playRecording(id) {
    try {
      const r = await fetch('/api/voice/' + id + '/audio', { headers: { authorization: 'Bearer ' + token } }); if (!r.ok) return false;
      audioEl = new Audio(URL.createObjectURL(await r.blob()));
      return await new Promise(res => { audioEl.onended = () => res(true); audioEl.onerror = () => res(false); audioEl.play().catch(() => res(false)); });
    } catch { return false; }
  }
  // V0.21.9: on the home screen, a new message puts the number on the chat coin straight away
  addEventListener('sadina-live', (e) => { if (e.detail?.type === 'chat' && q('#v-chat') && !q('#v-msgs')) api('/chat/unread').then(u => { const b = q('#v-chat .cbadge'); if (b && u.length) { b.textContent = u.length; b.hidden = false; q('#v-chat').classList.add('pulse'); } }).catch(() => {}); });
  async function checkNews() {   // a number on the chat coin when there are new messages
    try { const n = (await api('/chat/unread')).length; const b = q('#v-chat .cbadge'); if (b && n) { b.textContent = n; b.hidden = false; q('#v-chat').classList.add('pulse'); } } catch {}
    try {   // system notices (a record was checked, and so on) are read out once when the home screen opens
      const n = await api('/notifications'); if (!n.length) return;
      await say(P(lang, 'news')); for (const x of n) await say(x.text); await api('/notifications/read', { method: 'POST', json: { ids: n.map(x => x.id) } });
    } catch {}
  }
  // V1.0: clock in and out by voice. Tap the clock, hear what it will do, tap yes or no, hear the time.
  // V0.17: "Clock in?", "Clock in for your break?". Big Yes and No buttons, or say yes or no.
  const CLOCK_SAY = { in: 'Clock in?', break_start: 'Clock in for your break?', break_end: 'Clock back in from your break?', out: 'Clock out for the day?' };
  async function onClock() {
    if (busy) return;
    let c; try { c = await api('/clock'); } catch (e) { return toast(e.message); }
    const k = c.next.length > 1 ? 'break_start' : c.next[0];   // when working: the clock offers the break first; finishing is the second choice
    const ask = (kind, alt) => confirmScreen(CLOCK_SAY[kind], async (yes) => {
      if (!yes) return alt ? ask(alt, null) : openBucket(2, false, true);
      // V0.18 (review 11): the dot changes the moment yes is tapped (green working, yellow on break, off when finished), then SaDina says the time
      try { const r = await api('/clock', { method: 'POST', json: { kind } }); if (kind !== 'out') { bucket = 2; await timeScreen(true); } await say(r.said); if (kind === 'out') return workAsk(); return; } catch (e) { toast(e.message); }
      openBucket(2, false, true);
    });
    ask(k, c.next.length > 1 ? 'out' : null);
  }
  // V1.1: after finishing for the day, "What did you work on today?" by voice. Skip goes home.
  function workAsk() {
    screen(`<div class="vtitle">${CLK}</div><button class="vbtn mic" id="v-wmic" aria-label="Answer">${MIC}</button>
      <div class="vrow"><button class="vsmall coin big" id="v-hear" aria-label="Hear again">${HEAR}</button><button class="vsmall coin big" id="v-skip" aria-label="Skip">${SKIP}</button></div>`);
    q('#v-hear').onclick = () => say(P(lang, 'workAsk'));
    q('#v-skip').onclick = () => { stopSpeaking(); if (rec) stopRec(); home(); };
    const b = q('#v-wmic');
    b.onclick = async () => {
      if (!rec) { stopSpeaking(); try { await startRec(); } catch { return toast('Allow the microphone'); } b.classList.add('rec'); return; }
      b.classList.remove('rec'); const blob = await stopRec(); thinking();
      try {
        const fd = new FormData(); fd.append('audio', blob, 'work.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', mockT());
        const r = await api('/clock/note', { method: 'POST', body: fd });
        if (r.askPlace && r.id) return placeAsk(r.id);   // V0.20.1: they did not say where, so SaDina asks
        screen(`<div class="vbig ok">${YES}</div>`); await say(P(lang, 'workSaved'));
      } catch (e) { toast(e.message); }
      home();
    };
    say(P(lang, 'workAsk'));
  }
  // V0.20.1 (review 0.20): "Where were you working?" after "Tell me about your shift", when the place was not said. Skip is fine:
  // the note is already saved. One more try if the answer is not a place.
  function placeAsk(noteId, tries = 0) {
    screen(`<div class="vtitle">${CLK}</div><button class="vbtn mic" id="v-pmic" aria-label="Answer">${MIC}</button>
      <div class="vrow"><button class="vsmall coin big" id="v-hear" aria-label="Hear again">${HEAR}</button><button class="vsmall coin big" id="v-skip" aria-label="Skip">${SKIP}</button></div>`);
    q('#v-hear').onclick = () => say(P(lang, 'whereWork'));
    q('#v-skip').onclick = async () => { stopSpeaking(); if (rec) stopRec(); await say(P(lang, 'workSaved')); home(); };
    const b = q('#v-pmic');
    b.onclick = async () => {
      if (!rec) { stopSpeaking(); try { await startRec(); } catch { return toast('Allow the microphone'); } b.classList.add('rec'); return; }
      b.classList.remove('rec'); const blob = await stopRec(); thinking();
      try {
        const fd = new FormData(); fd.append('audio', blob, 'place.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', mockT());
        const r = await api(`/clock/note/${encodeURIComponent(noteId)}/place`, { method: 'POST', body: fd });
        if (!r.ok) { if (tries < 1) { await say(`${P(lang, 'heard')} ${r.transcript || ''}.`); return placeAsk(noteId, tries + 1); } await say(P(lang, 'workSaved')); return home(); }
        screen(`<div class="vbig ok">${YES}</div>`); await say(`${r.place}. ${P(lang, 'placeSaved')}`);
      } catch (e) { toast(e.message); }
      home();
    };
    say(P(lang, 'whereWork'));
  }
  async function onMic() {
    if (busy) return;
    const mic = q('#v-mic');
    if (!rec) {
      stopSpeaking();
      try { await startRec(); } catch { return toast('Allow the microphone'); }
      mic.classList.add('rec'); return;
    }
    busy = true; mic.classList.remove('rec'); thinking();
    const blob = await stopRec();
    if (bucket === 3) return noteToTodos(blob);   // V0.12: notes become to-do items
    await handleNote(blob);
  }
  // V0.12: bucket 3. The note becomes to-do items. SaDina reads each one out and asks: add it to the main action list (a star)?
  async function noteToTodos(blob) {
    let r;
    try {
      const fd = new FormData(); fd.append('audio', blob, 'note.webm'); fd.append('lang', lang); fd.append('intents', '1'); if (mockT()) fd.append('mockTranscript', mockT());
      r = await api('/notes', { method: 'POST', body: fd });
    } catch (e) { busy = false; toast(e.message); await say(P(lang, 'noHear')); return openBucket(3); }
    busy = false;
    if (r.command) return onCommand(r.command, r.transcript);
    if (!r.items.length) { await say(P(lang, 'nothing')); return openBucket(3, false, true); }
    // V0.17.2: "Create a note to feed the chickens" is saved as "Feed the chickens"
    const lead = NOTE_LEAD;
    for (const it of r.items) { const t = String(it.text || '').replace(lead, '').trim(); if (t && t !== it.text) { it.text = t.charAt(0).toUpperCase() + t.slice(1); try { await api('/todos/' + it.id, { method: 'PATCH', json: { text: it.text } }); } catch {} } }
    // V0.17 (review: notes were not read back): each item is read out once. The old second read-out cut the first off and
    // started listening for yes or no while SaDina was still talking.
    const ask = (i) => {
      if (i >= r.items.length) { screen(`<div class="vbig ok">${YES}</div>`); return say(P(lang, 'saved')).then(() => openBucket(3, false, true, r.items[0]?.id)); }
      // V0.17.2: one short line. "Added: feed the chickens. Main list? Yes or no." / "Added 2 things. First, feed the chickens. Main list? Yes or no."
      const it = r.items[i], one = r.items.length === 1;
      const line = one ? `${P(lang, 'added')} ${it.text}. ${P(lang, 'mainList')}` : `${i === 0 ? `${P(lang, 'addedN')} ${r.items.length} ${P(lang, 'things')}. ${P(lang, 'firstOne')}` : P(lang, 'nextOne')} ${it.text}. ${P(lang, 'mainList')}`;
      confirmScreen(line, async (yes) => { if (yes) try { await api('/todos/' + it.id, { method: 'PATCH', json: { starred: true } }); await say(P(lang, 'starred')); } catch (e) { toast(e.message); } ask(i + 1); });
    };
    ask(0);
  }
  // V0.13: spoken commands. "Message Jody that the weeding is done" (review note 20): SaDina says who it goes to and what it says, and
  // asks "Send it?". Yes sends it inside SaDina (not email or SMS) and opens the conversation, so you can see it went and when it is read.
  // No offers to put it on the to-do list instead. "Read my notes", "What are my shifts" (review note 19) read the saved list out.
  async function onCommand(c, transcript) {
    if (c.type === 'list') {
      if (c.what === 'messages') return onChat();
      if (c.what === 'hours') { bucket = 2; return timesheetScreen(); }
      if (c.what === 'shifts') { bucket = 2; await scheduleScreen(true); return q('#v-hear')?.click(); }
      return openBucket({ receipts: 1, todos: 3 }[c.what] || 3, true);
    }
    if (c.ambiguous) { await say(P(lang, 'who')); return openBucket(3); }
    const first = c.toName.split(' ')[0], line = `${first}: ${c.text}. ${P(lang, 'sendIt')}`;
    confirmScreen(line, async (yes) => {
      if (yes) {
        thinking();
        try { await api('/chat/' + encodeURIComponent(c.toId), { method: 'POST', json: { text: c.text, voiceId: c.voiceId || null } }); }
        catch (e) { toast(e.message); return home(); }
        await say(`${P(lang, 'sentTo')} ${first}.`);
        return openThread(c.toId);
      }
      await say(P(lang, 'notSent'));
      confirmScreen(P(lang, 'listInstead'), async (yes2) => {
        if (!yes2) return home();
        try { await api('/notes', { method: 'POST', json: { text: transcript || c.text, lang } }); await say(P(lang, 'addedList')); } catch (e) { toast(e.message); }
        openBucket(3);
      });
    });
  }
  // Agent path: the assistant may ask a follow-up question (we listen for the answer) or propose a record (we show tick/cross).
  async function handleAgent(blob) {
    try {
      const fd = new FormData(); fd.append('audio', blob, 'note.webm'); fd.append('lang', lang);
      if (sessionId) fd.append('sessionId', sessionId);
      if (mockT()) fd.append('mockTranscript', mockT());
      if (!pendingReceipt && BUCKET_CTX[bucket]) fd.append('context', BUCKET_CTX[bucket]);
      if (pendingReceipt) { fd.append('receiptId', pendingReceipt.receiptId); fd.append('context', `Receipt says: vendor ${pendingReceipt.vendor}, total ${pendingReceipt.total}, date ${pendingReceipt.date}, receipt number ${pendingReceipt.receipt_no || 'none'}`); }
      const r = await api('/agent/voice-turn', { method: 'POST', body: fd });
      sessionId = r.sessionId || sessionId; pendingReceipt = null; busy = false;
      if (r.question) { screen(`<button class="vbtn mic" id="v-mic" aria-label="Answer">${MIC}</button>`); q('#v-mic').onclick = onMic; return say(r.say); }
      if (!r.proposals.length) { await say(r.say); return home(); }
      const p = r.proposals[0];
      confirmScreen(r.say, async (yes) => {
        thinking();
        try {
          const c = await api('/agent/confirm', { method: 'POST', json: { sessionId, proposalId: p.id, answer: yes ? 'yes' : 'no' } });   // only this tap or spoken yes can save
          if (!yes) { await say(P(lang, 'discarded')); return home(); }
          screen(`<div class="vbig ok">${YES}</div>`); await say(P(lang, 'saved')); if (c.entry?.needsReview) await say(P(lang, 'flagged'));
          home();
        } catch (e) { toast(e.message); home(); }
      });
    } catch (e) { busy = false; toast(e.message); home(); }
  }
  async function handleNote(blob) {
    if (agentOn) return handleAgent(blob);
    try {
      const fd = new FormData(); fd.append('audio', blob, 'note.webm'); fd.append('lang', lang);
      if (mockT()) fd.append('mockTranscript', mockT());
      if (!pendingReceipt && BUCKET_CTX[bucket]) fd.append('context', BUCKET_CTX[bucket]);
      if (pendingReceipt) fd.append('context', `Receipt says: vendor ${pendingReceipt.vendor}, total ${pendingReceipt.total}, date ${pendingReceipt.date}, receipt number ${pendingReceipt.receipt_no || 'none'}`);
      if (!pendingReceipt) fd.append('intents', '1');
      const r = await api('/capture/voice', { method: 'POST', body: fd });
      if (r.command) { busy = false; return onCommand(r.command, r.transcript); }
      if (!r.actions.length) { busy = false; await say(r.transcript ? `${P(lang, 'heard')} ${r.transcript}. ${P(lang, 'nothing')}` : P(lang, 'again')); return bucket ? openBucket(bucket, false, true) : home(); }
      queue = r.actions.map(a => ({ ...a, _cid: crypto.randomUUID(), voiceId: r.voiceId, receiptId: pendingReceipt?.receiptId || null }));
      pendingReceipt = null;
      if (queue.length > 1 && queue.every(a => a.kind === 'event' && a.plan)) { busy = false; return confirmPlan(queue.splice(0), r.voiceId); }
      next();
    } catch (e) { busy = false; toast(e.message); home(); }
  }
  // V0.17 (review: receipt flow order): take the photo; SaDina reads the details out; asks anything the receipt did not show (how it
  // was paid); then "Is this correct, Isaac?". Yes (said or the tick): "Thank you. Saved." No: "Do you want to retake the photo?"
  // V0.17.3 (long receipts): after each photo, "Is there more of this receipt?". Yes takes another photo (up to 8), no reads them all
  // together as one receipt. If no total is found on any of them, SaDina asks for one more photo of the bottom.
  let shots = [], askedTotal = false;
  function onPhoto(file) { if (busy) return; shots = [file]; askedTotal = false; morePhotos(); }
  function morePhotos() {
    if (shots.length >= 8) return readShots();
    confirmScreen(P(lang, 'morePhotos'), (yes, tapped) => yes ? photoScreen(P(lang, tapped ? 'nextPart' : 'tapCamNext'), (f) => { shots.push(f); morePhotos(); }, readShots, tapped) : readShots());
  }
  // One big camera, the number of the photo, replay and "no more photos" (skip). The camera opens straight away after a tap.
  function photoScreen(prompt, onFile, onDone, open) {
    screen(`<div class="vtitle">${RCPT}<span class="bnum">${shots.length + 1}</span></div>
      <button class="vbtn cam" id="v-pcam" aria-label="Take the photo">${CAM}</button><input id="v-pfile" type="file" accept="image/*" capture="environment" hidden>
      <div class="vrow"><button class="vsmall coin big" id="v-replay" aria-label="Hear again">${HEAR}</button><button class="vsmall coin big" id="v-pskip" aria-label="No more photos">${SKIP}</button></div>`);
    const inp = q('#v-pfile');
    q('#v-pcam').onclick = () => inp.click();
    inp.onchange = (e) => { const f = e.target.files[0]; if (f) { stopSpeaking(); onFile(f); } };
    q('#v-replay').onclick = () => { stopSpeaking(); say(prompt); };
    q('#v-pskip').onclick = () => { stopSpeaking(); onDone(); };
    if (open) { try { inp.click(); } catch {} }
    say(prompt);
  }
  async function readShots() {
    if (busy) return; busy = true; thinking();
    try {
      const fd = new FormData(); for (const f of await shrinkAll(shots, { maxSide: 4000, quality: 0.9, onlyOver: 8 * 1024 * 1024 })) fd.append('image', f);
      if (window.__mockHint) fd.append('hint', JSON.stringify(window.__mockHint));
      const r = await api('/receipt', { method: 'POST', body: fd });
      busy = false;
      if (r.extracted.error) { await say(P(lang, 'notReceipt')); return askRetake(); }
      if (!r.hasTotal && !askedTotal && shots.length < 8) {
        askedTotal = true;
        return confirmScreen(P(lang, 'noTotal'), (yes, tapped) => yes ? photoScreen(P(lang, tapped ? 'bottomPart' : 'tapCamBottom'), (f) => { shots.push(f); readShots(); }, () => afterRead(r), tapped) : afterRead(r));
      }
      afterRead(r);
    } catch (e) { busy = false; toast(e.message); openBucket(1, false, true); }
  }
  // V0.17.3: the currency, from where the shop is (New World Newmarket, Auckland: New Zealand dollars). When the receipt does not make
  // it clear, SaDina asks "Is this in Fiji dollars or New Zealand dollars?" and the answer is read back with the receipt.
  const CUR_NAME = { FJD: 'Fiji dollars', NZD: 'New Zealand dollars', AUD: 'Australian dollars', USD: 'US dollars' };
  const CUR_SHORT = { FJD: '$', NZD: 'NZ$', AUD: 'A$', USD: 'US$' };
  const CUR_RE = /, in (?:Fiji|New Zealand|Australian|US) dollars/;
  const withCur = (t, c) => !t ? t : CUR_RE.test(t) ? t.replace(CUR_RE, `, in ${CUR_NAME[c]}`) : t.replace(/(total [^,.]+)/, `$1, in ${CUR_NAME[c]}`);
  const curWords = (t) => { const x = String(t || '').toLowerCase(); return /new zealand|kiwi|\bnz\b|en zed/.test(x) ? 'NZD' : /fiji|fijian|viti|\bfj\b/.test(x) ? 'FJD' : null; };
  async function afterRead(r) {
    let cur = r.currency?.code || 'FJD';
    if (r.currency && !r.currency.sure) cur = await chooseCurrency(P(lang, 'whichCur'));
    r.readback = withCur(r.readback, cur); r.draftReadback = withCur(r.draftReadback, cur);
    const draft = { ...r.draft, currency: cur, _cid: crypto.randomUUID() };
    shots = [];
    if (agentOn) {   // the assistant asks its own follow-up questions
      return confirmScreen(`${noRight(r.readback)}. ${isCorrect()}`, async (yes) => {
        if (!yes) return askRetake();
        pendingReceipt = { ...r.extracted, receiptId: r.receiptId };
        screen(`<button class="vbtn mic" id="v-mic" aria-label="Talk">${MIC}</button>`); q('#v-mic').onclick = onMic;
        return say(P(lang, 'askReceiptUse'));
      });
    }
    const confirm = (d, rb) => { queue = [{ ...d, readback: rb || r.draftReadback, _asked: true, missing: [], _photo: true }]; next(); };
    if (r.missing?.length) { await say(`${noRight(r.readback)}.`); return askMissing(draft, r.prompt, 0, confirm); }
    confirm(draft, r.draftReadback);
  }
  // Two big money coins (Fiji, New Zealand). Tap one, or say "Fiji dollars" / "New Zealand dollars".
  function chooseCurrency(question) {
    return new Promise((resolve) => {
      screen(`<div class="vq">${esc(question)}</div><div class="vrow2"><button class="vbtn cam" id="v-cfj" aria-label="Fiji dollars">${moneyCoin('FJD')}<span class="vlab">Fiji</span></button><button class="vbtn cam" id="v-cnz" aria-label="New Zealand dollars">${moneyCoin('NZD')}<span class="vlab">New Zealand</span></button></div>
        <div class="vrow"><button class="vsmall coin big" id="v-csay" aria-label="Say it">${MIC}</button><button class="vsmall coin big" id="v-replay" aria-label="Hear again">${HEAR}</button></div>`);
      let done = false, tries = 0; const pick = (c) => { if (done) return; done = true; stopSpeaking(); if (rec) stopRec(); resolve(c); };
      q('#v-cfj').onclick = () => pick('FJD'); q('#v-cnz').onclick = () => pick('NZD');
      const hear = async (blob) => {
        if (!blob || blob.size < 800 || done) return;
        try { const fd = new FormData(); fd.append('audio', blob, 'c.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', window.__mockReply || '');
          const r = await api('/voice/reply', { method: 'POST', body: fd }); const c = curWords(r.transcript);
          if (c) pick(c); else if (!done && tries++ < 1) { await say(P(lang, 'curAgain')); listen(); } } catch {}
      };
      const listen = async () => {
        if (done || rec || !cfg.providers.stt.configured) return;
        try { await startRec(); } catch { return; } const mine = rec; q('#v-csay')?.classList.add('rec');
        await new Promise(r => setTimeout(r, 6000)); if (done || rec !== mine) return;
        q('#v-csay')?.classList.remove('rec'); hear(await stopRec());
      };
      q('#v-csay').onclick = async () => { const b = q('#v-csay'); if (!rec) { stopSpeaking(); try { await startRec(); } catch { return toast('Allow the microphone'); } b.classList.add('rec'); return; } b.classList.remove('rec'); hear(await stopRec()); };
      q('#v-replay').onclick = async () => { await say(question); listen(); };
      say(question).then(listen);
    });
  }
  function askRetake() {
    confirmScreen(P(lang, 'retake'), async (yes) => {
      if (!yes) { await say(P(lang, 'discarded')); return openBucket(1, false, true); }
      openBucket(1, false, true);
      try { q('#v-file')?.click(); } catch {}   // works straight away after a tap; after a spoken yes the person taps the camera
      say(P(lang, 'tapCam'));
    });
  }
  // Ask one spoken question, record the answer, and let the server fill the record from it. At most three questions.
  function askMissing(draft, prompt, n, done) {
    screen(`<button class="vbtn mic" id="v-ask" aria-label="Answer">${MIC}</button><div class="vrow"><button class="vsmall coin big" id="v-replay" aria-label="Hear again">${HEAR}</button><button class="vsmall coin big" id="v-skip" aria-label="Skip">${SKIP}</button></div>`);
    const b = q('#v-ask');
    q('#v-replay').onclick = () => say(prompt);
    q('#v-skip').onclick = async () => { stopSpeaking(); const { _cid, ...d } = draft; done({ ...d, _cid }, null); };
    b.onclick = async () => {
      if (!rec) { stopSpeaking(); try { await startRec(); } catch { return toast('Allow the microphone'); } b.classList.add('rec'); return; }
      b.classList.remove('rec'); const blob = await stopRec(); thinking();
      try {
        const { _cid, ...plain } = draft;
        const fd = new FormData(); fd.append('audio', blob, 'answer.webm'); fd.append('lang', lang); fd.append('draft', JSON.stringify(plain));
        if (mockT()) fd.append('mockTranscript', mockT());
        const r = await api('/capture/fill', { method: 'POST', body: fd });
        const next = { ...r.draft, _cid };
        if (r.missing.length && n < 2) return askMissing(next, r.prompt, n + 1, done);
        await say(P(lang, 'allSet')); done(next, r.readback);
      } catch (e) { toast(e.message); askMissing(draft, prompt, n, done); }
    };
    say(prompt);
  }
  // V0.14: several things at several times, read back together, and one yes saves them all.
  function confirmPlan(items, voiceId) {
    const day = items[0].date === cfg.today ? P(lang, 'today') : dayWord(items[0].date);
    const line = `${day}: ${items.map(a => `${spokenTime(a.start)}, ${a.title}`).join('. ')}. ${P(lang, 'saveAll')}`;
    const cid = crypto.randomUUID();
    confirmScreen(line, async (yes) => {
      if (!yes) { await say(P(lang, 'discarded')); return home(); }
      thinking();
      try { await api('/schedule/plan', { method: 'POST', json: { items: items.map(a => ({ date: a.date, start: a.start, end: a.end, title: a.title })), clientId: cid, voiceId } }); screen(`<div class="vbig ok">${YES}</div>`); await say(P(lang, 'savedAll')); }
      catch (e) { toast(e.message); await say(P(lang, 'noSignal')); }
      home();
    });
  }
  function next() {
    current = queue.shift(); if (!current) return bucket ? openBucket(bucket, false, true, lastSaved) : home();
    if (current.missing?.length && !current._asked) {   // change 9: a spoken record with gaps gets a spoken question first
      const a = current;
      return askMissing({ ...a, _cid: a._cid }, a.prompt, 0, (d, rb) => { queue.unshift({ ...d, _asked: true, missing: [], readback: rb || a.readback }); next(); });
    }
    confirmScreen(`${noRight(current.readback)}${current.readback ? '. ' : ''}${isCorrect()}`, async (yes) => {
      if (!yes) { const photo = current._photo; queue = []; if (photo) return askRetake(); await say(P(lang, 'discarded')); return bucket ? openBucket(bucket, false, true) : home(); }
      await save(current);
    });
  }
  async function save(a) {
    thinking();
    try {
      const { readback, readbackEn, missing, prompt, _asked, _photo, ...body } = a;
      const r = await api('/entries', { method: 'POST', json: { ...body, clientId: a._cid } });   // same clientId on every retry, so no double record
      if (!r?.id) throw new Error('Not saved');
      lastSaved = r.id; screen(`<div class="vbig ok">${YES}</div>`);
      await say(P(lang, 'thanksSaved')); if (r.needsReview) await say(P(lang, 'flagged'));
      next();
    } catch (e) {
      screen(`<button class="vbtn cam" id="v-retry" aria-label="Try again">${RETRY}</button>`);
      q('#v-retry').onclick = () => save(a); await say(P(lang, 'noSignal'));
    }
  }
  // Big yes / no, a spoken answer, and replay. Resolves nothing until the person decides.
  // V0.13 (review note 18): the question is written above the buttons ("Clock in now?"), the buttons say Yes and No, and after
  // asking, SaDina listens for a few seconds by itself, so saying "yes" (or io, haan) works without tapping anything first.
  function confirmScreen(readback, onDecide) {
    screen(`<div class="vq">${esc(readback)}</div><div class="vrow2"><button class="vbtn cam" id="v-no" aria-label="No">${NO}<span class="vlab">No</span></button><button class="vbtn cam" id="v-yes" aria-label="Yes">${YES}<span class="vlab">Yes</span></button></div>
      <div class="vrow"><button class="vsmall coin big" id="v-say" aria-label="Say yes or no">${MIC}</button><button class="vsmall coin big" id="v-replay" aria-label="Hear again">${HEAR}</button></div>`);
    // V0.13.1: a yes (tapped or said) shows the big tick straight away; what was done is then said out loud by whoever asked.
    // V0.17.3: onDecide(yes, tapped). tapped is true for a tap, so the next step can open the camera straight away (a phone only allows that after a tap).
    let done = false, retried = false; const decide = (yes, tapped = false) => { if (done) return; done = true; stopSpeaking(); if (rec) stopRec(); if (yes) screen(`<div class="vbig ok">${YES}</div>`); onDecide(yes, tapped); };
    q('#v-yes').onclick = () => decide(true, true); q('#v-no').onclick = () => decide(false, true);
    const autoListen = async () => {
      if (done || rec || !cfg.providers.stt.configured) return;
      const b = q('#v-say'); try { await startRec(); } catch { return; }
      const mine = rec; if (done) return stopRec();
      b?.classList.add('rec');
      await new Promise(r => setTimeout(r, 6000));   // V0.20.1: long enough for "Yes, it is correct" said after a pause
      if (done || rec !== mine) return;   // answered by a tap, or the mic was tapped
      b?.classList.remove('rec'); const blob = await stopRec(); if (!blob || blob.size < 800 || done) return;
      try {
        const fd = new FormData(); fd.append('audio', blob, 'r.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', window.__mockReply || '');
        const r = await api('/voice/reply', { method: 'POST', body: fd });
        if (r.intent === 'yes') decide(true); else if (r.intent === 'no') decide(false);
        else if (!done && !retried) { retried = true; await say(P(lang, 'howAnswer')); autoListen(); }
      } catch {}
    };
    q('#v-replay').onclick = async () => { await say(readback); autoListen(); };
    q('#v-say').onclick = async () => {
      const b = q('#v-say');
      if (!rec) { stopSpeaking(); try { await startRec(); } catch { return toast('Allow the microphone'); } b.classList.add('rec'); return; }
      b.classList.remove('rec'); b.classList.add('wait');
      const blob = await stopRec(); const fd = new FormData(); fd.append('audio', blob, 'r.webm'); fd.append('lang', lang); if (mockT()) fd.append('mockTranscript', window.__mockReply || '');
      try {
        const r = await api('/voice/reply', { method: 'POST', body: fd });
        if (r.intent === 'yes') decide(true); else if (r.intent === 'no') decide(false);
        else { b.classList.remove('wait'); await say(P(lang, 'yesNo')); }
      } catch (e) { b.classList.remove('wait'); toast(e.message); }
    };
    say(readback).then(autoListen);
  }
  home();
  return { home: () => { stopSpeaking(); if (rec) stopRec(); home(); }, stop: () => { clearInterval(chatTimer); stopSpeaking(); if (rec) stopRec(); bucket = null; } };
}
