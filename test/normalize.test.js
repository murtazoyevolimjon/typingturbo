import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeChar, normalizeText } from '../public/js/engine/normalize.js';

test("normalizeChar: barcha apostrof variantlari bitta ' ga aylanadi", () => {
  for (const c of ["'", 'ʻ', 'ʼ', '’', '‘', '`', '´']) {
    assert.equal(normalizeChar(c), "'");
  }
  assert.equal(normalizeChar('a'), 'a');
  assert.equal(normalizeChar('“'), '"');
});

test('rus tili: «ё» va «е» bir xil hisoblanadi', () => {
  assert.equal(normalizeChar('ё'), 'е');
  assert.equal(normalizeChar('Ё'), 'Е');
  assert.equal(normalizeText('Ещё — лёгкий ёж'), 'Еще - легкий еж');
  assert.equal(normalizeChar('ж'), 'ж');
});

test("normalizeText: o'zbekcha matn", () => {
  assert.equal(normalizeText('Oʻzbekiston  g’alaba\n qozondi'), "O'zbekiston g'alaba qozondi");
  assert.equal(normalizeText('  a – b '), 'a - b');
});
