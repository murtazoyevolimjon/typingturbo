import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeText } from '../public/js/engine/normalize.js';
import { QUOTE_LENGTHS } from '../public/js/engine/textgen.js';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data');
const read = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
const meta = read('meta.json');

for (const lang of meta.languages) {
  test(`data: ${lang.id} so'zlar`, () => {
    const { words } = read(lang.words);
    assert.ok(words.length >= 100, 'kamida 100 ta so\'z');
    assert.equal(new Set(words).size, words.length, 'takrorlangan so\'z bor');
    for (const w of words) {
      assert.ok(w && !/\s/.test(w), `bo'sh joy: "${w}"`);
      assert.equal(normalizeText(w), w, `normallashmagan: "${w}"`);
    }
  });

  test(`data: ${lang.id} iqtiboslar`, () => {
    const { quotes } = read(lang.quotes);
    assert.ok(quotes.length >= 5);
    for (const q of quotes) {
      assert.ok(q.text.length > 0);
      assert.equal(normalizeText(q.text), q.text, `normallashmagan: "${q.text}"`);
      // faqat klaviaturada yoziladigan belgilar
      assert.match(q.text, lang.id === 'ru' ? /^[а-яА-Я0-9 .,!?;:'"()-]+$/ : /^[\x20-\x7e]+$/, q.text);
    }
    assert.equal(new Set(quotes.map((q) => q.text)).size, quotes.length, 'takrorlangan iqtibos bor');
    // har bir uzunlik tugmasida tanlov bo'lsin: aks holda "uzun" qisqa matn beradi yoki bir xil matn qaytadi
    for (const len of ['short', 'medium', 'long']) {
      const [lo, hi] = QUOTE_LENGTHS[len];
      const n = quotes.filter((q) => q.text.length >= lo && q.text.length < hi).length;
      assert.ok(n >= 5, `${len}: ${n} ta, kamida 5 ta kerak`);
    }
  });
}
