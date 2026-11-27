import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDuration, shortDuration, formatClock } from '../public/js/engine/timeparse.js';

test('parseDuration: turli formatlar', () => {
  const cases = { '90': 90, '90s': 90, '2m': 120, '1m30s': 90, '1m 30s': 90, '1M30S': 90, '1:30': 90, '10m': 600, '5': 5, '45sec': 45, '2min': 120 };
  for (const [input, sec] of Object.entries(cases)) {
    assert.deepEqual(parseDuration(input), { ok: true, seconds: sec }, input);
  }
});

test('parseDuration: chegaralar', () => {
  assert.equal(parseDuration('4').error, 'min');
  assert.equal(parseDuration('0').error, 'min');
  assert.equal(parseDuration('601').error, 'max');
  assert.equal(parseDuration('11m').error, 'max');
  assert.equal(parseDuration('99999999999999999999').error, 'max');
});

test('parseDuration: noto\'g\'ri kiritish', () => {
  for (const bad of ['abc', 'm', 's', '1m30', '1.5', '-5', '1:75', '1h']) {
    assert.equal(parseDuration(bad).error, 'format', bad);
  }
  assert.equal(parseDuration('').error, 'empty');
  assert.equal(parseDuration(null).error, 'empty');
});

test('shortDuration', () => {
  assert.equal(shortDuration(90), '1m30s');
  assert.equal(shortDuration(120), '2m');
  assert.equal(shortDuration(45), '45s');
});

test('formatClock', () => {
  assert.equal(formatClock(45), '45');
  assert.equal(formatClock(59.2), '1:00');
  assert.equal(formatClock(90), '1:30');
  assert.equal(formatClock(600), '10:00');
  assert.equal(formatClock(-3), '0');
});
