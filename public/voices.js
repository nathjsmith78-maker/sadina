// SaDina's voice (V0.13.2, names in V0.14): April or James (US), Joanna or David (UK), Priya or Ravi (Hindi). Kept on each phone.
// With Kokoro running on the Mac (npm run voice), SaDina speaks with Kokoro's natural voices. Without it, or for a voice Kokoro does
// not have, the phone's own voice for that accent is used. Hindi uses a Hindi voice, a lady or a man to match.
// Fijian and Rotuman have no ready-made voice yet: they are read by the chosen English voice.
// V0.14: four voices with names, April (US) first. The Australian ones are gone (Kokoro has none, and the phone's sounded odd).
// V0.14: Jennifer is now Joanna, and two Hindi voices: Priya (a lady) and Ravi (a man). They speak Hindi in Hindi and the English prompts
// with their own voice. On a phone without Kokoro they use the phone's Indian English or Hindi voice.
export const VOICES = {
  us_f: { label: 'April (US)', lang: 'en-US', g: 'f' }, uk_f: { label: 'Joanna (UK)', lang: 'en-GB', g: 'f' },
  us_m: { label: 'James (US)', lang: 'en-US', g: 'm' }, uk_m: { label: 'David (UK)', lang: 'en-GB', g: 'm' },
  hi_f: { label: 'Priya (Hindi)', lang: 'en-IN', g: 'f' }, hi_m: { label: 'Ravi (Hindi)', lang: 'en-IN', g: 'm' },
};
const KEY = 'sadina_voice6';
export const voiceKey = () => { const k = localStorage.getItem(KEY); return VOICES[k] ? k : 'us_f'; };   // April unless this phone picked another
export const setVoiceKey = (k) => VOICES[k] && localStorage.setItem(KEY, k);

// The phone's own voices, by accent and lady or man (names from iPhone, Mac, Android Chrome and Windows).
const LADY = /rishika|aditi|priya|samantha|allison|ava|susan|zoe|nicky|joelle|serena|kate|stephanie|martha|karen|catherine|matilda|female|zira|aria|jenny|libby|sonia|maisie|natasha|hayley|lekha|kiyara|veena|swara|neerja|heera|kalpana|moira|tessa|flo|sandy|shelley|grandma/i;
const MAN = /alex|tom|aaron|fred|evan|nathan|daniel|arthur|oliver|lee|gordon|male|david|guy|ryan|william|george|thomas|james|rishi|madhur|hemant|prabhat|eddy|reed|rocko|grandpa|ralph|junior/i;
const all = () => { try { return speechSynthesis.getVoices() || []; } catch { return []; } };
function phoneVoice(lang, g) {
  const vs = all().filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang.toLowerCase()));
  const good = (v) => (/Premium/.test(v.name) ? 2 : /Enhanced|Natural|Neural/.test(v.name) ? 1 : 0);
  const want = vs.filter(v => (g === 'm' ? MAN : LADY).test(v.name) && !(g === 'm' ? LADY : MAN).test(v.name)).sort((a, b) => good(b) - good(a));
  return want[0] || vs.sort((a, b) => good(b) - good(a))[0] || null;
}
// An utterance in the chosen voice. Hindi keeps a Hindi voice (a lady or a man, as chosen).
export function utter(text, lang = 'en-GB', rate = 0.95) {
  text = String(text).replace(/\bbula\b/gi, (w) => (w[0] === 'B' ? 'Boolah' : 'boolah'));   // V0.14: "Bula" said the Fijian way
  const u = new SpeechSynthesisUtterance(text), c = VOICES[voiceKey()], hindi = /^hi/i.test(lang);
  const v = phoneVoice(hindi ? 'hi' : c.lang, c.g);
  u.lang = v?.lang || (hindi ? 'hi-IN' : c.lang); u.rate = rate; if (v) u.voice = v;
  return u;
}
// Speak through the Mac's voice service (Kokoro) when it is set up; otherwise the phone. Resolves when finished.
// V0.17 (review: read-back only worked some of the time): an iPhone only lets a page play sound it started from a tap. A read-back
// that comes after a long wait (reading a receipt) was blocked, and SaDina then said nothing at all. Now one sound player is
// unlocked by the first tap and used for everything, and if the Mac's voice still cannot play, the phone's own voice says it.
let audio = null, unlocked = false;
const SILENT = 'data:audio/mp4;base64,AAAAHGZ0eXBNNEEgAAAAAE00QSBpc29tbXA0MgAAAAhmcmVlAAAAAG1kYXQ=';
function unlock() {
  if (unlocked) return; unlocked = true;
  try { audio = audio || new Audio(); audio.src = SILENT; audio.play().catch(() => {}); } catch {}
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {}
}
if (typeof window !== 'undefined') for (const ev of ['touchend', 'click', 'keydown']) window.addEventListener(ev, unlock, { capture: true, passive: true });
// V0.17.2 (review: the screen got stuck after the tick): when one sentence was cut off by the next, the first one's "finished" was
// lost, so whatever waited for it waited for ever. Now stopping always finishes the sentence that was playing, and no sentence
// can wait longer than it could possibly take to say.
let finishCurrent = null, gen = 0;
export function stopVoice() { gen++; const f = finishCurrent; finishCurrent = null; try { audio?.pause(); speechSynthesis.cancel(); } catch {} f?.(true); }
const cache = new Map();   // the same words again (the screen prompts) play straight away
async function ttsUrl(text, lang, token) {
  const k = `${voiceKey()}|${lang}|${text}`; if (cache.has(k)) return cache.get(k);
  const r = await fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify({ text, lang, voice: voiceKey() }) });
  if (!r.ok) return null;
  const url = URL.createObjectURL(await r.blob());
  if (text.length < 200) { cache.set(k, url); if (cache.size > 40) { const [k0, u0] = cache.entries().next().value; cache.delete(k0); URL.revokeObjectURL(u0); } }
  return url;
}
function phoneSay(text, lang, rate) {
  if (!('speechSynthesis' in window)) return Promise.resolve();
  return new Promise(res => {
    const u = utter(text, lang === 'hif' ? 'hi-IN' : 'en', rate);
    const t = setTimeout(res, text.length * 90 + 1500); u.onend = u.onerror = () => { clearTimeout(t); res(); };
    try { speechSynthesis.resume(); } catch {}
    speechSynthesis.speak(u);
  });
}
export async function sayIt(text, { lang = 'en', token = '', server = true, rate = 0.95 } = {}) {
  stopVoice(); text = String(text || '').trim(); if (!text) return;
  if (server) {
    try {
      const g = gen, url = await ttsUrl(text, lang, token);
      if (g !== gen) return;   // stopped while the voice was being made
      if (url) {
        audio = audio || new Audio();
        const played = await new Promise(res => {
          let over = false; const end = (v) => { if (over) return; over = true; clearTimeout(t); audio.onended = audio.onerror = null; if (finishCurrent === end) finishCurrent = null; res(v); };
          const t = setTimeout(() => end(true), text.length * 110 + 6000);
          finishCurrent = end; audio.onended = () => end(true); audio.onerror = () => end(false);
          audio.src = url; audio.play().then(() => {}, () => end(false));
        });
        if (!cache.has(`${voiceKey()}|${lang}|${text}`)) URL.revokeObjectURL(audio.src);
        if (played) return;
      }
    } catch {}
  }
  await phoneSay(text, lang, rate);   // no Mac voice, or the phone would not play it: the phone's own voice says it
}
export const voicesReady = () => new Promise(res => { if (all().length) return res(); try { speechSynthesis.addEventListener('voiceschanged', () => res(), { once: true }); } catch { res(); } setTimeout(res, 1500); });
