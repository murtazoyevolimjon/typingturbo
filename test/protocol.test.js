import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, cleanSettings, cleanResult, parseMessage, DEFAULT_SETTINGS } from '../public/js/host/protocol.js';

test('cleanName: tozalaydi va qisqartiradi', () => {
  assert.equal(cleanName('  Ali   Vali '), 'Ali Vali');
  assert.equal(cleanName('x'.repeat(40)).length, 16);
  assert.equal(cleanName('   '), null);
  assert.equal(cleanName(undefined), null);
});

test('cleanSettings: chegaralar va noto\'g\'ri qiymatlar', () => {
  const langs = ['uz', 'en'];
  assert.equal(cleanSettings({ time: 2 }, DEFAULT_SETTINGS, langs).time, 5);
  assert.equal(cleanSettings({ time: 99999 }, DEFAULT_SETTINGS, langs).time, 600);
  assert.equal(cleanSettings({ time: 'abc' }, DEFAULT_SETTINGS, langs).time, DEFAULT_SETTINGS.time);
  assert.equal(cleanSettings({ lang: 'xx' }, DEFAULT_SETTINGS, langs).lang, 'uz');
  assert.equal(cleanSettings({ lang: 'en' }, DEFAULT_SETTINGS, langs).lang, 'en');
  assert.equal(cleanSettings({ rule: 'hack' }, DEFAULT_SETTINGS, langs).rule, DEFAULT_SETTINGS.rule);
  assert.equal(cleanSettings({ minAcc: 150 }, DEFAULT_SETTINGS, langs).minAcc, 100);
  assert.equal(cleanSettings({ punctuation: 1, numbers: 0 }, DEFAULT_SETTINGS, langs).punctuation, true);
  assert.deepEqual(cleanSettings(null, DEFAULT_SETTINGS, langs), DEFAULT_SETTINGS);
});

test('cleanResult: son bo\'lmagan qiymatlar nolga, oshiqchasi qisiladi', () => {
  const r = cleanResult({ wpm: 'x', acc: 500, keys: -4, correct: 12.6 }, [1, 'a', 3, 99999999]);
  assert.equal(r.wpm, 0);
  assert.equal(r.acc, 100);
  assert.equal(r.keys, 0);
  assert.equal(r.correct, 13);
  assert.deepEqual(r.snaps, [1, 0, 3, 100000]);
  assert.deepEqual(cleanResult(null, null).snaps, []);
});

test('parseMessage', () => {
  assert.deepEqual(parseMessage('{"t":"ping"}'), { t: 'ping' });
  assert.equal(parseMessage('nonsense'), null);
  assert.equal(parseMessage('{"x":1}'), null);
  assert.equal(parseMessage('[1,2]'), null);
});
