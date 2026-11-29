// V3 sunflower SD badge (from Jodi's design): rust centre with yellow SD, yellow petals on burnt henna,
// and a triangle border. The petals and border sit in their own group so the spinner can turn them.
const C = { clay: '#C25A3C', sun: '#FFE21A', henna: '#7E392F', rust: '#5A2420' };
const pt = (r, a) => [100 + r * Math.cos(a), 100 + r * Math.sin(a)].map(n => n.toFixed(2)).join(',');
function ring() {
  let s = '', n = 32;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, h = Math.PI / n;
    s += `<path d="M${pt(95, a - h)} L${pt(95, a + h)} L${pt(83, a)} Z" fill="${C.henna}"/>`;
    s += `<path d="M${pt(81, a)} L${pt(81, a + 2 * h)} L${pt(91, a + h)} Z" fill="${C.sun}"/>`;
  }
  return s;
}
function petals() {
  let s = '', n = 18;
  for (let i = 0; i < n; i++) {
    const deg = (i / n) * 360;
    s += `<g transform="rotate(${deg} 100 100)"><path d="M100,21 C113,34 114,48 100,59 C86,48 87,34 100,21 Z" fill="${C.sun}" stroke="${C.henna}" stroke-width="0.8"/><path d="M100,30 L100,50" stroke="${C.henna}" stroke-width="1.8" stroke-linecap="round"/></g>`;
  }
  return s;
}
const OUTER = `<circle cx="100" cy="100" r="98" fill="${C.henna}"/><circle cx="100" cy="100" r="95" fill="${C.clay}"/>${ring()}<circle cx="100" cy="100" r="81" fill="${C.henna}"/>${petals()}`;
const LETTERS = (col) => `<g fill="none" stroke="${col}" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round" transform="translate(100 100) scale(0.78) translate(-52 -50)">` +
  `<path d="M45,31 C42,22 19,22 19,35 C19,47 46,46 46,62 C46,78 20,80 15,69"/><path d="M57,23 L57,77 L66,77 C86,77 91,62 91,50 C91,38 86,23 66,23 Z"/></g>`;
export const badge = ({ cls = 'logo', letters = C.sun } = {}) =>
  `<svg class="${cls}" viewBox="0 0 200 200" aria-hidden="true"><g class="petals">${OUTER}</g><circle cx="100" cy="100" r="42" fill="${C.clay}" stroke="${C.henna}" stroke-width="2"/>${LETTERS(letters)}</svg>`;
export const badgeSvgFile = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#FF6B1A"/><g transform="translate(76 76) scale(1.8)">${OUTER}<circle cx="100" cy="100" r="42" fill="${C.clay}" stroke="${C.henna}" stroke-width="2"/>${LETTERS(C.sun)}</g></svg>`;

// V5: the plain sunflower talk button. Two rings of yellow petals and a plain orange centre, no letters.
export function sunflower({ cls = '' } = {}) {
  let outer = '', inner = '';
  for (let i = 0; i < 16; i++) {
    outer += `<path transform="rotate(${i * 22.5} 100 100)" d="M100,6 C116,26 117,46 100,64 C83,46 84,26 100,6 Z" fill="#FFE21A" stroke="#C25A3C" stroke-width="1.6"/>`;
    inner += `<path transform="rotate(${i * 22.5 + 11.25} 100 100)" d="M100,24 C112,38 112,52 100,66 C88,52 88,38 100,24 Z" fill="#FFC800" stroke="#C25A3C" stroke-width="1.4"/>`;
  }
  return `<svg class="${cls}" viewBox="0 0 200 200" aria-hidden="true"><g class="petals">${outer}${inner}</g><circle cx="100" cy="100" r="38" fill="#FF6B1A" stroke="#7E392F" stroke-width="3"/></svg>`;
}

// V6: the plain sunflower is the logo and the home-screen icon (orange tile, flower filling most of it).
export const sunflowerIconFile = () => sunflower().replace('<svg class="" viewBox="0 0 200 200" aria-hidden="true">', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#FF6B1A"/><g transform="translate(26 26) scale(2.3)">').replace(/<\/svg>$/, '</g></svg>');

// V7 (redo): Nathan's seacoin logo (sanddollar_cartoon_mark.svg), used exactly as drawn.
// The viewBox crops to the coin (same as the original's 1.2x zoom). With spin: true the petals turn
// around the centre, for the "thinking" spinner.
const SC_BODY = '<path d="M353.3,200.0 L353.2,205.4 L352.9,210.7 L352.4,216.0 L351.7,221.3 L350.7,226.6 L349.6,231.8 L348.3,237.0 L346.8,242.1 L345.1,247.2 L343.3,252.1 L341.2,257.1 L339.1,261.9 L336.7,266.7 L334.2,271.4 L331.5,275.9 L328.7,280.4 L325.8,284.8 L322.7,289.2 L319.5,293.4 L316.1,297.5 L312.7,301.4 L309.0,305.3 L305.3,309.1 L301.4,312.7 L297.5,316.2 L293.4,319.5 L289.2,322.7 L284.8,325.8 L280.4,328.7 L275.9,331.4 L271.2,334.0 L266.5,336.4 L261.7,338.6 L256.8,340.7 L251.9,342.5 L246.9,344.2 L241.8,345.7 L236.7,347.1 L231.5,348.2 L226.3,349.1 L221.1,349.9 L215.8,350.5 L210.6,350.9 L205.3,351.2 L200.0,351.3 L194.7,351.2 L189.4,350.9 L184.2,350.4 L178.9,349.8 L173.7,349.1 L168.5,348.1 L163.3,347.0 L158.2,345.8 L153.1,344.3 L148.0,342.8 L143.0,341.0 L138.1,339.1 L133.2,337.0 L128.4,334.7 L123.6,332.3 L119.0,329.6 L114.4,326.8 L110.0,323.9 L105.7,320.8 L101.4,317.5 L97.4,314.0 L93.4,310.4 L89.6,306.6 L86.0,302.7 L82.5,298.6 L79.2,294.4 L76.0,290.1 L73.0,285.6 L70.2,281.1 L67.6,276.4 L65.2,271.7 L62.9,266.8 L60.9,261.9 L59.0,257.0 L57.3,251.9 L55.7,246.9 L54.4,241.8 L53.2,236.6 L52.1,231.4 L51.3,226.2 L50.6,221.0 L50.0,215.8 L49.6,210.5 L49.4,205.3 L49.3,200.0 L49.4,194.7 L49.7,189.5 L50.1,184.2 L50.6,179.0 L51.4,173.8 L52.3,168.6 L53.3,163.4 L54.6,158.3 L56.0,153.2 L57.6,148.2 L59.4,143.2 L61.3,138.3 L63.5,133.4 L65.8,128.6 L68.3,123.9 L70.9,119.3 L73.8,114.9 L76.8,110.5 L79.9,106.2 L83.3,102.0 L86.7,98.0 L90.4,94.1 L94.1,90.4 L98.0,86.8 L102.1,83.3 L106.2,79.9 L110.5,76.8 L114.8,73.7 L119.3,70.9 L123.9,68.1 L128.5,65.6 L133.3,63.1 L138.1,60.9 L142.9,58.8 L147.9,56.9 L152.9,55.1 L158.0,53.5 L163.1,52.1 L168.3,50.8 L173.5,49.8 L178.8,48.9 L184.0,48.2 L189.3,47.7 L194.7,47.4 L200.0,47.3 L205.3,47.3 L210.7,47.6 L216.0,48.1 L221.2,48.8 L226.5,49.7 L231.7,50.8 L236.9,52.1 L242.0,53.6 L247.0,55.2 L252.0,57.1 L256.9,59.1 L261.7,61.3 L266.5,63.7 L271.1,66.3 L275.6,69.0 L280.1,71.8 L284.4,74.8 L288.7,77.9 L292.8,81.2 L296.8,84.6 L300.8,88.1 L304.6,91.7 L308.3,95.4 L311.9,99.3 L315.4,103.2 L318.7,107.3 L322.0,111.4 L325.1,115.6 L328.1,120.0 L330.9,124.4 L333.6,129.0 L336.2,133.6 L338.6,138.3 L340.8,143.1 L342.9,148.0 L344.9,152.9 L346.6,158.0 L348.1,163.1 L349.5,168.2 L350.6,173.4 L351.6,178.7 L352.3,184.0 L352.9,189.3 L353.2,194.6Z" fill="#7E392F" transform="translate(3 5)"/><path d="M353.3,200.0 L353.2,205.4 L352.9,210.7 L352.4,216.0 L351.7,221.3 L350.7,226.6 L349.6,231.8 L348.3,237.0 L346.8,242.1 L345.1,247.2 L343.3,252.1 L341.2,257.1 L339.1,261.9 L336.7,266.7 L334.2,271.4 L331.5,275.9 L328.7,280.4 L325.8,284.8 L322.7,289.2 L319.5,293.4 L316.1,297.5 L312.7,301.4 L309.0,305.3 L305.3,309.1 L301.4,312.7 L297.5,316.2 L293.4,319.5 L289.2,322.7 L284.8,325.8 L280.4,328.7 L275.9,331.4 L271.2,334.0 L266.5,336.4 L261.7,338.6 L256.8,340.7 L251.9,342.5 L246.9,344.2 L241.8,345.7 L236.7,347.1 L231.5,348.2 L226.3,349.1 L221.1,349.9 L215.8,350.5 L210.6,350.9 L205.3,351.2 L200.0,351.3 L194.7,351.2 L189.4,350.9 L184.2,350.4 L178.9,349.8 L173.7,349.1 L168.5,348.1 L163.3,347.0 L158.2,345.8 L153.1,344.3 L148.0,342.8 L143.0,341.0 L138.1,339.1 L133.2,337.0 L128.4,334.7 L123.6,332.3 L119.0,329.6 L114.4,326.8 L110.0,323.9 L105.7,320.8 L101.4,317.5 L97.4,314.0 L93.4,310.4 L89.6,306.6 L86.0,302.7 L82.5,298.6 L79.2,294.4 L76.0,290.1 L73.0,285.6 L70.2,281.1 L67.6,276.4 L65.2,271.7 L62.9,266.8 L60.9,261.9 L59.0,257.0 L57.3,251.9 L55.7,246.9 L54.4,241.8 L53.2,236.6 L52.1,231.4 L51.3,226.2 L50.6,221.0 L50.0,215.8 L49.6,210.5 L49.4,205.3 L49.3,200.0 L49.4,194.7 L49.7,189.5 L50.1,184.2 L50.6,179.0 L51.4,173.8 L52.3,168.6 L53.3,163.4 L54.6,158.3 L56.0,153.2 L57.6,148.2 L59.4,143.2 L61.3,138.3 L63.5,133.4 L65.8,128.6 L68.3,123.9 L70.9,119.3 L73.8,114.9 L76.8,110.5 L79.9,106.2 L83.3,102.0 L86.7,98.0 L90.4,94.1 L94.1,90.4 L98.0,86.8 L102.1,83.3 L106.2,79.9 L110.5,76.8 L114.8,73.7 L119.3,70.9 L123.9,68.1 L128.5,65.6 L133.3,63.1 L138.1,60.9 L142.9,58.8 L147.9,56.9 L152.9,55.1 L158.0,53.5 L163.1,52.1 L168.3,50.8 L173.5,49.8 L178.8,48.9 L184.0,48.2 L189.3,47.7 L194.7,47.4 L200.0,47.3 L205.3,47.3 L210.7,47.6 L216.0,48.1 L221.2,48.8 L226.5,49.7 L231.7,50.8 L236.9,52.1 L242.0,53.6 L247.0,55.2 L252.0,57.1 L256.9,59.1 L261.7,61.3 L266.5,63.7 L271.1,66.3 L275.6,69.0 L280.1,71.8 L284.4,74.8 L288.7,77.9 L292.8,81.2 L296.8,84.6 L300.8,88.1 L304.6,91.7 L308.3,95.4 L311.9,99.3 L315.4,103.2 L318.7,107.3 L322.0,111.4 L325.1,115.6 L328.1,120.0 L330.9,124.4 L333.6,129.0 L336.2,133.6 L338.6,138.3 L340.8,143.1 L342.9,148.0 L344.9,152.9 L346.6,158.0 L348.1,163.1 L349.5,168.2 L350.6,173.4 L351.6,178.7 L352.3,184.0 L352.9,189.3 L353.2,194.6Z" fill="#F7EDD6" stroke="#7E392F" stroke-width="9" stroke-linejoin="round"/><path d="M92 120 Q120 78 168 66" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity="0.9"/>';
const SC_PETALS = '<g transform="rotate(0 200 200)"><ellipse cx="200" cy="116.0" rx="28" ry="50.0" fill="#FFD551" stroke="#7E392F" stroke-width="7"/><circle cx="200" cy="93.5" r="4.5" fill="#7E392F"/><circle cx="200" cy="116.0" r="4.5" fill="#7E392F"/><circle cx="200" cy="138.5" r="4.5" fill="#7E392F"/></g><g transform="rotate(72 200 200)"><ellipse cx="200" cy="116.0" rx="28" ry="50.0" fill="#FFD551" stroke="#7E392F" stroke-width="7"/><circle cx="200" cy="93.5" r="4.5" fill="#7E392F"/><circle cx="200" cy="116.0" r="4.5" fill="#7E392F"/><circle cx="200" cy="138.5" r="4.5" fill="#7E392F"/></g><g transform="rotate(144 200 200)"><ellipse cx="200" cy="116.0" rx="28" ry="50.0" fill="#FFD551" stroke="#7E392F" stroke-width="7"/><circle cx="200" cy="93.5" r="4.5" fill="#7E392F"/><circle cx="200" cy="116.0" r="4.5" fill="#7E392F"/><circle cx="200" cy="138.5" r="4.5" fill="#7E392F"/></g><g transform="rotate(216 200 200)"><ellipse cx="200" cy="116.0" rx="28" ry="50.0" fill="#FFD551" stroke="#7E392F" stroke-width="7"/><circle cx="200" cy="93.5" r="4.5" fill="#7E392F"/><circle cx="200" cy="116.0" r="4.5" fill="#7E392F"/><circle cx="200" cy="138.5" r="4.5" fill="#7E392F"/></g><g transform="rotate(288 200 200)"><ellipse cx="200" cy="116.0" rx="28" ry="50.0" fill="#FFD551" stroke="#7E392F" stroke-width="7"/><circle cx="200" cy="93.5" r="4.5" fill="#7E392F"/><circle cx="200" cy="116.0" r="4.5" fill="#7E392F"/><circle cx="200" cy="138.5" r="4.5" fill="#7E392F"/></g>';
const SC_CENTRE = '<circle cx="200" cy="200" r="13" fill="#C25A3C" stroke="#7E392F" stroke-width="6"/><circle cx="200" cy="200" r="4" fill="#7E392F"/>';
export function seacoin({ cls = '', spin = false } = {}) {
  const turn = spin ? '<animateTransform attributeName="transform" type="rotate" from="0 200 200" to="360 200 200" dur="3s" repeatCount="indefinite"/>' : '';
  return `<svg class="${cls}" viewBox="33.3 33.3 333.4 333.4" aria-hidden="true">${SC_BODY}<g>${SC_PETALS}${turn}</g>${SC_CENTRE}</svg>`;
}
export const seacoinIconFile = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#FF6B1A"/><svg x="30" y="30" width="452" height="452" viewBox="33.3 33.3 333.4 333.4">${SC_BODY}<g>${SC_PETALS}</g>${SC_CENTRE}</svg></svg>`;

// V8: cartoon camera and mic on cream coins, drawn to match the seacoin (same coin, outline, shadow and shine).
const H = '#7E392F', Y = '#FFD551', R = '#C25A3C', CR = '#F7EDD6';
// V9: Jodi chose orange coins for the camera and mic, so they stand out from the cream seacoin.
const SC_BODY_ORANGE = SC_BODY.replace('fill="#F7EDD6"', 'fill="#FF6B1A"');
const coinWrap = (cls, art) => `<svg class="${cls}" viewBox="33.3 33.3 333.4 333.4" aria-hidden="true">${SC_BODY_ORANGE}${art}</svg>`;
export const cameraCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M152 140 L166 116 L234 116 L248 140 Z" fill="${Y}" stroke="${H}" stroke-width="8" stroke-linejoin="round"/>` +
  `<rect x="104" y="138" width="192" height="136" rx="26" fill="${Y}" stroke="${H}" stroke-width="8"/>` +
  `<circle cx="200" cy="206" r="50" fill="${CR}" stroke="${H}" stroke-width="8"/>` +
  `<circle cx="200" cy="206" r="27" fill="${R}" stroke="${H}" stroke-width="6"/><circle cx="200" cy="206" r="8" fill="${H}"/>` +
  `<circle cx="189" cy="195" r="7" fill="#fff" opacity=".9"/>` +
  `<rect x="254" y="156" width="22" height="13" rx="5" fill="${R}" stroke="${H}" stroke-width="5"/><circle cx="126" cy="162" r="5" fill="${H}"/>`);
export const micCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M136 182 Q136 252 200 252 Q264 252 264 182" fill="none" stroke="${H}" stroke-width="10" stroke-linecap="round"/>` +
  `<rect x="162" y="96" width="76" height="132" rx="38" fill="${Y}" stroke="${H}" stroke-width="8"/>` +
  [[188, 132], [212, 132], [188, 156], [212, 156], [188, 180], [212, 180]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${H}"/>`).join('') +
  `<path d="M176 112 Q172 128 172 146" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/>` +
  `<rect x="191" y="252" width="18" height="36" fill="${R}" stroke="${H}" stroke-width="6"/>` +
  `<rect x="152" y="284" width="96" height="20" rx="10" fill="${R}" stroke="${H}" stroke-width="7"/>`);

// V1.0: cartoon clock on an orange coin, for clocking in and out (matches the camera and mic).
export const clockCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<circle cx="200" cy="208" r="92" fill="${CR}" stroke="${H}" stroke-width="9"/>` +
  `<circle cx="200" cy="208" r="74" fill="${Y}" stroke="${H}" stroke-width="5"/>` +
  [0, 90, 180, 270].map(a => `<rect x="196" y="140" width="8" height="18" rx="4" fill="${H}" transform="rotate(${a} 200 208)"/>`).join('') +
  `<path d="M200 208 L200 160" stroke="${H}" stroke-width="10" stroke-linecap="round"/><path d="M200 208 L236 226" stroke="${R}" stroke-width="10" stroke-linecap="round"/>` +
  `<circle cx="200" cy="208" r="10" fill="${R}" stroke="${H}" stroke-width="5"/>` +
  `<path d="M150 104 L134 88 M250 104 L266 88" stroke="${H}" stroke-width="10" stroke-linecap="round"/><path d="M146 150 Q156 136 172 130" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/>`);

// V1.1: notepad (Notes on the home page), and the language and sign-out buttons for the voice-only screen,
// all on the same orange coin as the camera, mic and clock.
export const noteCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<rect x="126" y="104" width="148" height="190" rx="16" fill="${CR}" stroke="${H}" stroke-width="9"/>` +
  `<rect x="126" y="104" width="148" height="34" rx="14" fill="${R}" stroke="${H}" stroke-width="8"/>` +
  [168, 200, 232].map(y => `<path d="M150 ${y} L250 ${y}" stroke="${H}" stroke-width="7" stroke-linecap="round"/>`).join('') +
  `<path d="M150 264 L208 264" stroke="${H}" stroke-width="7" stroke-linecap="round"/>` +
  `<g transform="rotate(35 262 236)"><rect x="248" y="150" width="28" height="104" rx="6" fill="${Y}" stroke="${H}" stroke-width="7"/><path d="M248 254 L262 282 L276 254 Z" fill="${CR}" stroke="${H}" stroke-width="6" stroke-linejoin="round"/></g>`);
export const langCoin = (label, { cls = '' } = {}) => coinWrap(cls,
  `<path d="M112 120 Q112 98 134 98 L266 98 Q288 98 288 120 L288 220 Q288 242 266 242 L190 242 L150 282 L156 242 L134 242 Q112 242 112 220 Z" fill="${Y}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/>` +
  `<text x="200" y="${label.length > 2 ? 190 : 196}" text-anchor="middle" font-family="'Baloo 2', system-ui, sans-serif" font-weight="800" font-size="${label.length > 2 ? 66 : 84}" fill="${H}">${label}</text>`);
export const powerCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M150 136 A84 84 0 1 0 250 136" fill="none" stroke="${CR}" stroke-width="30" stroke-linecap="round"/>` +
  `<path d="M150 136 A84 84 0 1 0 250 136" fill="none" stroke="${H}" stroke-width="12" stroke-linecap="round"/>` +
  `<path d="M200 96 L200 196" stroke="${CR}" stroke-width="30" stroke-linecap="round"/><path d="M200 96 L200 196" stroke="${H}" stroke-width="12" stroke-linecap="round"/>`);

// V1.1: team chat (two speech bubbles) and a home coin to go back, same orange coin as the others.
export const chatCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M104 112 Q104 92 124 92 L236 92 Q256 92 256 112 L256 190 Q256 210 236 210 L170 210 L134 244 L140 210 L124 210 Q104 210 104 190 Z" fill="${Y}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/>` +
  [150, 180, 210].map(x => `<circle cx="${x}" cy="151" r="9" fill="${H}"/>`).join('') +
  `<path d="M176 226 L176 230 Q176 248 196 248 L252 248 L284 280 L280 248 Q300 248 300 228 L300 164 Q300 144 280 144 L270 144" fill="${CR}" stroke="${H}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>` +
  `<path d="M200 214 L270 214" stroke="${R}" stroke-width="8" stroke-linecap="round"/><path d="M118 112 Q122 102 136 100" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/>`);
export const homeCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M120 196 L200 120 L280 196" fill="none" stroke="${H}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M140 184 L140 282 L260 282 L260 184 L200 128 Z" fill="${Y}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/>` +
  `<rect x="182" y="218" width="36" height="64" rx="6" fill="${R}" stroke="${H}" stroke-width="7"/>` +
  `<path d="M108 204 L200 116 L292 204" fill="none" stroke="${R}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>`);

// V1.1: every button in the same scheme. Yes, no, hear again, skip and try again as orange coins too.
export const yesCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M130 206 L182 256 L274 146" fill="none" stroke="${H}" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M130 206 L182 256 L274 146" fill="none" stroke="${Y}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>`);
export const noCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M146 146 L254 254 M254 146 L146 254" fill="none" stroke="${H}" stroke-width="44" stroke-linecap="round"/>` +
  `<path d="M146 146 L254 254 M254 146 L146 254" fill="none" stroke="${CR}" stroke-width="26" stroke-linecap="round"/>`);
export const speakerCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M118 172 L156 172 L206 126 L206 274 L156 228 L118 228 Z" fill="${Y}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/>` +
  `<path d="M232 166 Q256 200 232 234 M254 140 Q296 200 254 260" fill="none" stroke="${H}" stroke-width="10" stroke-linecap="round"/>`);
export const skipCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M126 132 L206 200 L126 268 Z M196 132 L276 200 L196 268 Z" fill="${Y}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/>`);
export const retryCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M270 200 A70 70 0 1 1 238 141" fill="none" stroke="${H}" stroke-width="30" stroke-linecap="round"/><path d="M270 200 A70 70 0 1 1 238 141" fill="none" stroke="${Y}" stroke-width="14" stroke-linecap="round"/>` +
  `<path d="M220 104 L262 134 L222 168 Z" fill="${Y}" stroke="${H}" stroke-width="8" stroke-linejoin="round"/>`);

// V0.12: receipt (Receipts), photos (From photos), keyboard (type a note), cog (Settings), and the star for the main action list.
export const receiptCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M138 98 L262 98 L262 300 L244 286 L226 300 L208 286 L190 300 L172 286 L154 300 L138 288 Z" fill="${CR}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/>` +
  [136, 162, 188].map((y, i) => `<path d="M158 ${y} L${i === 1 ? 218 : 242} ${y}" stroke="${H}" stroke-width="8" stroke-linecap="round"/>`).join('') +
  `<path d="M158 222 L200 222" stroke="${R}" stroke-width="8" stroke-linecap="round"/><path d="M214 222 L242 222" stroke="${R}" stroke-width="10" stroke-linecap="round"/>` +
  `<circle cx="244" cy="252" r="30" fill="${Y}" stroke="${H}" stroke-width="8"/><text x="244" y="264" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="34" text-anchor="middle" fill="${H}">$</text>`);
export const photosCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<rect x="128" y="112" width="128" height="112" rx="14" fill="${CR}" stroke="${H}" stroke-width="9" transform="rotate(-8 192 168)"/>` +
  `<rect x="150" y="146" width="136" height="120" rx="14" fill="${Y}" stroke="${H}" stroke-width="9"/>` +
  `<path d="M160 254 L200 206 L228 236 L246 218 L276 254 Z" fill="${R}" stroke="${H}" stroke-width="7" stroke-linejoin="round"/><circle cx="250" cy="180" r="13" fill="#fff" stroke="${H}" stroke-width="6"/>`);
export const keyboardCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<rect x="104" y="138" width="192" height="124" rx="18" fill="${Y}" stroke="${H}" stroke-width="9"/>` +
  [0, 1, 2].map(r => [0, 1, 2, 3, 4].map(c => `<rect x="${124 + c * 32}" y="${156 + r * 28}" width="22" height="18" rx="4" fill="${CR}" stroke="${H}" stroke-width="4"/>`).join('')).join('') +
  `<rect x="148" y="236" width="104" height="14" rx="5" fill="${R}" stroke="${H}" stroke-width="4"/>`);
// V0.20 (review 27): the paper airplane, for Send
export const planeCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M96 200 L300 112 L246 292 L196 236 Z" fill="${Y}" stroke="${H}" stroke-width="10" stroke-linejoin="round"/>` +
  `<path d="M300 112 L196 236 L190 290 L222 254" fill="${CR}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/>`);
export const cogCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<g transform="translate(200 200)">${[...Array(8)].map((_, i) => `<rect x="-17" y="-104" width="34" height="40" rx="7" fill="${Y}" stroke="${H}" stroke-width="8" transform="rotate(${i * 45})"/>`).join('')}` +
  `<circle r="74" fill="${Y}" stroke="${H}" stroke-width="9"/><circle r="30" fill="${R}" stroke="${H}" stroke-width="8"/></g>`);
export const star = (on) => `<svg viewBox="0 0 24 24" class="star ${on ? 'on' : ''}" aria-hidden="true"><path d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.9 6.2 20.1l1.4-6.4L2.7 9.3l6.5-.7z" fill="${on ? Y : '#fff'}" stroke="${H}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
// V0.13: share (the iPhone share shape: a box with an arrow going up), and "voice and text" (a mic with a keyboard) for switching back from Voice only.
export const shareCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M160 168 L128 168 Q116 168 116 180 L116 276 Q116 288 128 288 L272 288 Q284 288 284 276 L284 180 Q284 168 272 168 L240 168" fill="${Y}" stroke="${H}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>` +
  `<path d="M200 226 L200 100 M158 140 L200 98 L242 140" fill="none" stroke="${H}" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M200 226 L200 100 M158 140 L200 98 L242 140" fill="none" stroke="${R}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>`);
export const bothCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<rect x="96" y="214" width="208" height="78" rx="14" fill="${Y}" stroke="${H}" stroke-width="9"/>` +
  [0, 1].map(r => [0, 1, 2, 3, 4, 5].map(c => `<rect x="${112 + c * 30}" y="${228 + r * 26}" width="20" height="16" rx="4" fill="${CR}" stroke="${H}" stroke-width="4"/>`).join('')).join('') +
  `<rect x="174" y="92" width="52" height="92" rx="26" fill="${R}" stroke="${H}" stroke-width="9"/>` +
  `<path d="M150 156 Q150 200 200 200 Q250 200 250 156" fill="none" stroke="${H}" stroke-width="9" stroke-linecap="round"/>`);
// V0.13.1: Downloads and shares. A folder with a file coming out and an arrow down, on the same orange coin.
export const filesCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M104 150 Q104 132 122 132 L170 132 L190 152 L278 152 Q296 152 296 170 L296 272 Q296 290 278 290 L122 290 Q104 290 104 272 Z" fill="${R}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/>` +
  `<rect x="140" y="104" width="120" height="120" rx="10" fill="${CR}" stroke="${H}" stroke-width="8"/>` +
  [134, 158].map(y => `<path d="M160 ${y} L240 ${y}" stroke="${H}" stroke-width="7" stroke-linecap="round"/>`).join('') +
  `<path d="M104 188 Q104 176 116 176 L284 176 Q296 176 296 188 L296 272 Q296 290 278 290 L122 290 Q104 290 104 272 Z" fill="${Y}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/>` +
  `<path d="M200 196 L200 260 M174 236 L200 262 L226 236" fill="none" stroke="${H}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M200 196 L200 260 M174 236 L200 262 L226 236" fill="none" stroke="${R}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`);
// V0.14: Account (a person, for the bottom bar) and a group of people (Create group), on the same orange coin.
export const accountCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M108 292 Q108 222 200 222 Q292 222 292 292 Z" fill="${Y}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/>` +
  `<circle cx="200" cy="158" r="50" fill="${CR}" stroke="${H}" stroke-width="9"/>` +
  `<path d="M168 140 Q176 116 204 114" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".9"/>` +
  `<path d="M170 248 L230 248" stroke="${R}" stroke-width="9" stroke-linecap="round"/>`);
export const groupCoin = ({ cls = '' } = {}) => coinWrap(cls,
  [[130, 'CR'], [270, 'CR'], [200, 'Y']].map(([x, c]) => { const big = x === 200, r = big ? 40 : 32, y = big ? 158 : 168;
    return `<path d="M${x - (big ? 70 : 56)} ${big ? 296 : 282} Q${x - (big ? 70 : 56)} ${y + 54} ${x} ${y + 54} Q${x + (big ? 70 : 56)} ${y + 54} ${x + (big ? 70 : 56)} ${big ? 296 : 282} Z" fill="${c === 'Y' ? Y : R}" stroke="${H}" stroke-width="8" stroke-linejoin="round"/>` +
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${c === 'Y' ? Y : CR}" stroke="${H}" stroke-width="8"/>`; }).join('') +
  `<circle cx="276" cy="112" r="26" fill="${CR}" stroke="${H}" stroke-width="7"/><path d="M276 98 L276 126 M262 112 L290 112" stroke="${H}" stroke-width="8" stroke-linecap="round"/>`);
// V0.15: VAT (a price tag with a percent sign) and the Daily report (a clipboard with a bar chart), on the same orange coin.
export const vatCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<path d="M118 150 L196 104 L296 104 L296 296 L196 296 L118 250 Z" fill="${Y}" stroke="${H}" stroke-width="9" stroke-linejoin="round" transform="rotate(-8 200 200)"/>` +
  `<circle cx="150" cy="196" r="13" fill="${CR}" stroke="${H}" stroke-width="7"/>` +
  `<circle cx="214" cy="160" r="17" fill="none" stroke="${R}" stroke-width="10"/><circle cx="262" cy="240" r="17" fill="none" stroke="${R}" stroke-width="10"/>` +
  `<path d="M270 150 L206 250" stroke="${H}" stroke-width="11" stroke-linecap="round"/>`);
export const reportCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<rect x="122" y="104" width="156" height="194" rx="16" fill="${CR}" stroke="${H}" stroke-width="9"/>` +
  `<rect x="164" y="90" width="72" height="30" rx="10" fill="${R}" stroke="${H}" stroke-width="7"/>` +
  `<rect x="148" y="214" width="26" height="56" rx="4" fill="${R}" stroke="${H}" stroke-width="6"/><rect x="187" y="178" width="26" height="92" rx="4" fill="${Y}" stroke="${H}" stroke-width="6"/><rect x="226" y="150" width="26" height="120" rx="4" fill="${R}" stroke="${H}" stroke-width="6"/>` +
  `<path d="M146 156 L182 140 L214 148 L256 124" fill="none" stroke="${H}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`);
// V0.16: Schedule as a SaDina calendar: a cream page with an orange top, two rings and the sand-dollar petals as today's mark.
export const calendarCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<rect x="110" y="118" width="180" height="170" rx="18" fill="${CR}" stroke="${H}" stroke-width="9"/>` +
  `<path d="M110 158 L110 136 Q110 118 128 118 L272 118 Q290 118 290 136 L290 158 Z" fill="${R}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/>` +
  `<rect x="146" y="96" width="16" height="42" rx="8" fill="${Y}" stroke="${H}" stroke-width="7"/><rect x="238" y="96" width="16" height="42" rx="8" fill="${Y}" stroke="${H}" stroke-width="7"/>` +
  [[148, 196], [200, 196], [252, 196], [148, 246], [252, 246]].map(([x, y]) => `<rect x="${x - 14}" y="${y - 12}" width="28" height="24" rx="5" fill="${Y}" opacity=".8"/>`).join('') +
  `<g transform="translate(200 246)">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-13" rx="7" ry="12" fill="${Y}" stroke="${H}" stroke-width="4" transform="rotate(${a})"/>`).join('')}<circle r="5" fill="${R}"/></g>`);
// V0.17.3: currency coins, a banknote in the country's flag colours with its short name: Fiji (light blue) and New Zealand (navy, red stars).
const FLAG = { FJD: { bg: '#68BFE5', ink: '#002868', label: 'FJ$' }, NZD: { bg: '#012169', ink: '#FFFFFF', label: 'NZ$', stars: true }, AUD: { bg: '#00008B', ink: '#FFFFFF', label: 'A$' }, USD: { bg: '#3C8D4F', ink: '#FFFFFF', label: 'US$' } };
export const moneyCoin = (code, { cls = '' } = {}) => { const f = FLAG[code] || FLAG.FJD; return coinWrap(cls,
  `<rect x="100" y="132" width="200" height="136" rx="16" fill="${f.bg}" stroke="${H}" stroke-width="9"/>` +
  (f.stars ? [[262, 156], [278, 186], [246, 196], [262, 236]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="#C8102E" stroke="#fff" stroke-width="3"/>`).join('') : '') +
  `<text x="${f.stars ? 180 : 200}" y="${f.label.length > 2 ? 222 : 228}" text-anchor="middle" font-family="'Baloo 2', system-ui, sans-serif" font-weight="800" font-size="${f.label.length > 2 ? 60 : 72}" fill="${f.ink}">${f.label}</text>`); };
// V0.17.3: a pencil, for "correct this" (next to the bin)
export const pencilCoin = ({ cls = '' } = {}) => coinWrap(cls,
  `<g transform="rotate(45 200 200)"><rect x="176" y="96" width="48" height="170" rx="6" fill="${Y}" stroke="${H}" stroke-width="9"/>` +
  `<rect x="176" y="96" width="48" height="30" rx="6" fill="${R}" stroke="${H}" stroke-width="9"/>` +
  `<path d="M176 266 L200 312 L224 266 Z" fill="${CR}" stroke="${H}" stroke-width="9" stroke-linejoin="round"/><path d="M193 298 L200 312 L207 298 Z" fill="${H}"/></g>`);
