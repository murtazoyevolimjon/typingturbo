// Qurt qahramonlari. DOM'ga bog'liq emas: faqat ma'lumot va SVG matn (server ham id ro'yxatini ishlatadi).
// Koordinatalar: burun (0,0) da, yer y=0, qurt o'ngga qaraydi, tanasi chapga cho'ziladi.
// data-part: eye (ko'z poyasi, ko'z bilan tebranadi), shell (chig'anoq), sway (shamolda tebranuvchi detal)

import { isHat, hatMarkup } from './hats.js';

export const SKINS = [
  { id: 'quyosh', name: 'Quyosh', tag: 'Doim jilmayib yuguradi', type: 'slug',
    body: '#ff9f2e', dark: '#b8650a', belly: '#ffd9a1', accent: '#e8403a', hat: 'bandana', pattern: 'spots', mouth: 'smile', blush: true, eye: { r: 7.5, stalk: 17 } },
  { id: 'chaqmoq', name: 'Chaqmoq', tag: 'Tezlik ishqibozi', type: 'slug',
    body: '#3fa7e8', dark: '#1d6aa3', belly: '#bfe4fa', accent: '#ffd23f', hat: 'helmet', pattern: 'stripes', mouth: 'teeth', blush: true, eye: { r: 8, stalk: 20 } },
  { id: 'zumrad', name: 'Zumrad', tag: 'Donishmand, xato qilmaydi', type: 'slug',
    body: '#4cc46a', dark: '#23823c', belly: '#c9f0d3', accent: '#2a2a33', gear: 'glasses', hat: 'grad', pattern: 'spots', mouth: 'smile', blush: true, eye: { r: 7, stalk: 15 } },
  { id: 'lola', name: 'Lola', tag: 'Quvnoq va jonli', type: 'snail',
    body: '#f59bc0', dark: '#b4456f', belly: '#ffe0ec', shell: '#8e6bd8', shellDark: '#5b3fa8', accent: '#ff4f86', gear: 'bow', mouth: 'open', blush: true, lashes: true, dots: true, eye: { r: 8, stalk: 18 } },
  { id: 'binafsha', name: 'Binafsha', tag: 'Sovuqqon va ishonchli', type: 'snail',
    body: '#b48cf2', dark: '#6e47c0', belly: '#e8dcff', shell: '#6c4bc4', shellDark: '#43288f', accent: '#2a2a33', gear: 'sunglasses', mouth: 'smile', eye: { r: 6.5, stalk: 13 } },
  { id: 'tun', name: 'Tun', tag: 'Sirli va juda tez', type: 'slug',
    body: '#6b7589', dark: '#363d4d', belly: '#c6ccd8', accent: '#ffc83d', accent2: '#ff6b6b', gear: 'goggles', pattern: 'stripes', scarf: true, mouth: 'open', eye: { r: 7.5, stalk: 18 } },
  { id: 'alanga', name: 'Alanga', tag: "G'alaba uchun tug'ilgan", type: 'snail',
    body: '#f2504b', dark: '#a3201c', belly: '#ffc7c2', shell: '#c2281f', shellDark: '#7d1510', accent: '#2b2b35', gear: 'spoiler', mouth: 'open', brows: true, eye: { r: 7, stalk: 16 } },
  { id: 'oltin', name: 'Oltin', tag: 'Chempionlar chempioni', type: 'slug',
    body: '#f6c945', dark: '#b58a10', belly: '#fff0b8', accent: '#e8403a', hat: 'crown', pattern: 'spots', mouth: 'smile', blush: true, eye: { r: 7, stalk: 16 } },
];

export const DEFAULT_SKIN = 'quyosh';
export const SKIN_IDS = SKINS.map((s) => s.id);
export const isSkin = (id) => SKIN_IDS.includes(id);
// 'id' yoki 'id:shapka' ko'rinishidagi to'g'ri qiymatmi
export function isLook(v) {
  if (typeof v !== 'string') return false;
  const [id, hat, extra] = v.split(':');
  return extra === undefined && isSkin(id) && (hat === undefined || hat === 'none' || isHat(hat));
}
export const skinById = (id) => SKINS.find((s) => s.id === id) || SKINS.find((s) => s.id === DEFAULT_SKIN);

const OUT = '#2a2a33';
const n = (v) => Math.round(v * 100) / 100;

const BODY = {
  slug: { d: 'M -72 0 C -70 -8 -62 -16 -50 -21 C -36 -27 -18 -30 -7 -27 C 1 -24 5 -14 3 -6 C 2 -2 1 0 0 0 Z', foot: [-74, 77], top: -26, mouthY: 0 },
  snail: { d: 'M -60 0 C -58 -8 -50 -14 -40 -17 C -28 -21 -14 -24 -6 -22 C 1 -20 5 -12 3 -6 C 2 -2 1 0 0 0 Z', foot: [-62, 65], top: -22, mouthY: 3 },
};

function eyeMarkup(s, bx, by, tx, ty) {
  const R = s.eye.r;
  const mx = n((bx + tx) / 2 - 2);
  const my = n((by + ty) / 2);
  const stalk = `M ${bx} ${by} Q ${mx} ${my} ${tx} ${ty}`;
  let g = `<g data-part="eye" data-px="${bx}" data-py="${by}">`;
  g += `<path d="${stalk}" stroke="${s.dark}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  g += `<path d="${stalk}" stroke="${s.body}" stroke-width="4.4" fill="none" stroke-linecap="round"/>`;
  g += `<circle cx="${tx}" cy="${ty}" r="${R}" fill="#fff" stroke="${OUT}" stroke-width="1.6"/>`;
  g += `<circle cx="${n(tx + R * 0.28)}" cy="${n(ty + R * 0.08)}" r="${n(R * 0.48)}" fill="#1d1d28"/>`;
  g += `<circle cx="${n(tx + R * 0.42)}" cy="${n(ty - R * 0.16)}" r="${n(R * 0.17)}" fill="#fff"/>`;
  if (s.lashes) g += `<path d="M ${n(tx + R * 0.6)} ${n(ty - R * 0.95)} l 3 -3 M ${n(tx + R * 0.95)} ${n(ty - R * 0.45)} l 4 -2 M ${n(tx - R * 0.1)} ${n(ty - R * 1.05)} l 1 -4" stroke="${OUT}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`;
  if (s.brows) g += `<path d="M ${n(tx - R * 1.1)} ${n(ty - R * 1.4)} L ${n(tx + R * 1)} ${n(ty - R * 0.6)}" stroke="${OUT}" stroke-width="2.5" stroke-linecap="round" fill="none"/>`;
  if (s.gear === 'glasses') g += `<circle cx="${tx}" cy="${ty}" r="${R + 3.2}" fill="#fff" fill-opacity=".18" stroke="${s.accent}" stroke-width="1.9"/>`;
  if (s.gear === 'sunglasses') g += `<ellipse cx="${tx}" cy="${ty}" rx="${R + 2.6}" ry="${R + 1.6}" fill="#14151c" stroke="${OUT}" stroke-width="1.4"/><path d="M ${n(tx - R * 0.6)} ${n(ty - R * 0.6)} l ${n(R * 0.7)} ${n(-R * 0.4)}" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>`;
  if (s.gear === 'goggles') g += `<circle cx="${tx}" cy="${ty}" r="${R + 3.4}" fill="${s.accent}" fill-opacity=".4" stroke="#2b2b35" stroke-width="2.4"/>`;
  return `${g}</g>`;
}

function mouthMarkup(s, my) {
  const y = (v) => n(v + my);
  const base = `M -10 ${y(-11)} Q -4 ${y(-2)} 3 ${y(-12)}`;
  let m = '';
  if (s.mouth === 'smile') m = `<path d="${base}" stroke="#3a1c1c" stroke-width="2" stroke-linecap="round" fill="none"/>`;
  else if (s.mouth === 'open') m = `<path d="${base} Z" fill="#3a1420" stroke="#3a1420" stroke-width="1.2" stroke-linejoin="round"/><ellipse cx="-4" cy="${y(-5.2)}" rx="3.6" ry="2" fill="#ff7c8f"/>`;
  else if (s.mouth === 'teeth') m = `<path d="${base} Z" fill="#3a1420" stroke="#3a1420" stroke-width="1.2" stroke-linejoin="round"/><rect x="-7.500" y="${y(-11)}" width="3.200" height="3.400" rx=".8" fill="#fff"/><rect x="-3.500" y="${y(-11.300)}" width="3.200" height="3.600" rx=".8" fill="#fff"/>`;
  if (s.blush) m += `<ellipse cx="-13" cy="${y(-12)}" rx="4" ry="2.600" fill="#ff6f91" opacity=".55"/>`;
  return m;
}

// Chig'anoq (va unga o'rnatilgan aksessuarlar) — birgalikda tebranadi
function shellMarkup(s, hatId) {
  const cx = -38;
  const cy = -30;
  const spiral = `M ${cx} ${cy} m -3 0 a 3 3 0 1 1 6 0 a 7 7 0 1 1 -14 0 a 12 12 0 1 1 24 0`;
  let g = `<g data-part="shell" data-px="${cx}" data-py="${cy}">`;
  g += `<circle cx="${cx}" cy="${cy}" r="23" fill="${s.shell}" stroke="${OUT}" stroke-width="1.8"/>`;
  g += `<path d="${spiral}" stroke="${s.shellDark}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  g += `<path d="M ${cx - 16} ${cy - 12} A 20 20 0 0 1 ${cx - 2} ${cy - 21}" stroke="#fff" stroke-opacity=".4" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  if (s.dots) g += [[-48, -38, 2.4], [-30, -42, 2], [-26, -26, 2.4], [-46, -22, 1.8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".85"/>`).join('');
  if (s.gear === 'bow' && !hatId) {
    g += `<g transform="translate(${cx} ${cy - 23})" fill="${s.accent}" stroke="${OUT}" stroke-width="1.3" stroke-linejoin="round"><path d="M 0 0 L -10 -7 L -10 7 Z"/><path d="M 0 0 L 10 -7 L 10 7 Z"/><circle r="3.2"/></g>`;
  }
  if (s.gear === 'spoiler' && !hatId) {
    g += `<g fill="${s.accent}" stroke="${OUT}" stroke-width="1.2"><rect x="-54" y="-66" width="36" height="5.500" rx="2"/><rect x="-50" y="-61" width="3.200" height="9"/><rect x="-26" y="-61" width="3.200" height="9"/></g>`;
    g += `<rect x="-54" y="-66" width="8" height="5.500" rx="2" fill="#ffd23f"/>`;
  }
  if (hatId) g += hatMarkup(hatId, cx + 2, cy - 22, 6, 0.9); // chig'anoq ustida, u bilan birga tebranadi
  return `${g}</g>`;
}

// Qurt va shapka: skin — id, "id:shapka" yoki qahramon obyekti. hat: undefined — avvalgi (asl) shapka,
// 'none' — shapkasiz, boshqa id — o'sha shapka.
export function resolveLook(skin, hat) {
  let s = skin;
  let h = hat;
  if (typeof skin === 'string') {
    const [id, fromLook] = skin.split(':');
    s = skinById(id);
    if (h === undefined) h = fromLook;
  }
  return { s, hatId: h === 'none' ? null : isHat(h) ? h : s.hat || null };
}

// "id" yoki "id:shapka" — tarmoq orqali ham shu ko'rinishda yuboriladi
export const makeLook = (skin, hat) => (hat ? `${skin}:${hat}` : skin);
export const HAT_NONE = 'none';

// Orqa fondagi yumshoq soya, tana yorug'ligi va naqsh
function bodyDecor(s, type) {
  const top = type === 'slug' ? -26 : -21;
  let g = '';
  g += `<path d="M ${type === 'slug' ? -58 : -50} ${top + 14} C -46 ${top + 5} -30 ${top + 1} -13 ${top + 3}" stroke="#fff" stroke-opacity=".32" stroke-width="3.600" fill="none" stroke-linecap="round"/>`;
  if (s.pattern === 'spots') {
    g += [[-56, -8, 2.6], [-47, -13, 2], [-36, -16, 3], [-26, -12, 2.2]].map(([x, y, r]) => `<circle cx="${x}" cy="${type === 'slug' ? y : y + 3}" r="${r}" fill="${s.dark}" opacity=".3"/>`).join('');
  } else if (s.pattern === 'stripes') {
    g += `<path d="M -54 -17 l 3 10 M -44 -20 l 3 13 M -34 -22 l 3 15 M -24 -23 l 3 16" stroke="${s.dark}" stroke-opacity=".32" stroke-width="3.200" stroke-linecap="round" fill="none"/>`;
  }
  return g;
}

// Qurtning to'liq SVG ichki matni (yer chizig'i y=0)
export function characterMarkup(skin, hat) {
  const { s, hatId } = resolveLook(skin, hat);
  const b = BODY[s.type];
  const by = b.top;
  const L = s.eye.stalk;
  let m = `<ellipse cx="-34" cy="1.500" rx="${s.type === 'slug' ? 42 : 36}" ry="3.400" fill="#16261a" opacity=".16"/>`;
  m += `<path d="${b.d}" fill="${s.body}" stroke="${OUT}" stroke-width="1.8" stroke-linejoin="round"/>`;
  m += bodyDecor(s, s.type);
  m += `<rect x="${b.foot[0]}" y="-7" width="${b.foot[1]}" height="7" rx="3.500" fill="${s.belly}" stroke="${OUT}" stroke-width="1.600"/>`;
  m += `<path d="M ${b.foot[0] + 8} -3.600 H ${b.foot[0] + b.foot[1] - 8}" stroke="#fff" stroke-opacity=".55" stroke-width="1.400" stroke-linecap="round"/>`;
  if (s.type === 'snail') m += shellMarkup(s, hatId);
  else if (hatId) m += hatMarkup(hatId, -27, by + 5, -10, 0.95); // boshning orqasida: ko'z poyalariga xalaqit bermaydi
  m += mouthMarkup(s, b.mouthY);
  m += eyeMarkup(s, -17, by + 1, -20, by - L) + eyeMarkup(s, -6, by + 2, -3, by - n(L * 0.9));
  return m;
}
// Tanlash kartalari va ro'yxatlar uchun mustaqil SVG (animatsiyasiz)
export function characterSvg(skin, width = 96, hat) {
  const { hatId } = resolveLook(skin, hat);
  const [vy, vh] = hatId ? [-80, 86] : [-68, 74]; // shapka bo'lsa tepada ko'proq joy
  const h = Math.round((width * vh) / 98);
  return `<svg class="skin-svg" width="${width}" height="${h}" viewBox="-86 ${vy} 98 ${vh}" aria-hidden="true">${characterMarkup(skin, hat)}</svg>`;
}
