// V0.20.1 (review 0.20): "Tell me about your shift." Where the person worked, from what they said:
// "I was in the kitchen making the bread" -> Kitchen; "worked at the Nadi shop, stocking shelves" -> Nadi shop;
// "front of house all day" -> Front of house. Returns null when no place is clear, so SaDina asks "Where were you working?".
// A quick reader, no model: times and parts of the day ("at 4", "in the morning", "on Monday", "on my break") are never a place.
const NOT_PLACE = /^(?:\d|work|the moment|all|least|first|last|lunch|break|my break|time|night|morning|afternoon|evening|weekend|the end|end|a meeting|meetings?|the start|start|once|my own|own|it|that|this|them|him|her|between|about|around|least|half|the same time|same time|today|tomorrow|yesterday|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:the\s+)?(?:morning|afternoon|evening)|time|charge|a hurry|hand|order|stock|place|general|full|total|first|bed)\b/i;
const SPOT = ['kitchen', 'bar', 'front of house', 'back of house', 'counter', 'till', 'register', 'reception', 'office', 'store room', 'storeroom', 'store', 'shop', 'warehouse', 'farm', 'garden', 'nursery',
  'cafe', 'café', 'restaurant', 'bakery', 'dining room', 'floor', 'deck', 'pool', 'beach', 'boat', 'wharf', 'site', 'yard', 'workshop', 'garage', 'laundry', 'packhouse', 'pack house', 'field', 'plantation',
  'market', 'stall', 'van', 'truck', 'car park', 'gate', 'door', 'drive thru', 'drive-through', 'school', 'church', 'village', 'home', 'factory', 'mill', 'depot', 'branch', 'head office'];
const tidy = (s) => { s = s.replace(/^(?:the|a|an|our|my)\s+/i, '').replace(/[\s,.;:!?-]+$/, '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : null; };
const STOP = '(?=\\s*(?:,|\\.|;|!|\\?|$|\\band\\b|\\bdoing\\b|\\bmaking\\b|\\bwith\\b|\\bfrom\\b|\\bfor\\b|\\btill\\b|\\buntil\\b|\\bto\\b|\\bthen\\b|\\bwhere\\b|\\bwhich\\b|\\bwho\\b|\\ball day\\b|\\btoday\\b|\\bthis\\b|\\bon\\b|\\bat\\b|\\bin\\b|\\bhelping\\b|\\bcleaning\\b|\\bserving\\b|\\bcooking\\b|\\bworking\\b|\\bstocking\\b|\\bpacking\\b|\\bpicking\\b|\\bwashing\\b|\\bdoing\\b|\\bbecause\\b|\\bbut\\b|\\bso\\b|\\bwhile\\b|\\b\\p{L}+ing\\b))';
export function readPlace(text) {
  const t = String(text || '').replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim(); if (!t) return null;
  // "I was in the kitchen", "worked at the Nadi shop", "on the farm", "out at the wharf", "over at Lautoka"
  const re = new RegExp(`\\b(?:at|in|on|inside|out at|over at|down at|up at)\\s+((?:the\\s+|our\\s+|a\\s+)?[\\p{L}'’&-]+(?:\\s+(?!(?:and|with|from|for|till|until|to|then|all|today|this|on|at|in|because|but|so|while)\\b|\\p{L}+ing\\b)[\\p{L}'’&-]+){0,3})${STOP}`, 'giu');
  for (const m of t.matchAll(re)) {
    const raw = m[1].trim(), bare = raw.replace(/^(?:the|our|a)\s+/i, '');
    if (!bare || /^(?:the|our|a|an|my)$/i.test(bare) || NOT_PLACE.test(bare) || /^(?:the\s+)?(?:morning|afternoon|evening|night|weekend|end|start|middle)\b/i.test(raw)) continue;
    return tidy(raw);
  }
  // no "at" or "in": a known kind of place said on its own ("front of house all day", "kitchen, prep for lunch")
  const low = t.toLowerCase();
  for (const s of [...SPOT].sort((a, b) => b.length - a.length)) if (new RegExp(`(?:^|[^\\p{L}])${s.replace(/[-]/g, '[- ]?')}(?:$|[^\\p{L}])`, 'u').test(low)) return tidy(s);
  return null;
}
// The answer to "Where were you working?": the place, or (said without "at" or "in", like "the kitchen") the words themselves.
export function placeFromAnswer(text) {
  const t = String(text || '').trim(); if (!t) return null;
  if (/\b(?:don'?t know|do not know|not sure|no idea|nowhere|skip|never mind|nothing|sega|nahi|no|nope)\b/i.test(t) && !/\b(?:at|in|on)\s+\p{L}/iu.test(t)) return null;
  const p = readPlace(t); if (p) return p;
  const w = t.replace(/^(?:i was|i worked|i'?m|we were|it was|working|worked|mostly|just|um+|uh+|ah+)[\s,]+/gi, '').replace(/[.!?]+$/, '').trim();
  return w && w.split(/\s+/).length <= 6 ? tidy(w) : null;
}
// How a note is shown with its place: "Kitchen: made the bread". Not twice when the words already say it.
export const withPlace = (text, place) => (place && !String(text || '').toLowerCase().includes(String(place).toLowerCase()) ? `${place}: ${text}` : String(text || ''));
