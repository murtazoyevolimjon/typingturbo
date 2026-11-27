import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wpmOf, accuracyOf, consistency, levelFor, buildSeries, summarize, errorList } from '../public/js/engine/stats.js';

test('wpmOf: 5 belgi = 1 so\'z', () => {
  assert.equal(wpmOf(150, 30), 60);
  assert.equal(wpmOf(50, 60), 10);
  assert.equal(wpmOf(10, 0), 0);
});

test('accuracyOf', () => {
  assert.equal(accuracyOf(100, 0), 100);
  assert.equal(accuracyOf(100, 5), 95);
  assert.equal(accuracyOf(0, 0), 0);
});

test('consistency: tekis tezlik 100 ga yaqin, notekis past', () => {
  assert.equal(consistency([60, 60, 60, 60]), 100);
  assert.equal(consistency([60]), 100);
  assert.ok(consistency([20, 100, 20, 100]) < 50);
  assert.ok(consistency([58, 62, 60, 61]) > 90);
});

test('levelFor: chegaralar', () => {
  assert.equal(levelFor(0).label, 'Boshlovchi');
  assert.equal(levelFor(29.9).label, 'Boshlovchi');
  assert.equal(levelFor(30).label, "O'rta");
  assert.equal(levelFor(50).label, 'Tez');
  assert.equal(levelFor(79).label, 'Tez');
  assert.equal(levelFor(80).label, 'Usta');
  assert.equal(levelFor(200).label, 'Usta');
});

test('buildSeries: har soniyadagi raw va xatolar', () => {
  const s = buildSeries([
    { t: 1, correct: 5, keys: 5, wrong: 0 },
    { t: 2, correct: 15, keys: 16, wrong: 1 },
    { t: 3, correct: 25, keys: 26, wrong: 1 },
  ]);
  assert.equal(s.length, 3);
  assert.equal(s[0].raw, 60);   // 5 belgi / 1 s
  assert.equal(s[1].raw, 132);  // 11 belgi / 1 s
  assert.equal(s[1].err, 1);
  assert.equal(s[2].err, 0);
  assert.equal(s[2].wpm, 100);  // 25 belgi / 3 s kumulyativ
});

test('buildSeries: juda qisqa oxirgi bo\'lakni tashlaydi', () => {
  const s = buildSeries([
    { t: 1, correct: 5, keys: 5, wrong: 0 },
    { t: 1.2, correct: 6, keys: 6, wrong: 0 },
  ]);
  assert.equal(s.length, 1);
});

test('summarize', () => {
  const r = summarize({
    elapsed: 30, correctChars: 150, keys: 160, wrongKeys: 8,
    counts: { correct: 150, incorrect: 8, extra: 0, missed: 0 },
    samples: [{ t: 15, correct: 75, keys: 80, wrong: 4 }, { t: 30, correct: 150, keys: 160, wrong: 8 }],
    errChars: { a: 3, "o'": 1 },
  });
  assert.equal(r.wpm, 60);
  assert.equal(r.raw, 64);
  assert.equal(r.acc, 95);
  assert.equal(r.consistency, 100);
  assert.equal(r.errList[0].ch, 'a');
});

test('errorList: tartib va limit', () => {
  const l = errorList({ a: 1, b: 5, c: 3 }, 2);
  assert.deepEqual(l.map((e) => e.ch), ['b', 'c']);
});
