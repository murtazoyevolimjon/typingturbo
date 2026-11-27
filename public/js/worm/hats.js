// Qurt shapkalari. DOM'ga bog'liq emas: faqat ma'lumot va SVG matn (server ham id ro'yxatini ishlatadi).
// Har bir shapka mahalliy koordinatada chiziladi: (0,0) — bosh tepasining o'rtasi, y yuqoriga manfiy, kengligi ~30.
// data-part="sway" — shamolda tebranuvchi detal (pompon, lenta, popuk); data-px/py — aylanish markazi (mahalliy).

const OUT = '#2a2a33';
const st = `stroke="${OUT}" stroke-width="1.5" stroke-linejoin="round"`;
const shine = (d, w = 2) => `<path d="${d}" stroke="#fff" stroke-opacity=".55" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;

export const HATS = [
  { id: 'cap', art: () => `
    <path d="M -14 3 C -15 -15 15 -15 14 3 Z" fill="#3b82f6" ${st}/>
    <path d="M 5 0 Q 19 -3 25 3 Q 15 5 5 3 Z" fill="#1d4ed8" ${st}/>
    <path d="M 0 -12 Q 4 -6 2 2" stroke="#1d4ed8" stroke-width="1.3" fill="none"/>
    <circle cx="0" cy="-12.500" r="1.900" fill="#1d4ed8" ${st}/>${shine('M -10 -4 Q -8 -11 -2 -12')}` },
  { id: 'beanie', art: () => `
    <path d="M -13 2 C -15 -16 15 -16 13 2 Z" fill="#ef4444" ${st}/>
    <path d="M -3 -12 V 2 M 4 -12 V 2" stroke="#b91c1c" stroke-width="1.100" opacity=".6"/>
    <rect x="-15" y="-3" width="30" height="8" rx="3.500" fill="#fecaca" ${st}/>
    <path d="M -9 -3 V 5 M -3 -3 V 5 M 3 -3 V 5 M 9 -3 V 5" stroke="#ef4444" stroke-width="1.200" opacity=".7"/>
    <g data-part="sway" data-px="0" data-py="-13"><circle cx="1" cy="-17.500" r="5.200" fill="#fff" ${st}/><path d="M -2 -19 q 2 -2 4 0" stroke="#d4d4d8" stroke-width="1.200" fill="none"/></g>` },
  { id: 'tophat', art: () => `
    <path d="M -10 1 L -10 -21 Q 0 -24 10 -21 L 10 1 Z" fill="#2f2f3a" ${st}/>
    <ellipse cx="0" cy="-21" rx="10" ry="2.600" fill="#454553" ${st}/>
    <rect x="-10" y="-8" width="20" height="6" fill="#e11d48" stroke="${OUT}" stroke-width="1.200"/>
    <ellipse cx="0" cy="2" rx="18" ry="3.600" fill="#2f2f3a" ${st}/>${shine('M -6 -17 V -10', 1.800)}` },
  { id: 'wizard', art: () => `
    <path d="M -12 2 C -9 -9 -3 -17 4 -27 C 6 -18 10 -8 12 2 Z" fill="#7c5ce0" ${st}/>
    <path d="M 4 -27 Q 10 -27 12.500 -21" stroke="${OUT}" stroke-width="1.500" fill="none" stroke-linecap="round"/>
    <ellipse cx="0" cy="2.500" rx="19" ry="4" fill="#5b3fb8" ${st}/>
    <path d="M -11 -2 Q 0 1 11 -2" stroke="#ffd23f" stroke-width="3" fill="none"/>
    <path d="M 0 -17 l 1.200 2.800 l 3 .3 l -2.300 2 l .8 3 l -2.700 -1.700 l -2.700 1.700 l .8 -3 l -2.300 -2 l 3 -.3 z" fill="#ffd23f" transform="scale(.7) translate(1 5)"/>
    <circle cx="4.500" cy="-13" r="1.200" fill="#ffd23f"/><circle cx="-5" cy="-6" r="1.100" fill="#ffd23f"/>` },
  { id: 'crown', art: () => `
    <path d="M -13 2 L -14 -14 L -7 -7 L 0 -17 L 7 -7 L 14 -14 L 13 2 Z" fill="#ffd34d" ${st}/>
    <rect x="-13" y="-3" width="26" height="5" rx="1.500" fill="#f5b81f" stroke="${OUT}" stroke-width="1.200"/>
    <circle cx="0" cy="-17.500" r="2" fill="#e8403a" ${st}/><circle cx="-14" cy="-14.500" r="1.700" fill="#3fa7e8" ${st}/><circle cx="14" cy="-14.500" r="1.700" fill="#3fa7e8" ${st}/>
    <circle cx="0" cy="-0.500" r="1.500" fill="#e8403a"/>${shine('M -9 -4 L -9 -9')}` },
  { id: 'cowboy', art: () => `
    <path d="M -26 -1 Q -19 5 0 4 Q 19 5 26 -1 Q 19 -4 12 -5 L -12 -5 Q -19 -4 -26 -1 Z" fill="#b47a3c" ${st}/>
    <path d="M -11 -4 C -13 -18 -5 -20 0 -15 C 5 -20 13 -18 11 -4 Z" fill="#c98c4a" ${st}/>
    <path d="M -11.500 -4 Q 0 -1 11.500 -4 L 11.500 -8 Q 0 -5 -11.500 -8 Z" fill="#5b3a1a" stroke="${OUT}" stroke-width="1.100"/>
    <circle cx="0" cy="-4.800" r="1.600" fill="#ffd23f"/>` },
  { id: 'party', art: () => `
    <path d="M -10 2 L 0 -22 L 10 2 Z" fill="#ff6fa6" ${st}/>
    <path d="M -7 -6 L 7 -6 L 8.200 -2 L -8.200 -2 Z" fill="#ffd23f"/>
    <path d="M -3 -13 L 3 -13 L 4.400 -9.500 L -4.400 -9.500 Z" fill="#ffd23f"/>
    <circle cx="-2.500" cy="-4.500" r="1" fill="#fff"/><circle cx="2.800" cy="-5" r="1" fill="#fff"/>
    <g data-part="sway" data-px="0" data-py="-21"><circle cx="0" cy="-24" r="3.600" fill="#3fa7e8" ${st}/><path d="M -3 -26 l -3 -3 M 3 -26 l 3 -3 M 0 -28 v -4" stroke="#3fa7e8" stroke-width="1.600" stroke-linecap="round"/></g>` },
  { id: 'helmet', art: () => `
    <path d="M -15 3 C -16 -15 15 -17 15 3 Z" fill="#ffc933" ${st}/>
    <path d="M 0 -14 V 3" stroke="#e0a210" stroke-width="3"/>
    <path d="M -6 -12 V 3 M 6 -12 V 3" stroke="#e0a210" stroke-width="1.200"/>
    <rect x="-18" y="0" width="36" height="4.500" rx="2" fill="#f5b81f" ${st}/>${shine('M -11 -3 Q -10 -10 -4 -12')}` },
  { id: 'bandana', art: () => `
    <path d="M -15 2 Q 0 -10 15 2" stroke="#e8403a" stroke-width="6.500" fill="none" stroke-linecap="round"/>
    <path d="M -15 2 Q 0 -10 15 2" stroke="${OUT}" stroke-width=".9" fill="none" opacity=".35"/>
    <circle cx="-4" cy="-4" r="1.100" fill="#fff"/><circle cx="3" cy="-4.500" r="1.100" fill="#fff"/><circle cx="9" cy="-1.500" r="1.100" fill="#fff"/>
    <g data-part="sway" data-px="-14" data-py="2"><path d="M -14 2 q -10 -4 -17 3 q 9 0 12 9 q 6 -7 9 -9 z" fill="#e8403a" ${st}/></g>` },
  { id: 'chef', art: () => `
    <circle cx="-8" cy="-10" r="7" fill="#fff" ${st}/><circle cx="8" cy="-10" r="7" fill="#fff" ${st}/><circle cx="0" cy="-15" r="8" fill="#fff" ${st}/>
    <path d="M -11 -2 L -11 -6 L 11 -6 L 11 -2 Z" fill="#fff"/>
    <rect x="-11" y="-3" width="22" height="7" rx="2" fill="#f4f4f5" ${st}/>${shine('M -4 -18 Q 0 -21 4 -19', 1.800)}` },
  { id: 'grad', art: () => `
    <path d="M -10 3 L -10 -4 Q 0 0 10 -4 L 10 3 Z" fill="#33333f" ${st}/>
    <path d="M 0 -13 L 21 -6 L 0 1 L -21 -6 Z" fill="#454553" ${st}/>
    <path d="M -12 -7.500 L 0 -11 L 12 -7.500" stroke="#fff" stroke-opacity=".25" stroke-width="1.500" fill="none"/>
    <circle cx="0" cy="-6" r="1.500" fill="#ffd23f"/>
    <g data-part="sway" data-px="19" data-py="-6"><path d="M 0 -6 L 19 -5.500 L 19 4" stroke="#ffd23f" stroke-width="1.400" fill="none"/><path d="M 17.200 4 h 3.600 l 1 6 h -5.600 z" fill="#ffd23f" ${st}/></g>` },
];

export const HAT_IDS = HATS.map((h) => h.id);
export const isHat = (id) => HAT_IDS.includes(id);

// Bosh tepasiga qo'yilgan shapka: ax, ay — boshning yuqori nuqtasi
export function hatMarkup(id, ax, ay, rot = 0, scale = 1) {
  const h = HATS.find((x) => x.id === id);
  return h ? `<g transform="translate(${ax} ${ay}) rotate(${rot}) scale(${scale})">${h.art()}</g>` : '';
}

// Tanlash tugmasi uchun shapkaning o'zi
export function hatSvg(id, width = 40) {
  const h = HATS.find((x) => x.id === id);
  return `<svg class="hat-svg" width="${width}" height="${Math.round(width * 0.85)}" viewBox="-28 -40 56 48" aria-hidden="true">${h ? h.art() : ''}</svg>`;
}
