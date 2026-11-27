import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeTrack, textLength, fracOf, TARGET_WPM } from '../public/js/worm/scale.js';

test('timeTrack: 40 WPM maqsadi 30 soniyada 100 belgi', () => {
  const { target, max } = timeTrack(30);
  assert.equal(TARGET_WPM, 40);
  assert.equal(target, 100);
  assert.equal(max, 250);
});

test('textLength: probellar bilan', () => {
  assert.equal(textLength(['ab', 'cde', 'f']), 8);
  assert.equal(textLength(['ab']), 2);
  assert.equal(textLength([]), 0);
});

test('fracOf: 0..1 ga qisiladi', () => {
  assert.equal(fracOf(50, 100), 0.5);
  assert.equal(fracOf(500, 100), 1);
  assert.equal(fracOf(-5, 100), 0);
  assert.equal(fracOf(5, 0), 0);
});
