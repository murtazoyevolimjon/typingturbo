import { normalizeText } from './normalize.js';

// Matn generatori: next(n) chaqirilganda n ta yangi so'z beradi.
// Holat (bosh harf, oxirgi so'z) chaqiruvlar orasida saqlanadi — time rejimida matn cho'zilganda uzilish bo'lmaydi.
export function createGenerator(list, { punctuation = false, numbers = false } = {}, rng = Math.random) {
  let capNext = punctuation;
  let last = '';

  return function next(n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      let w;
      const isNum = numbers && rng() < 0.15;
      if (isNum) {
        const len = 1 + Math.floor(rng() * 4);
        w = String(Math.floor(rng() * 9 * 10 ** (len - 1)) + 10 ** (len - 1));
      } else {
        do { w = list[Math.floor(rng() * list.length)]; } while (w === last && list.length > 1);
      }
      last = w;

      if (punctuation) {
        if (capNext && !isNum) { w = w[0].toUpperCase() + w.slice(1); capNext = false; }
        const r = rng();
        if (r < 0.08) { w += '.'; capNext = true; }
        else if (r < 0.18) w += ',';
        else if (r < 0.2) { w += '?'; capNext = true; }
        else if (r < 0.22) { w += '!'; capNext = true; }
        else if (r < 0.25) w = `"${w}"`;
        else if (r < 0.27) w = `(${w})`;
      }
      out.push(w);
    }
    return out;
  };
}

export const QUOTE_LENGTHS = {
  all: [0, Infinity],
  short: [0, 70],
  medium: [70, 140],
  long: [140, Infinity],
};

// Iqtibosni uzunlik guruhi bo'yicha tanlaydi; oxirgisini takrorlamaydi.
export function pickQuote(quotes, length = 'all', rng = Math.random, lastText = '') {
  const [lo, hi] = QUOTE_LENGTHS[length] || QUOTE_LENGTHS.all;
  let pool = quotes.filter((q) => q.text.length >= lo && q.text.length < hi);
  if (!pool.length) pool = quotes;
  if (pool.length > 1) pool = pool.filter((q) => q.text !== lastText);
  return pool[Math.floor(rng() * pool.length)];
}

export function wordsFromText(text) {
  return normalizeText(text).split(' ').filter(Boolean);
}
