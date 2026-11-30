import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, String(v)); } };
const { loadSettings, submitResult, getRecord, getTrain, saveLesson } = await import('../public/js/storage.js');

beforeEach(() => store.clear());

test("buzilgan saqlangan ma'lumot o'yinni to'xtatmaydi", () => {
  for (const junk of ['null', '5', '"x"', '[]', '{}', 'buzilgan{']) {
    store.clear();
    for (const k of ['settings', 'records', 'history', 'train']) store.set(`tq.${k}`, junk);
    assert.equal(loadSettings().mode, 'time', junk);
    assert.equal(getRecord('words:10:uz:'), null, junk);
    assert.deepEqual(getTrain(), {}, junk);
    assert.equal(submitResult('words:10:uz:', { wpm: 40, acc: 99, raw: 41 }).isRecord, true, junk);
    assert.equal(getRecord('words:10:uz:').wpm, 40, junk);
    assert.equal(saveLesson('letters1', { acc: 96, wpm: 20 }).stars, 2, junk);
  }
});

test("o'z matni satr bo'lmasa, o'z matni rejimi yoqilmaydi", () => {
  store.set('tq.settings', JSON.stringify({ mode: 'custom', customText: 5 }));
  const s = loadSettings();
  assert.equal(s.customText, '');
  assert.equal(s.mode, 'time');
});
