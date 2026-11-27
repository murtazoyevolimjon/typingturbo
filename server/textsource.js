// Poyga matnini serverda yaratadi (hamma o'yinchi bir xil matn oladi). Matnlar /data dan o'qiladi.
import fs from 'node:fs';
import path from 'node:path';
import { createGenerator, pickQuote, wordsFromText } from '../public/js/engine/textgen.js';
import { normalizeText } from '../public/js/engine/normalize.js';

const MAX_WPM_FOR_TEXT = 250; // matn shuncha tezlikka yetadigan uzunlikda bo'ladi

export class TextSource {
  constructor(dataDir) {
    const read = (f) => JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8'));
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
