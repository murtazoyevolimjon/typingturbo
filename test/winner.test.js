import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank, scoreOf } from '../public/js/host/winner.js';

const e = (name, o = {}) => ({ id: name, name, status: 'ok', wpm: 50, acc: 95, correct: 200, wrongKeys: 5, ...o });
const names = (list) => list.map((x) => x.name).join(',');

test('rank: eng yuqori WPM', () => {
  const r = rank([e('a', { wpm: 40 }), e('b', { wpm: 70 }), e('c', { wpm: 55 })], { rule: 'wpm' });
  assert.equal(names(r), 'b,c,a');
  assert.deepEqual(r.map((x) => x.rank), [1, 2, 3]);
});

test('rank: eng ko\'p to\'g\'ri harf (WPM emas)', () => {
  const r = rank([e('a', { wpm: 70, correct: 100 }), e('b', { wpm: 40, correct: 300 })], { rule: 'chars' });
  assert.equal(names(r), 'b,a');
});

test('rank: tezlik aniqlik bilan birga', () => {
  // a: 80 * 0.85 = 68, b: 70 * 0.98 = 68.6
  const r = rank([e('a', { wpm: 80, acc: 85 }), e('b', { wpm: 70, acc: 98 })], { rule: 'wpm_acc' });
  assert.equal(names(r), 'b,a');
  assert.equal(scoreOf(e('x', { wpm: 80, acc: 85 }), 'wpm_acc'), 68);
});

test('rank: tenglikda aniqlik, keyin kam xato', () => {
  const r = rank([
    e('a', { wpm: 60, acc: 92, wrongKeys: 9 }),
    e('b', { wpm: 60, acc: 96, wrongKeys: 4 }),
    e('c', { wpm: 60, acc: 92, wrongKeys: 3 }),
  ], { rule: 'wpm' });
  assert.equal(names(r), 'b,c,a');
});

test('rank: to\'liq teng bo\'lsa bir xil o\'rin', () => {
  const r = rank([e('a'), e('b'), e('c', { wpm: 10 })], { rule: 'wpm' });
  assert.deepEqual(r.map((x) => x.rank), [1, 1, 3]);
});

test('rank: minimal aniqlikdan past o\'rin olmaydi', () => {
  const r = rank([e('fast', { wpm: 90, acc: 70 }), e('ok', { wpm: 40, acc: 90 })], { rule: 'wpm', minAcc: 80 });
  assert.equal(names(r), 'ok,fast');
  assert.equal(r[0].rank, 1);
  assert.equal(r[1].rank, null);
  assert.equal(r[1].status, 'lowacc');
});

test('rank: shubhali va uzilganlar o\'rinsiz, oxirida', () => {
  const r = rank([
    e('bot', { wpm: 450 }),
    e('gone', { status: 'disconnected', wpm: 30 }),
    e('real', { wpm: 50 }),
  ], { rule: 'wpm' });
  assert.equal(names(r), 'real,bot,gone');
  assert.equal(r[1].status, 'suspicious');
  assert.equal(r[2].status, 'disconnected');
  assert.equal(r[1].rank, null);
});

test('rank: hamma pastda bo\'lsa hech kim g\'olib emas', () => {
  const r = rank([e('a', { acc: 50 }), e('b', { acc: 60 })], { minAcc: 80 });
  assert.ok(r.every((x) => x.rank === null));
});
