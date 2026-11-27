import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateOffset } from '../public/js/rooms/clock.js';

test('estimateOffset: simmetrik tarmoqda aniq farq', () => {
  // mijoz soati serverdan 5000 ms orqada; RTT 20 ms
  const r = estimateOffset([{ c0: 1000, c1: 1020, s: 6010 }]);
  assert.equal(r.offset, 5000);
  assert.equal(r.rtt, 20);
});

test('estimateOffset: eng kichik RTT tanlanadi', () => {
  const r = estimateOffset([
    { c0: 0, c1: 200, s: 5300 },   // sekin, noaniq
    { c0: 1000, c1: 1010, s: 6005 }, // tez
    { c0: 2000, c1: 2100, s: 7090 },
  ]);
  assert.equal(r.rtt, 10);
  assert.equal(r.offset, 5000);
});

test('estimateOffset: bo\'sh yoki noto\'g\'ri namunalar', () => {
  assert.equal(estimateOffset([]), null);
  assert.equal(estimateOffset([{ c0: 10, c1: 5, s: 0 }]), null);
});
