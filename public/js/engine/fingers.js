// Klaviatura sxemasi va barmoqlar xaritasi (QWERTY). DOM'ga bog'liq emas.
// Barmoqlar: 0 chap jimjiloq, 1 chap nomsiz, 2 chap o'rta, 3 chap ko'rsatkich, 4 chap bosh barmoq,
//            5 o'ng bosh barmoq, 6 o'ng ko'rsatkich, 7 o'ng o'rta, 8 o'ng nomsiz, 9 o'ng jimjiloq.
export const FINGERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

const GROUPS = [
  [0, '`1qaz'], [1, '2wsx'], [2, '3edc'], [3, '45rtfgvb'],
  [6, '67yuhjnm'], [7, '8ik,'], [8, '9ol.'], [9, "0p;/-[]='\\"],
];
// Barmoq -> o'sha ustundagi tugmalar (Xarita ekrani uchun)
export const FINGER_KEYS = Object.fromEntries([...GROUPS, [4, ' '], [5, ' ']].map(([f, k]) => [f, [...k]]));
const FINGER_OF = new Map();
for (const [f, keys] of GROUPS) for (const k of keys) FINGER_OF.set(k, f);

// Tugma nomlari: modifikatorlar uchun
const MODS = { tab: 0, caps: 0, shiftL: 0, enter: 9, back: 9, shiftR: 9, space: 5 };

const SHIFTED = {
  '~': '`', '!': '1', '@': '2', '#': '3', $: '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0',
  _: '-', '+': '=', '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/',
};

// Sxema: har bir qator 30 ustunli to'r; w — tugma kengligi (ustun). Spacer — { gap: n }.
const row = (chars, before = [], after = []) => [...before, ...[...chars].map((k) => ({ k, w: 2 })), ...after];
const mod = (k, w) => ({ k, w, mod: true });
export const LAYOUT = [
  row('`1234567890-=', [], [mod('back', 4)]),
  row('qwertyuiop[]', [mod('tab', 3)], [{ k: '\\', w: 3 }]),
  row("asdfghjkl;'", [mod('caps', 4)], [mod('enter', 4)]),
  row('zxcvbnm,./', [mod('shiftL', 5)], [mod('shiftR', 5)]),
  [{ gap: 8 }, mod('space', 14), { gap: 8 }],
];

export const HOME_KEYS = ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'];

// Belgi -> { key, shift }: "A" -> { key: 'a', shift: true }, "?" -> { key: '/', shift: true }
export function baseKey(ch) {
  if (ch === ' ') return { key: 'space', shift: false };
  if (ch in SHIFTED) return { key: SHIFTED[ch], shift: true };
  const lower = ch.toLowerCase();
  return { key: lower, shift: lower !== ch };
}

// Qaysi barmoq bilan bosiladi (noma'lum belgi uchun null)
export function fingerOf(ch) {
  const { key } = baseKey(ch);
  if (key in MODS) return MODS[key];
  return FINGER_OF.has(key) ? FINGER_OF.get(key) : null;
}

// Katta harf uchun qarama-qarshi qo'ldagi Shift tugmasi
export function shiftKeyFor(finger) {
  return finger <= 4 ? 'shiftR' : 'shiftL';
}

// Klaviaturada ko'rsatiladigan maqsad: { key, finger, shift: shiftKey | null }
export function targetFor(ch) {
  const { key, shift } = baseKey(ch);
  const finger = fingerOf(ch);
  if (finger === null) return null;
  return { key, finger, shift: shift ? shiftKeyFor(finger) : null };
}

// Belgilar to'plamini barmoqlar bo'yicha guruhlaydi: [{ finger, keys: [...] }], chapdan o'ngga
export function groupByFinger(chars) {
  const by = new Map();
  for (const ch of chars) {
    const f = fingerOf(ch);
    if (f === null) continue;
    if (!by.has(f)) by.set(f, []);
    if (!by.get(f).includes(ch)) by.get(f).push(ch);
  }
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([finger, keys]) => ({ finger, keys }));
}
// Klaviatura sxemasidagi tugma nomi (data-k) bo'yicha barmoq: 'f', ';', 'tab', 'shiftL', 'space'
export function fingerOfKey(k) {
  if (k in MODS) return MODS[k];
  return FINGER_OF.has(k) ? FINGER_OF.get(k) : null;
}