import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dictionaries, t, setLang, getLang, detectLang, LANGS } from '../public/js/i18n/index.js';
import { describeDuration, durationFeedback, countFeedback } from '../public/js/i18n/format.js';
import { ru as plRu } from '../public/js/i18n/plural.js';
import { SKIN_IDS } from '../public/js/worm/skins.js';

const SAMPLE = { n: 3, ok: 2, total: 5, rule: 'x', d: '30s', wpm: 40, done: 2, min: 90 };

test('tarjimalar: uch tilda kalitlar to\'liq mos keladi', () => {
  const base = Object.keys(dictionaries.uz).sort();
  for (const id of ['en', 'ru']) {
    const keys = Object.keys(dictionaries[id]).sort();
    assert.deepEqual(base.filter((k) => !keys.includes(k)), [], `${id}: tarjimasi yo'q kalitlar`);
    assert.deepEqual(keys.filter((k) => !base.includes(k)), [], `${id}: ortiqcha kalitlar`);
  }
});

test('tarjimalar: bo\'sh yoki xato qiymat yo\'q, funksiyalar satr qaytaradi', () => {
  for (const [id, dict] of Object.entries(dictionaries)) {
    for (const [key, v] of Object.entries(dict)) {
      const s = typeof v === 'function' ? v(SAMPLE) : v;
      assert.equal(typeof s, 'string', `${id}.${key}`);
      assert.ok(s.length > 0, `${id}.${key}: bo'sh`);
      assert.ok(!/undefined|NaN|\[object/.test(s), `${id}.${key}: ${s}`);
    }
  }
});

test('tarjimalar: chap paneldagi bo\'lim nomlari bir tilda takrorlanmaydi', () => {
  for (const [id, dict] of Object.entries(dictionaries)) {
    const names = ['nav.practice', 'nav.compete', 'nav.train', 'pref.title'].map((k) => dict[k]);
    assert.equal(new Set(names).size, names.length, `${id}: ${names.join(' / ')}`);
  }
});

test('tarjimalar: har bir qahramon uchun nom va tavsif', () => {
  for (const id of SKIN_IDS) {
    for (const lang of ['uz', 'en', 'ru']) {
      assert.ok(dictionaries[lang][`skin.${id}.name`], `${lang}: ${id} nomi`);
      assert.ok(dictionaries[lang][`skin.${id}.tag`], `${lang}: ${id} tavsifi`);
    }
  }
});

test('t(): til almashadi, o\'rinbosarlar va zaxira kalit', () => {
  setLang('uz', { persist: false });
  assert.equal(t('nav.practice'), 'Mashq');
  setLang('en', { persist: false });
  assert.equal(t('nav.practice'), 'Practice');
  assert.equal(getLang(), 'en');
  setLang('ru', { persist: false });
  assert.equal(t('nav.practice'), 'Практика');
  assert.equal(t('yo\'q.kalit'), 'yo\'q.kalit');
  setLang('xx', { persist: false });
  assert.equal(getLang(), 'ru'); // noma'lum til e'tiborsiz
  setLang('uz', { persist: false });
});

test('rus tilida ko\'plik shakllari', () => {
  const f = (n) => plRu(n, 'слово', 'слова', 'слов');
  assert.deepEqual([1, 2, 4, 5, 11, 12, 21, 22, 25, 100, 101].map(f),
    ['слово', 'слова', 'слова', 'слов', 'слов', 'слов', 'слово', 'слова', 'слов', 'слов', 'слово']);
});

test('describeDuration: uch tilda', () => {
  setLang('uz', { persist: false });
  assert.equal(describeDuration(90), '1 daqiqa 30 soniya');
  assert.equal(describeDuration(120), '2 daqiqa');
  assert.equal(describeDuration(45), '45 soniya');
  setLang('en', { persist: false });
  assert.equal(describeDuration(90), '1 minute 30 seconds');
  assert.equal(describeDuration(125), '2 minutes 5 seconds');
  setLang('ru', { persist: false });
  assert.equal(describeDuration(90), '1 минута 30 секунд');
  assert.equal(describeDuration(125), '2 минуты 5 секунд');
  assert.equal(describeDuration(21), '21 секунда');
  setLang('uz', { persist: false });
});

test('modal tushuntirishlari: duration va count', () => {
  setLang('uz', { persist: false });
  assert.deepEqual(durationFeedback('1m30s'), { ok: true, value: 90, text: '1 daqiqa 30 soniya' });
  assert.match(durationFeedback('3').text, /Kamida 5/);
  assert.equal(durationFeedback('').text, '');
  assert.equal(countFeedback('25').value, 25);
  assert.equal(countFeedback('0').ok, false);
  assert.equal(countFeedback('5000').ok, false);
  setLang('ru', { persist: false });
  assert.match(durationFeedback('3').text, /Не меньше 5/);
  assert.equal(countFeedback('x').text, 'Введите только цифры');
  assert.equal(countFeedback('25').text, '25 слов');
  setLang('uz', { persist: false });
});

test('detectLang: saqlangan tanlov, brauzer tili, zaxira', () => {
  assert.equal(detectLang('ru', 'en-US'), 'ru');
  assert.equal(detectLang(null, 'ru-RU'), 'ru');
  assert.equal(detectLang(null, 'en-GB'), 'en');
  assert.equal(detectLang(null, 'uz-UZ'), 'uz');
  assert.equal(detectLang(null, 'de-DE'), 'uz');
  assert.equal(detectLang('xx', 'ru'), 'ru');
  assert.equal(LANGS.length, 3);
});
