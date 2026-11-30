import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeTrack, textLength, fracOf, planLanes, TARGET_WPM } from '../public/js/worm/scale.js';
import { LANE_H, COMPACT_H } from '../public/js/worm/worm.js';

test('planLanes: 1 dan 30 gacha qurt noutbuk va proyektor ekraniga sig\'adi', () => {
  for (const [width, height] of [[820, 440], [920, 470], [920, 590], [980, 880]]) {
    for (let n = 1; n <= 30; n++) {
      const p = planLanes(n, width, height, LANE_H, COMPACT_H);
      const used = p.rows * (p.compact ? COMPACT_H : LANE_H) * p.u;
      assert.ok(used <= height + 0.5, `${n} qurt ${width}x${height}: ${used}`);
      assert.ok(p.rows * p.cols >= n, 'hamma qurtga qator bor');
      assert.ok(p.colW * p.cols + p.gap * (p.cols - 1) <= width + 0.5);
      assert.ok(p.compact ? p.colW - p.gutter > 200 : p.gutter === 0, 'qurt yuguradigan joy qoladi');
    }
  }
});

test('planLanes: kam qurtda oddiy ko\'rinish, ko\'pida ikki ustun, tor ekranda bitta ustun', () => {
  assert.equal(planLanes(4, 920, 470, LANE_H, COMPACT_H).compact, false);
  assert.equal(planLanes(30, 920, 470, LANE_H, COMPACT_H).cols, 2);
  assert.equal(planLanes(30, 360, 500, LANE_H, COMPACT_H).cols, 1);
});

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
