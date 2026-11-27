import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeText } from '../public/js/engine/normalize.js';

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
    }
  });
}
