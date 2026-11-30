// Poyga matnini xona egasi yaratadi (hamma o'yinchi bir xil matn oladi). Matnlar data/ fayllaridan o'qiladi:
// Node serveri ularni diskdan, brauzerdagi host esa saytdan yuklaydi.
import { createGenerator, pickQuote, wordsFromText } from '../engine/textgen.js';
import { normalizeText } from '../engine/normalize.js';

const MAX_WPM_FOR_TEXT = 250; // matn shuncha tezlikka yetadigan uzunlikda bo'ladi

export class TextSource {
  // read(faylNomi) -> tayyor JSON
  constructor(read) {
    this.languages = read('meta.json').languages;
    this.data = {};
    for (const l of this.languages) {
      this.data[l.id] = {
        words: read(l.words).words.map(normalizeText).filter((w) => w && !w.includes(' ')),
        quotes: read(l.quotes).quotes.map((q) => ({ ...q, text: normalizeText(q.text) })),
      };
    }
  }

  ids() { return this.languages.map((l) => l.id); }

  generate({ lang, textType, time, punctuation, numbers }, rng = Math.random) {
    const d = this.data[lang] || this.data[this.languages[0].id];
    const need = Math.max(120, Math.ceil((time / 60) * MAX_WPM_FOR_TEXT) + 60);
    if (textType === 'quote') {
      const out = [];
      let last = '';
      while (out.length < need) {
        const q = pickQuote(d.quotes, 'all', rng, last);
        last = q.text;
        out.push(...wordsFromText(q.text));
      }
      return out;
    }
    return createGenerator(d.words, { punctuation, numbers }, rng)(need);
  }
}

// Brauzer uchun: hamma matn fayllarini oldindan yuklab, TextSource yaratadi.
// fetchJson(faylNomi) -> Promise<JSON>
export async function loadTextSource(fetchJson) {
  const meta = await fetchJson('meta.json');
  const files = new Map([['meta.json', meta]]);
  const names = meta.languages.flatMap((l) => [l.words, l.quotes]);
  await Promise.all(names.map(async (f) => files.set(f, await fetchJson(f))));
  return new TextSource((f) => files.get(f));
}
