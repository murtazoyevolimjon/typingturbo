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

test("normalizeText: nusxalangan matndagi yozib bo'lmaydigan belgilar", () => {
  const ch = (...codes) => String.fromCharCode(...codes);
  const [open, close, dots] = [ch(0xab), ch(0xbb), ch(0x2026)];
  assert.equal(normalizeText(`${open}go‘zal${close} yurt${dots}`), "\"go'zal\" yurt...");
  // yumshoq defis, nol kenglikdagi bo'shliq, BOM, matematik minus, uzilmas defis
  const dirty = `to${ch(0xad)}g’ri${ch(0x200b)} yoʻl${ch(0xfeff)} ${ch(0x2212)} ${ch(0x2011)}`;
  assert.equal(normalizeText(dirty), "tog'ri yo'l - -");
  assert.equal(normalizeChar(open), '"');
});
