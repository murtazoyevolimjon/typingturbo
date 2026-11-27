import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keyAction } from '../public/js/engine/keys.js';

const ev = (key, o = {}) => ({ key, ctrlKey: false, altKey: false, metaKey: false, getModifierState: () => false, ...o });

test('keyAction: oddiy tugmalar', () => {
  assert.deepEqual(keyAction(ev('a')), { kind: 'char', ch: 'a' });
  assert.deepEqual(keyAction(ev(' ')), { kind: 'space' });
  assert.deepEqual(keyAction(ev('Backspace')), { kind: 'back' });
  assert.deepEqual(keyAction(ev('Backspace', { ctrlKey: true })), { kind: 'word' });
});

test("keyAction: apostrof variantlari ' ga aylanadi", () => {
  for (const k of ['ʻ', '’', '`']) assert.deepEqual(keyAction(ev(k)), { kind: 'char', ch: "'" });
});

test('keyAction: Ctrl/Meta kombinatsiyalari va xizmat tugmalari e\'tiborsiz', () => {
  assert.equal(keyAction(ev('c', { ctrlKey: true })), null);
  assert.equal(keyAction(ev('r', { metaKey: true })), null);
  assert.equal(keyAction(ev('Shift')), null);
  assert.equal(keyAction(ev('F5')), null);
  assert.equal(keyAction(ev('Dead')), null);
});

test('keyAction: AltGr bilan yozilgan belgi ishlaydi', () => {
  const e = ev('@', { ctrlKey: true, altKey: true, getModifierState: (k) => k === 'AltGraph' });
  assert.deepEqual(keyAction(e), { kind: 'char', ch: '@' });
});
