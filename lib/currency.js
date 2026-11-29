// V0.17.3: which currency a receipt is in, worked out from where the shop is.
// A receipt that says "NZ$" or "FJD" is taken at its word. Otherwise the address, phone number, tax number and the words on it
// decide: New World Newmarket, Auckland is New Zealand dollars; a Suva address is Fiji dollars. Shop names alone never decide,
// because some shops (New World, for one) trade in both countries. When nothing makes it clear, SaDina asks.
// Converting to Fiji dollars (an exchange rate) is not done yet: each record keeps the currency it was paid in.

export const CURRENCIES = { FJD: 'Fiji dollars', NZD: 'New Zealand dollars', AUD: 'Australian dollars', USD: 'US dollars' };
export const CUR_SHORT = { FJD: 'FJ$', NZD: 'NZ$', AUD: 'A$', USD: 'US$' };
export const DEFAULT_CURRENCY = 'FJD';
export const okCurrency = (c) => (CURRENCIES[String(c || '').toUpperCase()] ? String(c).toUpperCase() : DEFAULT_CURRENCY);

// Places. Add to these lists as people travel: a match anywhere in the address (or the shop's name line) decides the country.
const PLACES = {
  NZD: ['new zealand', 'aotearoa', 'auckland', 'newmarket', 'ponsonby', 'parnell', 'remuera', 'epsom', 'mt eden', 'mount eden', 'grey lynn', 'herne bay', 'mission bay',
    'takapuna', 'albany', 'henderson', 'manukau', 'papakura', 'pukekohe', 'botany', 'howick', 'onehunga', 'mt wellington', 'sylvia park', 'st lukes', 'glen innes', 'newlands',
    'wellington', 'lower hutt', 'upper hutt', 'porirua', 'christchurch', 'hamilton', 'tauranga', 'mount maunganui', 'rotorua', 'napier', 'hastings', 'new plymouth',
    'palmerston north', 'whanganui', 'wanganui', 'nelson', 'blenheim', 'dunedin', 'queenstown', 'invercargill', 'whangarei', 'gisborne', 'timaru', 'taupo', 'wanaka', 'kerikeri'],
  FJD: ['fiji', 'suva', 'nadi', 'lautoka', 'savusavu', 'labasa', 'nausori', 'sigatoka', 'ba town', 'tavua', 'rakiraki', 'levuka', 'navua', 'pacific harbour', 'denarau',
    'taveuni', 'korolevu', 'coral coast', 'namaka', 'martintar', 'valelevu', 'nasinu', 'lami', 'votualevu', 'korovou', 'nabouwalu', 'kadavu', 'vanua levu', 'viti levu', 'mamanuca', 'yasawa'],
  AUD: ['australia', 'sydney', 'melbourne', 'brisbane', 'perth', 'adelaide', 'gold coast', 'canberra', 'cairns', 'darwin', 'hobart'],
  USD: ['united states', 'usa', 'honolulu', 'hawaii', 'los angeles', 'san francisco', 'new york'],
};
const SYMBOLS = [[/\bNZ\s?\$|\bNZD\b/i, 'NZD'], [/\bFJ\s?\$|\bFJD\b|\bF\$/i, 'FJD'], [/\bA\s?\$|\bAUD\b/i, 'AUD'], [/\bUS\s?\$|\bUSD\b/i, 'USD']];
const word = (hay, w) => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`, 'i').test(hay);

// Returns { currency, sure, why }. sure:false means "ask the person".
export function currencyFor(x = {}) {
  if (!x || x.error) return { currency: DEFAULT_CURRENCY, sure: false, why: 'not read' };
  // 1. Printed on the receipt ("NZ$", "FJD")
  const printed = String(x.currency || '').trim();
  for (const [re, c] of SYMBOLS) if (re.test(printed)) return { currency: c, sure: true, why: 'printed' };
  if (CURRENCIES[printed.toUpperCase()]) return { currency: printed.toUpperCase(), sure: true, why: 'printed' };
  // 2. The address (and the shop's name line, which often carries the suburb: "New World Newmarket")
  const where = `${x.vendor_address || ''} ${x.vendor || ''}`.toLowerCase();
  const hits = Object.entries(PLACES).filter(([, list]) => list.some(p => word(where, p))).map(([c]) => c);
  if (hits.length === 1) return { currency: hits[0], sure: true, why: 'address' };
  // 3. Phone number and tax number formats
  const phone = String(x.vendor_phone || '');
  if (/\+?\s*679\b/.test(phone)) return { currency: 'FJD', sure: true, why: 'phone' };
  if (/\+?\s*64\b|^\s*0(?:9|3|4|6|7)[\s-]?\d{3}[\s-]?\d{4}\s*$|^\s*02\d/.test(phone)) return { currency: 'NZD', sure: true, why: 'phone' };
  const all = JSON.stringify(x).toLowerCase();
  if (/\bgst\b/.test(all) && !/\bvat\b/.test(all)) return { currency: 'NZD', sure: false, why: 'gst' };   // GST is New Zealand's (and Australia's) tax; Fiji has VAT. A hint, not proof.
  // 4. The reader's own view of the country
  const country = String(x.country || '').toLowerCase();
  if (/new zealand|^nz$/.test(country)) return { currency: 'NZD', sure: true, why: 'country' };
  if (/fiji/.test(country)) return { currency: 'FJD', sure: true, why: 'country' };
  if (/australia/.test(country)) return { currency: 'AUD', sure: true, why: 'country' };
  return { currency: DEFAULT_CURRENCY, sure: false, why: 'unclear' };
}

// What SaDina says: "47 dollars 18 cents, New Zealand dollars"
export const currencyName = (c) => CURRENCIES[okCurrency(c)];
// "Fiji dollars or New Zealand dollars" from what was said
export function currencyFromWords(t) {
  const s = String(t || '').toLowerCase();
  if (/new zealand|kiwi|\bnz\b|en zed/.test(s)) return 'NZD';
  if (/fiji|fijian|\bfj\b|viti/.test(s)) return 'FJD';
  if (/australia|aussie/.test(s)) return 'AUD';
  if (/\bus\b|american|u\.s\./.test(s)) return 'USD';
  return null;
}
