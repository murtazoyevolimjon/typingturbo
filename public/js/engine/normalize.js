// Apostrof va qo'shtirnoq variantlarini bitta belgiga keltiradi:
// ' ʻ ʼ ‘ ’ ‛ ′ ` ´  ->  '     va     “ ” „  ->  "
const APOS = /[ʻʼ‘’‛′`´]/g;
const QUOTE = /[“”„]/g;
const DASH = /[–—]/g;
// Rus tilida «ё» ni «е» deb yozish keng tarqalgan: ikkalasi ham to'g'ri hisoblanadi
const YO = /[ёЁ]/g;
const yo = (c) => (c === 'Ё' ? 'Е' : 'е');

export function normalizeChar(c) {
  return c.replace(APOS, "'").replace(QUOTE, '"').replace(YO, yo);
}

export function normalizeText(s) {
  return String(s)
    .replace(APOS, "'")
    .replace(QUOTE, '"')
    .replace(YO, yo)
    .replace(DASH, '-')
    .replace(/\s+/g, ' ')
    .trim();
}
