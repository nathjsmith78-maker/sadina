// Pluggable AI providers. Two roles: "parse" (text) and "vision" (receipt images).
// Each role can use Claude or any OpenAI-compatible endpoint (OpenRouter, Together,
// SiliconFlow, Moonshot, Zhipu, DeepSeek, Alibaba DashScope, or self-hosted vLLM/Ollama).
// Set MOCK=1 to run the whole pipeline without any API key (for testing).

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const env = process.env;

// V0.12.1: turn any phone recording (iPhone m4a/mp4, Android webm, ogg) into a plain 16 kHz mono WAV with ffmpeg before
// it goes to Whisper, using a file name with the right ending so ffmpeg reads it correctly. If ffmpeg is not installed,
// the recording is sent as it is.
const AUDIO_EXT = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav' };
const FFMPEG = [env.FFMPEG, 'ffmpeg', '/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'].filter(Boolean);
async function toWav(buffer, mime) {
  if (env.STT_CONVERT === '0') return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sadina-')), ext = AUDIO_EXT[String(mime).split(';')[0]] || 'webm';
  const src = path.join(dir, `in.${ext}`), out = path.join(dir, 'out.wav');
  fs.writeFileSync(src, buffer);
  try {
    let lastErr = '';
    for (const bin of FFMPEG) {
      const r = await new Promise(res => execFile(bin, ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', out], { timeout: 30000 },
        (err, _o, stderr) => res(err ? { err, stderr } : { ok: true })));
      if (r.ok) return fs.readFileSync(out);
      if (r.err.code === 'ENOENT') continue;            // this ffmpeg is not here; try the next place
      lastErr = String(r.stderr || r.err.message).trim().split('\n').pop(); break;
    }
    if (lastErr) throw new Error(`The recording could not be read (${mime || 'unknown type'}, ${buffer.length} bytes): ${lastErr}`);
    return null;                                          // no ffmpeg at all: send the recording as it is
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

export function roleConfig(role) {
  const P = role.toUpperCase();
  if (role === 'stt' || role === 'tts') return { provider: 'openai', model: env[`${P}_MODEL`] || (role === 'stt' ? 'whisper-1' : 'tts-1'), baseUrl: (env[`${P}_BASE_URL`] || '').replace(/\/$/, ''), apiKey: env[`${P}_API_KEY`] || env.OPENAI_API_KEY || '' };
  const provider = (env[`${P}_PROVIDER`] || (env.ANTHROPIC_API_KEY ? 'claude' : 'openai')).toLowerCase();
  const cfg = {
    provider,
    model: env[`${P}_MODEL`] || (provider === 'claude' ? 'claude-sonnet-5-5' : ''),
    baseUrl: (env[`${P}_BASE_URL`] || (provider === 'claude' ? 'https://api.anthropic.com' : '')).replace(/\/$/, ''),
    apiKey: env[`${P}_API_KEY`] || (provider === 'claude' ? env.ANTHROPIC_API_KEY : env.OPENAI_API_KEY) || '',
  };
  return cfg;
}

export function describeProviders() {
  const out = {};
  for (const r of ['parse', 'vision', 'stt', 'tts']) {
    const c = roleConfig(r);
    const speech = r === 'stt' || r === 'tts';
    out[r] = { provider: env.MOCK === '1' ? 'mock' : speech ? 'openai' : c.provider, model: c.model || (r === 'stt' ? 'whisper-1' : r === 'tts' ? 'tts-1' : ''),
      configured: env.MOCK === '1' ? true : speech ? !!(c.baseUrl && c.apiKey) : !!c.apiKey, baseUrl: speech ? c.baseUrl : undefined };
  }
  out.sovereign = isSovereign();
  return out;
}

// Sovereign mode: when SOVEREIGN_HOSTS is set (comma-separated hostnames, e.g. "ai.matanataki.org,localhost"),
// the app refuses to send any text, image or audio to a host that is not on the list.
export function isSovereign() { return !!(env.SOVEREIGN_HOSTS || '').trim(); }
export function assertAllowed(url) {
  if (!isSovereign()) return;
  const allowed = env.SOVEREIGN_HOSTS.split(',').map(h => h.trim().toLowerCase()).filter(Boolean);
  const host = new URL(url).hostname.toLowerCase();
  if (!allowed.includes(host)) throw new Error(`Blocked: ${host} is outside the allowed Matanataki platform (SOVEREIGN_HOSTS). Nothing was sent.`);
}

async function postJson(url, headers, body) {
  assertAllowed(url);
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`Model API ${res.status}: ${text.slice(0, 400)}`);
  return JSON.parse(text);
}

// images: [{ mime, base64 }]
async function callModel(role, { system, user, images = [], maxTokens = 1500 }) {
  const c = roleConfig(role);
  if (!c.apiKey) throw new Error(`No API key configured for the ${role} model. See .env.example.`);
  if (!c.model) throw new Error(`No model set for ${role}. Set ${role.toUpperCase()}_MODEL.`);
  if (c.provider === 'claude') {
    const content = [
      ...images.map(i => ({ type: 'image', source: { type: 'base64', media_type: i.mime, data: i.base64 } })),
      { type: 'text', text: user },
    ];
    const r = await postJson(`${c.baseUrl}/v1/messages`, { 'x-api-key': c.apiKey, 'anthropic-version': '2023-06-01' },
      { model: c.model, max_tokens: maxTokens, system, messages: [{ role: 'user', content }] });
    return r.content.filter(b => b.type === 'text').map(b => b.text).join('');
  }
  // OpenAI-compatible chat completions
  const content = [
    ...images.map(i => ({ type: 'image_url', image_url: { url: `data:${i.mime};base64,${i.base64}` } })),
    { type: 'text', text: user },
  ];
  const r = await postJson(`${c.baseUrl}/chat/completions`, { authorization: `Bearer ${c.apiKey}` },
    { model: c.model, max_tokens: maxTokens, temperature: 0, messages: [{ role: 'system', content: system }, { role: 'user', content }] });
  return r.choices?.[0]?.message?.content || '';
}

// Open models often wrap JSON in prose or ```fences. Pull out the first balanced object.
export function extractJson(text) {
  const t = String(text).replace(/```json|```/gi, '');
  const start = t.indexOf('{');
  if (start < 0) throw new Error('Model returned no JSON');
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < t.length; i++) {
    const ch = t[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return JSON.parse(t.slice(start, i + 1));
  }
  throw new Error('Model returned incomplete JSON');
}

const PARSE_SYSTEM = (ctx) => `You turn a short spoken or typed note into structured records for the Matanataki Pte Ltd (MPL) timesheet and expense workbook.
Today is ${ctx.today} (${ctx.weekday}). Currency is FJD. Employee: ${ctx.employee}. Spoken language: ${ctx.langName}.
Return ONLY a JSON object: {"actions":[...],"questions":[...]} with no prose.
The note may be in English, Fijian (Vakaviti), Fiji Hindi or Rotuman, or a mix of them. Always write field values in English.
Speech in Fiji varies a lot, so read it generously: Fijian may be standard (Bauan) or a regional dialect (western, Nadroga, Lau, Vanua Levu and others) and often mixes in English words; Fiji Hindi (Fiji Baat) differs from standard Hindi, borrows English and Fijian words, and may be written in Devanagari or Latin letters; Rotuman may appear too. The text came from speech recognition, so expect mis-heard words: use the context (amounts, shops, days, what was bought) to recover the meaning. Never guess an amount, date or name you are not sure of: leave it null and ask a question instead.
If the spoken language is "All four", write each readback in the language the person actually used. Each action also has "readback": one short, plain sentence that reads the record back to the speaker in ${ctx.langName} (amounts and dates spoken in full, e.g. \"fifty-eight dollars twenty cents\"), ending with a question that can be answered yes or no. If you cannot write it accurately in ${ctx.langName}, write it in English.

Each action has "kind" and fields:
- "petty_cash_out": MPL float money spent. Fields: date, party, description, category, amount (total incl VAT), vat_charged ("Y"/"N"/null), receipt_no, notes.
- "petty_cash_in": cash received into the float. Fields: date, party, description, amount.
- "reimbursement": the employee paid with their own money and MPL repays. Fields: date, party, description, category, paid_with, amount, vat_charged, receipt_no, notes.
- "event": a calendar entry. Fields: date, start, end (24h HH:MM, 15-minute steps), title, category, done ("Y"/"N"/null), actual_start, actual_end, notes.
- "rock_update": quarterly Rock change. Fields: rock (number or words from its title), status, notes.

Rules: dates are YYYY-MM-DD; resolve "yesterday", "Monday", etc. relative to today (a bare weekday means the most recent past one unless the note says next/this coming). Amounts are numbers. Use null for anything not stated; never invent amounts, receipt numbers or times.
Money default: if the person says "I paid", "my own", "out of pocket" or names a personal card/cash, use reimbursement; if they say "petty cash", "from the float", or "the cash box", use petty_cash_out; if unclear, use reimbursement and add a question.
category must be one of: ${ctx.expenseCategories.join(' | ')} (for money) or ${ctx.calendarCategories.join(' | ')} (for events). paid_with must be one of: Personal card | Personal cash | Personal bank transfer ("cash" means Personal cash; "card", "EFTPOS", "Visa" mean Personal card). Always set category when the note says what the money was for. status must be one of: Not started | On track | Off track | Done.
Current Rocks: ${ctx.rocks.map((r, i) => `${i + 1}. ${r.title}`).join('; ') || 'none'}.
Put anything you could not determine, or that needs confirming, in "questions" as short strings.`;

export async function parseNote(text, ctx) {
  if (env.MOCK === '1') return mockParse(text, ctx);
  const raw = await callModel('parse', { system: PARSE_SYSTEM(ctx), user: text });
  const j = extractJson(raw);
  return { actions: Array.isArray(j.actions) ? j.actions : [], questions: Array.isArray(j.questions) ? j.questions : [] };
}

const VISION_SYSTEM = (cats) => `You read photographed or scanned receipts and tax invoices and assess whether they look genuine. Most are from Fiji (FJD), but people also travel, for example to New Zealand (NZD): never assume the country.
You may get several images. They are parts of ONE receipt, in order from top to bottom (several photos of a long receipt, or strips cut from one tall photo). Neighbouring parts overlap: merge them into one receipt and never count an overlapping line twice.
Return ONLY a JSON object with these keys (null when not visible; never guess digits):
vendor, vendor_address (as printed, including the suburb, town and country), vendor_phone, country (the country the shop is in, from the address, phone number or tax number; null if none of these shows it), date (YYYY-MM-DD; receipts in Fiji, New Zealand and Australia print the DAY FIRST, so 03/12/26 or 03-12-2026 is 3 December 2026, never 12 March), time (HH:MM, 24h), receipt_no, cashier, currency (exactly as printed, e.g. "NZ$", "FJD", "F$"; null if only "$" is printed), total (number, grand total paid), subtotal, discount (number), vat_amount (number or null: the VAT/Tax total exactly as printed on the receipt, usually on a line near the total such as "VAT 12.5%", "Tax" or "incl. VAT". Copy it, never calculate it. If overlapping parts show the same VAT line twice it is one line), taxable_amount (number: the amount VAT applies to, if printed, e.g. "Taxable" or "VATable"), zero_rated_amount (number: total of zero-rated or exempt items, if printed or marked), vat_rate_percent, vat_charged ("Y" if VAT/tax is shown or a TIN/VAT number is printed as a tax invoice, else "N"), tin (supplier TIN or VAT registration number as printed),
payment_method (one of "cash", "card", "eftpos", "bank transfer", "mobile money", "cheque", or null; look for words such as CASH, TENDERED, CHANGE, EFTPOS, VISA, MASTERCARD, M-PAiSA, MyCash), card_last4, amount_tendered (number), change_given (number),
line_items (array of {description, qty, unit_price, amount}), item_count, suggested_category (exactly one of: ${cats.join(' | ')}), legibility ("good"|"fair"|"poor"), parts_missing (bool: true if the top, bottom or middle of the receipt seems cut off),
authenticity: {looks_like_photo_of_paper ("yes"/"no"/"unclear"), looks_like_screenshot (bool), signs_of_editing (array of short strings: mismatched fonts, misaligned digits, blur around numbers, inconsistent totals), totals_consistent (bool: do line items, discount, VAT and total add up), notes}.
Read numbers exactly as printed. If this is not a receipt, return {"error":"not a receipt"}.`;

export async function readReceipt(images, hint, cats = [], today = '') {
  const list = Array.isArray(images) ? images : [images];
  if (env.MOCK === '1') return mockReceipt(hint, list.length, today);
  // V0.21.1: the day it is today, so a day-first date is read the right way round (a receipt is almost never dated after today)
  const user = (list.length > 1 ? `Extract this receipt. It is in ${list.length} parts, top to bottom.` : 'Extract this receipt.') + (today ? ` Today is ${today}.` : '');
  // Long receipts have many lines: allow enough room for the whole answer (a cut-off answer used to fail as "incomplete JSON").
  const raw = await callModel('vision', { system: VISION_SYSTEM(cats), user, images: list, maxTokens: 6000 });
  return extractJson(raw);
}

// ---------- V0.12: notes into action items ----------
// A note ("the fridge is leaking again, and order more ice") becomes one or more short to-do items, each with a category SaDina picks.
// "same_as" points at an open item that is about the same thing, so similar notes are grouped and the list stays short.
const ACTIONS_SYSTEM = (ctx) => `You turn a staff member's note into short action items for their to-do list. The note may be in English, Fijian (Vakaviti, any dialect), Fiji Hindi or Rotuman, or a mix.
Return ONLY JSON: {"items":[{"text":"...","category":"...","same_as":null}]}
- text: one short action in plain English, starting with a verb where it makes sense ("Fix the cafe fridge"). Keep names, places, amounts and dates exactly as said. Never invent details.
- category: a short everyday heading you choose, such as Maintenance, Stock and ordering, Money, Cleaning, Customers, Staff, Bookings, Admin. Reuse one of these existing categories when it fits: ${ctx.categories.join(', ') || 'none yet'}.
- same_as: if the item is about the same thing as one of the person's open items below, that item's id; otherwise null.
- A note with nothing to do (just information) still becomes one item that records it.
Open items: ${ctx.open.map(o => `[${o.id}] ${o.text}`).join(' | ') || 'none'}`;
export async function extractActions(text, ctx) {
  if (env.MOCK === '1') return mockActions(text, ctx);
  const raw = await callModel('parse', { system: ACTIONS_SYSTEM(ctx), user: text, maxTokens: 1200 });
  const j = extractJson(raw);
  return (Array.isArray(j.items) ? j.items : []).filter(i => i && typeof i.text === 'string' && i.text.trim()).slice(0, 12)
    .map(i => ({ text: i.text.trim().slice(0, 300), category: String(i.category || 'General').trim().slice(0, 40) || 'General', same_as: i.same_as || null }));
}
// Similar items without the AI: they share a meaningful word ("fix the fridge" and "fridge is leaking again" share "fridge").
const GENERIC = new Set('fix check make need needs call buy get clean order tell ask send pay sort find give take bring put see look help work about again still more some this that with from have will must should please today tomorrow yesterday week there their they them then than what when where which while also just very really going done the and for are was were been being into onto over under'.split(' '));
export const keyWords = (t) => new Set(String(t).toLowerCase().replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).map(w => w.replace(/(ing|ed|es|s)$/, '')).filter(w => w.length >= 4 && !GENERIC.has(w)));
export function similarTo(text, open) { const k = keyWords(text); return open.find(o => [...keyWords(o.text)].some(w => k.has(w))) || null; }
function mockActions(text, ctx) {
  const parts = String(text).split(/\s*(?:[.;\n]|,? and then |,? and also | and )\s*/i).map(p => p.trim()).filter(p => p.length > 2);
  const cat = (p) => /fix|repair|leak|broke|fridge|light|pump|roof|door/i.test(p) ? 'Maintenance' : /order|stock|ice|buy|deliver|supplies/i.test(p) ? 'Stock and ordering'
    : /\$|pay|cash|invoice|bank|money/i.test(p) ? 'Money' : /clean|wash|sweep/i.test(p) ? 'Cleaning' : /call|meet|tell|ask|staff|roster/i.test(p) ? 'Staff' : 'General';
  return (parts.length ? parts : [text]).slice(0, 12).map(p => ({ text: p.charAt(0).toUpperCase() + p.slice(1), category: cat(p), same_as: null }));
}

// ---------- mock mode (offline test harness, not for real use) ----------
function mockParse(text, ctx) {
  const t = text.split('\n')[0].toLowerCase();   // ignore the context line added when filling a draft
  const actions = [];
  const m = t.match(/\$?(\d+(?:\.\d{1,2})?)/);
  const cat = /fuel|petrol|diesel|taxi|bus/.test(t) ? ctx.expenseCategories.find(c => /fuel/i.test(c)) : /lunch|food|meal|tea|coffee/.test(t) ? ctx.expenseCategories.find(c => /meal/i.test(c)) : null;
  const pw = /cash/.test(t) ? 'Personal cash' : /card|eftpos/.test(t) ? 'Personal card' : /transfer/.test(t) ? 'Personal bank transfer' : null;
  const filling = /This adds to an existing record/.test(text);
  if ((/paid|bought|fuel|petty|receipt/.test(t) && m) || (filling && (cat || pw || /petty|float/.test(t)))) {
    actions.push({ kind: /petty|float/.test(t) ? 'petty_cash_out' : 'reimbursement', date: filling ? null : ctx.today, party: filling ? null : 'Mock vendor', description: filling ? null : text.slice(0, 60),
      category: cat || (filling ? null : ctx.expenseCategories[0]), paid_with: pw, amount: filling || !m ? null : Number(m[1]), vat_charged: null, receipt_no: null, notes: null });
  } else if (/meeting|call|block|work/.test(t)) {
    actions.push({ kind: 'event', date: ctx.today, start: '09:00', end: '10:00', title: text.slice(0, 50), category: ctx.calendarCategories[0], done: null });
  }
  return { actions, questions: ['(mock mode) Replace with a real model for accurate parsing.'] };
}
function mockReceipt(hint, parts = 1, today = '') {
  const total = hint && 'amount' in hint ? hint.amount : 58.2;
  return { vendor: hint?.party || 'Mock Fuel Station', vendor_address: hint?.address || 'Main St, Savusavu', vendor_phone: null, country: null, date: hint?.date || today || new Date().toISOString().slice(0, 10), time: '09:42', receipt_no: hint?.receipt_no || 'F-89912', cashier: null, currency: hint && 'currency' in hint ? hint.currency : 'FJD',
    total, subtotal: null, discount: null, vat_amount: total == null ? null : Math.round(total * 0.125 / 1.125 * 100) / 100, vat_rate_percent: 12.5, vat_charged: 'Y', tin: '50-12345-0-6',
    payment_method: hint && 'payment_method' in hint ? hint.payment_method : 'cash', card_last4: null, amount_tendered: null, change_given: null,
    line_items: [{ description: 'Unleaded', qty: 1, unit_price: total, amount: total }].filter(() => total != null), item_count: 1, suggested_category: 'Fuel & transport', legibility: 'good', parts_missing: false, parts_read: parts,
    authenticity: { looks_like_photo_of_paper: 'yes', looks_like_screenshot: false, signs_of_editing: [], totals_consistent: true, notes: 'mock' } };
}

// ---------- speech ----------
// Speech-to-text and text-to-speech use the OpenAI-compatible audio endpoints, which Whisper-class models
// served by vLLM, faster-whisper-server, LocalAI and similar all offer. Point STT_BASE_URL at the Matanataki platform.
// ISO code sent to the recogniser. V0.12: Whisper (on the Mac, or OpenAI's) has no Fijian or Rotuman, and refuses an unknown code,
// so for Vakaviti, Rotuman and "All four" no code is sent and Whisper works the language out itself, helped by the word hints below.
// A model that does know Fijian can be given a code with STT_FJ_CODE (for example STT_FJ_CODE=fj).
const LANG_CODE = { en: 'en', hif: 'hi', ...(env.STT_FJ_CODE ? { fj: env.STT_FJ_CODE } : {}) };
// V1.1: words the recogniser should expect, so it hears Fijian and Fiji Hindi money talk, days and places better across dialects and accents.
// Override any of them in .env with STT_HINTS_EN, STT_HINTS_FJ, STT_HINTS_HIF, STT_HINTS_RTM.
const STT_HINTS = {
  en: 'Bula. Paid fifty-eight dollars twenty cash at RB Patel for fuel. Receipt, EFTPOS, M-PAiSA, petty cash, reimbursement, Savusavu, Labasa, Suva, Nadi, Lautoka.',
  fj: 'Bula vinaka. Au a saumi lima sagavulu dola ena kakana. Dola, sede, ilavo, ilavo lailai, risiti, saumi, volivoli. Moniti, Tusiti, Vukelulu, Lotulevu, Vakaraubuka, Vakarauwai, Sigatabu. Suva, Savusavu, Labasa, Nadi, Lautoka, RB Patel, M-PAiSA.',
  hif: 'Namaste. Aaj ham market se bees dollar ka saman kharida, cash diya. Dollar, cent, paisa, receipt, kharcha, dukaan, petty cash. Somvaar, Mangalvaar, Budhvaar, Guruvaar, Shukravaar, Shanivaar, Itvaar. Suva, Labasa, Nadi, Lautoka, Ba, RB Patel, M-PAiSA.',
  rtm: "Noa'ia. Rotuma, Ahau, Motusa, dollar, cent, receipt, Suva, Savusavu.",
};
const hintsFor = (lang) => lang === 'all' ? [STT_HINTS.en, STT_HINTS.fj, STT_HINTS.hif].join(' ') : env[`STT_HINTS_${String(lang).toUpperCase()}`] || STT_HINTS[lang] || STT_HINTS.en;
// A transcript this short or with almost no letters usually means the recogniser was forced into the wrong language.
export const looksWrong = (t) => !t || t.trim().split(/\s+/).length < 2 || (t.replace(/[^\p{L}]/gu, '').length < t.length * 0.4);
// V0.12: opts.names = the names of the people and organisations in SaDina, added to the hints so names come out spelt right.
export async function transcribe({ buffer, mime, filename }, lang, mockTranscript, opts = {}) {
  if (env.MOCK === '1') return { text: mockTranscript || '', language: lang };
  const c = roleConfig('stt');
  if (!c.baseUrl || !c.apiKey) throw new Error('Speech recognition is not configured. Set STT_BASE_URL and STT_API_KEY (see .env.example).');
  const url = `${c.baseUrl}/audio/transcriptions`; assertAllowed(url);
  if (!buffer || buffer.length < 1000) return { text: '', language: lang, empty: true };   // V0.12.1: nothing was recorded
  const wav = await toWav(buffer, mime);
  const once = async (withLang, withHints = true) => {
    const fd = new FormData();
    if (wav) fd.append('file', new Blob([wav], { type: 'audio/wav' }), 'note.wav');
    else fd.append('file', new Blob([buffer], { type: mime || 'audio/webm' }), filename || `note.${AUDIO_EXT[String(mime).split(';')[0]] || 'webm'}`);
    fd.append('model', c.model);
    if (withLang && LANG_CODE[lang] && env.STT_SEND_LANGUAGE !== '0') fd.append('language', LANG_CODE[lang]);
    // V0.12: a SHORT hint only. A long word list made Whisper on the Mac loop forever on phone recordings (it never answered).
    // Names first (they are what Whisper gets wrong), then a few common words; at most STT_PROMPT_MAX characters (default 180).
    // V0.20.1: a yes-or-no answer gets its own short hint ("Yes, it is correct. No, it is not."), so a full sentence is heard as one
    if (withHints && env.STT_SEND_HINTS !== '0') fd.append('prompt', (opts.prompt || [...(opts.names || []).slice(0, 12), hintsFor(lang)].join(', ')).slice(0, Number(env.STT_PROMPT_MAX) || 180));
    // V0.12: never wait forever. After STT_TIMEOUT seconds (default 60) give up on this try.
    const res = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${c.apiKey}` }, body: fd, signal: AbortSignal.timeout((Number(env.STT_TIMEOUT) || 60) * 1000) })
      .catch(e => { throw new Error(e.name === 'TimeoutError' ? 'Speech recognition took too long.' : `Speech recognition could not be reached (${e.message}). Is Whisper running?`); });
    if (!res.ok) throw new Error(`Speech recognition ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const j = await res.json(); return { text: (j.text || '').trim(), language: j.language || lang };
  };
  // V1.1: first try in the chosen language; if that comes back empty or garbled (a different dialect, or the person switched
  // language), listen again and let the recogniser detect the language itself. Keep whichever transcript is longer.
  // V0.12: if the first try fails or times out, try once more with no hints (the plain request that always works).
  if (opts.quick) return once(true, false);   // V0.12.2: words so far, while the person is still talking: one quick try
  let first;
  try { first = await once(true); } catch (e) { if (/could not be reached/.test(e.message)) throw e; first = await once(false, false); }
  if (!LANG_CODE[lang] || !looksWrong(first.text)) return first;
  const second = await once(false);
  return second.text.length > first.text.length ? { ...second, retried: true } : first;
}

// Returns { buffer, mime } or null when no TTS is configured (the phone then uses its own on-device voice).
// Voices (V0.13.2; names in V0.14): April and James (US), Jennifer and David (UK), chosen on each phone. With Kokoro on the Mac
// (TTS_MODEL=kokoro): af_heart, am_michael, bf_emma, bm_lewis; Hindi hf_alpha / hm_omega. Any of them can be changed in .env
// (TTS_VOICE_US_F=..., TTS_VOICE_UK_M=..., TTS_VOICE_HI_M=...).
// Other services (OpenAI): TTS_VOICE, or shimmer / onyx.
// V0.14: David (UK) is bm_lewis (bm_george did not sound British enough), and every Kokoro request says which accent to use (lang_code:
// a = American, b = British, h = Hindi, from the voice's first letter); without it the British voices can be read with American sounds.
const KOKORO = { us_f: 'af_heart', us_m: 'am_michael', uk_f: 'bf_emma', uk_m: 'bm_lewis', hi_f: 'hf_alpha', hi_m: 'hm_omega' };   // V0.14: hi_f is Priya, hi_m is Ravi
// V0.20.5 (review 0.20.4, SaDina on Railway with OpenAI's voices): each name keeps its own voice. April nova, James echo, Joanna shimmer,
// David fable (the most British), Priya coral, Ravi onyx. TTS_VOICE no longer makes them all one voice on OpenAI.
// With TTS_MODEL=gpt-4o-mini-tts each voice also gets its accent (American, British, Indian) and Fijian words said the Fijian way;
// tts-1 has no accents, so there they differ by voice only.
const OPENAI = { us_f: 'nova', us_m: 'echo', uk_f: 'shimmer', uk_m: 'fable', hi_f: 'coral', hi_m: 'onyx' };
const ACCENT = { us: 'a friendly, clear American accent', uk: 'a warm, clear British accent', hi: 'a warm Indian accent, as spoken in Fiji; read Hindi words the Hindi way' };
const isOpenAi = (c) => /api\.openai\.com/i.test(c.baseUrl || '');
export const voiceSlot = (choice, lang) => { const key = /^(us|uk|hi)_(f|m)$/.test(choice || '') ? choice : 'us_f'; return lang === 'hif' ? `hi_${key.slice(3)}` : key; };
export function voiceFor(choice, lang) {
  const c = roleConfig('tts'), slot = voiceSlot(choice, lang), g = slot.slice(3);
  const set = env[`TTS_VOICE_${slot.toUpperCase()}`];
  if (set !== undefined) return set || null;
  if (/kokoro/i.test(c.model || '')) return KOKORO[slot] || null;
  if (isOpenAi(c)) return OPENAI[slot];
  return env[`TTS_VOICE_${String(lang || 'en').toUpperCase()}`] || env.TTS_VOICE || (g === 'm' ? 'onyx' : 'shimmer');
}
// V0.14: say Fijian words the Fijian way. The screen still shows "Bula"; only the spoken words are spelled to sound right.
export const sayLike = (t) => String(t).replace(/\bbula\b/gi, (w) => (w[0] === 'B' ? 'Boolah' : 'boolah'));
// V0.14: Priya and Ravi are Kokoro's Hindi voices. Hindi words are read the Hindi way (h); English words with them are read with
// British sounds (b), so Priya and Ravi can say the English prompts too, with their own voice.
const kokoroLang = (voice, lang) => (voice[0] === 'h' ? (lang === 'hif' ? 'h' : 'b') : voice[0]);
export async function speak(text, lang, choice) {
  text = sayLike(text);
  if (env.MOCK === '1') return null;
  const c = roleConfig('tts');
  if (!c.baseUrl || !c.apiKey) return null;
  const voice = voiceFor(choice, lang); if (!voice) return null;   // no such voice on this service: the phone speaks
  const url = `${c.baseUrl}/audio/speech`; assertAllowed(url);
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${c.apiKey}` },
    body: JSON.stringify({ model: c.model, input: text, voice, response_format: 'mp3', ...(/kokoro/i.test(c.model || '') && /^[abh][fm]_/.test(voice) ? { lang_code: kokoroLang(voice, lang) } : {}),
      ...(/gpt-4o.*tts/i.test(c.model || '') ? { instructions: `Speak with ${ACCENT[voiceSlot(choice, lang).slice(0, 2)]}. Calm, kind and unhurried, for workers in Fiji. Say Fijian words (Bula, Vinaka, Io, Sega) the Fijian way.` } : {}) }), signal: AbortSignal.timeout((Number(env.TTS_TIMEOUT) || 30) * 1000) });
  if (!res.ok) throw new Error(`Text-to-speech ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return { buffer: Buffer.from(await res.arrayBuffer()), mime: 'audio/mpeg' };
}

// V0.14: which language a short spoken answer names ("English", "Vakaviti", "Hindi"), for "Send in Vakaviti or English?".
// "Vakavalagi" is Fijian for English; "Angrezi" is Hindi for English.
export function langIntent(text) {
  const t = ` ${String(text || '').toLowerCase().replace(/[^\p{L}\s]/gu, ' ')} `;
  if (/\s(english|inglish|engrish|vakavalagi|valagi|angrezi|angreji)\s/.test(t)) return 'en';
  if (/\s(vakaviti|viti|fijian|fiji|itaukei|i taukei)\s/.test(t)) return 'fj';
  if (/\s(hindi|hindustani|fiji baat|baat)\s/.test(t)) return 'hif';
  if (/\s(rotuman|rotuma)\s/.test(t)) return 'rtm';
  return null;
}
const TRANSLATE_SYSTEM = (from, to) => `You translate short workplace chat messages in Fiji from ${from} into ${to}. The text came from speech recognition, so some words may be mis-heard: use the context. Fijian may be standard or a regional dialect and may mix in English; Fiji Hindi (Fiji Baat) differs from standard Hindi. Keep names, places, amounts, times and dates exactly as said. Keep it short and natural, like a text message. If a part cannot be understood, keep that part as it was said rather than guessing. Reply with the translation only, no notes or quotes.`;
export async function translate(text, from, to) {
  if (env.MOCK === '1') return `[${to}] ${text}`;
  const out = (await callModel('parse', { system: TRANSLATE_SYSTEM(from, to), user: text, maxTokens: 800 })).trim().replace(/^["“]|["”]$/g, '');
  if (!out) throw new Error('No translation came back');
  return out;
}

// Yes/no from a short spoken reply, with Fijian and Hindi words. Words to be confirmed with the actual users.
// V0.20.1 (review 0.20): a whole sentence counts, "Yes, it is correct", "That's right", "Io, sa dina", "Haan, sahi hai", "Yes, no problem".
// A yes that is turned round ("that's not right", "it is not correct", "sega ni dina") is a no; it used to be a yes, because "right"
// and "correct" were found. Yes and no together ("no, it is correct") is unclear, so SaDina asks again rather than guess.
const YES = ['yes', 'yeah', 'yea', 'yep', 'yup', 'ya', 'yah', 'correct', 'right', 'ok', 'okay', 'okey', 'alright', 'sure', 'true', 'exactly', 'perfect', 'fine', 'good',
  'absolutely', 'definitely', 'confirm', 'confirmed', 'agreed', 'save', 'io', 'ioo', 'iyo', 'vinaka', 'dina', 'donu', 'haan', 'han', 'ha', 'haa', 'haanji', 'ji', 'theek', 'thik', 'sahi', 'bilkul', 'accha', 'acha', 'achha'];
const NO = ['no', 'nope', 'nah', 'wrong', 'incorrect', 'cancel', 'sega', 'segai', 'nahi', 'nahin', 'galat', 'NEG'];
export function replyIntent(text) {
  let t = ` ${String(text || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[^\p{L}'\s]/gu, ' ').replace(/\s+/g, ' ')} `;
  // agreeing, even with a "no" in it: "no problem", "no worries", "sega na leqa" (no problem), "koi baat nahi" (never mind)
  t = t.replace(/\b(?:no|not a) (?:problem|problems|worries|worry|dramas|probs)\b|\bsega (?:na|ni) leqa\b|\bkoi (?:baat )?nahi?n?\b|\bwhy not\b|\ball right\b/g, ' ok ');
  // a yes turned round is a no
  t = t.replace(/\b(?:not|isn't|isnt|is not|it's not|its not|that's not|thats not|was not|wasn't|ain't|never|don't|do not|doesn't)\s+(?:quite\s+|really\s+|exactly\s+|very\s+|all\s+|so\s+)?(?:correct|right|ok|okay|good|true|fine|it|that|sure|save|think so)\b/g, ' NEG ')
    .replace(/\bsega (?:ni |e )?(?:dina|donu|vinaka)\b|\bsahi nahi?n?\b|\b(?:theek|thik) nahi?n?\b/g, ' NEG ')
    .replace(/\b(?:not|don't|dont|do not)\b/g, ' NEG ');
  const words = t.split(/\s+/).filter(Boolean);
  const y = words.some(w => YES.includes(w)), n = words.some(w => NO.includes(w));
  return y && !n ? 'yes' : n && !y ? 'no' : 'unclear';
}

// V0.20.1: where the person worked, when the quick reader (lib/place.js) did not find it. null when it was not said.
export async function placeFromModel(text) {
  if (env.MOCK === '1') return null;
  try {
    const raw = await callModel('parse', { system: 'A worker in Fiji described their shift (speech recognition, may be mis-heard; English, Fijian or Fiji Hindi). Return JSON only: {"place": "..."} with where they worked (a room, area, shop, site, farm or town), short and as they said it, or {"place": null} if they did not say where. Never guess.', user: String(text).slice(0, 1000), maxTokens: 60 });
    const p = extractJson(raw)?.place; return typeof p === 'string' && p.trim() && p.trim().length <= 60 ? p.trim() : null;
  } catch { return null; }
}

// V0.15: "Say or type" on the Daily report. The model turns what the manager said into rows for the report's sheets.
// Nothing is saved from here: the app shows the rows and the manager taps Save.
const DAILY_SYSTEM = (menu, cats, types) => `You help a cafe manager in Fiji fill in the daily report. From what they said (speech recognition, may be mis-heard; English, Fijian or Fiji Hindi), return JSON only:
{"cashup":{"opened":"HH:MM","closed":"HH:MM","cash":n,"card":n,"mobile":n,"account":n,"other":n,"float":n,"counted":n,"countedBy":"","weather":"","comments":""},
 "kitchen":[{"item":"","made":n,"sold":n,"notes":""}],
 "expenses":[{"paidTo":"","what":"","category":"","receiptNo":"","paidFrom":"Till cash|Petty cash|Bank transfer|Card|Paid on account","amount":n,"notes":""}],
 "complaints":[{"time":"HH:MM","guest":"","type":"","text":"","resolved":"Y|N","action":""}],
 "accidents":[{"time":"HH:MM","person":"","who":"Staff|Guest|Other","where":"","what":"","firstAid":"Y|N","action":""}]}
Leave out anything not said (no guessing, no zeros for things not mentioned). Amounts are Fiji dollars. "card" is EFTPOS; "mobile" is M-PAiSA or MyCash; "counted" is the cash counted in the till at close; "float" is the opening float.
Menu items (use these names when they match): ${menu.join(', ')}. Expense categories: ${cats.join(', ')}. Complaint types: ${types.join(', ')}.`;
export async function readDaily(text, setup) {
  if (env.MOCK === '1') return {};
  const raw = await callModel('parse', { system: DAILY_SYSTEM(setup.menu.map(m => m.item), setup.expenseCategories, setup.complaintTypes), user: text, maxTokens: 1500 });
  const m = /\{[\s\S]*\}/.exec(raw || ''); if (!m) return {};
  try { return JSON.parse(m[0]); } catch { return {}; }
}
