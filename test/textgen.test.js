import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGenerator, pickQuote, wordsFromText } from '../public/js/engine/textgen.js';

function seeded(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LIST = ['olma', 'anor', 'uzum', 'nok'];

test('generator: berilgan sonda, ro\'yxatdan, ketma-ket takrorsiz', () => {
  const next = createGenerator(LIST, {}, seeded(1));
  const w = next(200);
  assert.equal(w.length, 200);
  assert.ok(w.every((x) => LIST.includes(x)));
  for (let i = 1; i < w.length; i++) assert.notEqual(w[i], w[i - 1]);
});

test('generator: bir xil seed — bir xil matn (xonadagi hamma uchun)', () => {
  const a = createGenerator(LIST, { punctuation: true, numbers: true }, seeded(7))(50);
  const b = createGenerator(LIST, { punctuation: true, numbers: true }, seeded(7))(50);
  assert.deepEqual(a, b);
});

test('generator: punctuation — birinchi so\'z bosh harfli, nuqtadan keyin ham', () => {
  const w = createGenerator(LIST, { punctuation: true }, seeded(3))(300);
  assert.match(w[0], /^[A-Z"(]/);
  for (let i = 1; i < w.length; i++) {
    if (/[.?!]$/.test(w[i - 1])) assert.match(w[i], /^[A-Z"(]/);
  }
  assert.ok(w.some((x) => /[,.?!]/.test(x)));
});

test('generator: numbers — raqamlar aralashadi', () => {
  const w = createGenerator(LIST, { numbers: true }, seeded(5))(200);
  const nums = w.filter((x) => /^\d+$/.test(x));
  assert.ok(nums.length > 10 && nums.length < 70);
  assert.ok(nums.every((x) => !x.startsWith('0') && x.length <= 4));
});

test('generator: chaqiruvlar orasida holat saqlanadi', () => {
  const next = createGenerator(LIST, {}, seeded(9));
  const a = next(10), b = next(10);
  assert.notEqual(a[9], b[0]);
});

test('pickQuote: uzunlik guruhi va takrorlamaslik', () => {
  const quotes = [
    { text: 'a'.repeat(30) }, { text: 'b'.repeat(100) }, { text: 'c'.repeat(200) },
  ];
  assert.equal(pickQuote(quotes, 'short', seeded(1)).text[0], 'a');
  assert.equal(pickQuote(quotes, 'medium', seeded(1)).text[0], 'b');
  assert.equal(pickQuote(quotes, 'long', seeded(1)).text[0], 'c');
  for (let i = 0; i < 20; i++) assert.notEqual(pickQuote(quotes, 'all', seeded(i), 'a'.repeat(30)).text[0], 'a');
});

test('wordsFromText: normallashtiradi', () => {
  assert.deepEqual(wordsFromText("  Oʻzbek   tili\nchiroyli "), ["O'zbek", 'tili', 'chiroyli']);
});
