import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUT, FINGER_KEYS, fingerOf, fingerOfKey, targetFor, baseKey, groupByFinger, HOME_KEYS } from '../public/js/engine/fingers.js';
import { levels, allLessons, lessonById, nextLesson, hasIntro, drillWords, drillSequence, starsFor, GROUP_IDS } from '../public/js/engine/lessons.js';
import { Drill } from '../public/js/engine/drill.js';

const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

test('fingers: asosiy qator va probel', () => {
  assert.equal(fingerOf('a'), 0);
  assert.equal(fingerOf('f'), 3);
  assert.equal(fingerOf('j'), 6);
  assert.equal(fingerOf(';'), 9);
  assert.equal(fingerOf(' '), 5);
  assert.deepEqual(HOME_KEYS.map(fingerOf), [0, 1, 2, 3, 6, 7, 8, 9]);
});

test('fingers: katta harf, belgi va apostrof', () => {
  assert.equal(fingerOf('A'), 0);
  assert.deepEqual(baseKey('?'), { key: '/', shift: true });
  assert.deepEqual(targetFor('A'), { key: 'a', finger: 0, shift: 'shiftR' }); // chap qo'l harfi — o'ng Shift
  assert.deepEqual(targetFor('P'), { key: 'p', finger: 9, shift: 'shiftL' });
  assert.deepEqual(targetFor("'"), { key: "'", finger: 9, shift: null });
  assert.equal(targetFor('ы'), null);
});

test('fingers: sxema 30 ustun va hamma tugmada barmoq bor', () => {
  for (const r of LAYOUT) assert.equal(r.reduce((n, c) => n + (c.gap || c.w), 0), 30);
  for (const c of LAYOUT.flat().filter((x) => x.k)) assert.notEqual(fingerOfKey(c.k), null, c.k);
  for (const ch of 'abcdefghijklmnopqrstuvwxyz0123456789') assert.notEqual(fingerOf(ch), null, ch);
});

test('fingers: tugma nomi bo\'yicha barmoq, xarita va guruhlash', () => {
  assert.equal(fingerOfKey('shiftL'), 0);
  assert.equal(fingerOfKey('shiftR'), 9);
  assert.equal(fingerOfKey('space'), 5);
  assert.equal(fingerOfKey('q'), 0);
  assert.deepEqual(FINGER_KEYS[1], ['2', 'w', 's', 'x']);
  assert.deepEqual(groupByFinger([...'rtgvb']), [{ finger: 3, keys: ['r', 't', 'g', 'v', 'b'] }]);
  assert.deepEqual(groupByFinger(['!', 'a', 'A']).map((g) => g.finger), [0]); // "!" — 1 tugmasi, chap jimjiloq
});

test('lessons: 3 bo\'lim, id noyob, ko\'rsatma xiralashadi va oxirida yo\'qoladi', () => {
  assert.deepEqual(levels().map((l) => l.id), GROUP_IDS);
  const all = allLessons();
  assert.equal(all.length, 20);
  assert.equal(new Set(all.map((l) => l.id)).size, all.length);
  for (const g of levels()) {
    const a = g.lessons.map((l) => l.assist);
    assert.equal(a.at(-1), 0, `${g.id}: oxirgi dars ko'rsatmasiz`);
    assert.ok(a.every((v, i) => i === 0 || v <= a[i - 1]), `${g.id}: ko'rsatma kamayadi`);
    assert.ok(a[0] > 0, `${g.id}: birinchi dars ko'rsatma bilan`);
  }
  for (const l of all.filter((x) => x.kind === 'letters' || x.kind === 'numbers')) {
    for (const k of l.keys) assert.ok(l.pool.includes(k), `${l.id}: ${k}`);
  }
  assert.deepEqual(lessonById('letters1').keys, ['f', 'j']);
  assert.equal(lessonById('nope'), null);
});

test('lessons: harf darslari barmoq-barmoq, har bir harf bir marta o\'rgatiladi', () => {
  const taught = levels()[0].lessons.filter((l) => l.kind === 'letters').flatMap((l) => l.keys);
  assert.equal(new Set(taught).size, taught.length);
  for (const ch of 'abcdefghijklmnopqrstuvwxyz') assert.ok(taught.includes(ch), ch);
  assert.deepEqual(groupByFinger(lessonById('letters2').keys).map((g) => g.finger), [2, 7]); // D (chap o'rta), K (o'ng o'rta)
  assert.equal(levels()[1].lessons.filter((l) => l.kind === 'numbers').flatMap((l) => l.keys).sort().join(''), '0123456789');
  assert.ok(hasIntro(lessonById('letters1')) && !hasIntro(lessonById('letters10')) && !hasIntro(lessonById('symbols4')));
});

test('lessons: har bir dars mashq so\'zlari beradi, ruxsat etilgan belgilardan', () => {
  for (const l of allLessons()) {
    const w = drillWords(l, { rng: seeded(7) });
    assert.ok(w.length >= 20, l.id);
    assert.ok(w.every((x, i) => x && x !== w[i - 1]), `${l.id}: bo'sh yoki ketma-ket takror`);
    if (l.kind === 'letters' || l.kind === 'numbers') {
      for (const x of w) {
        assert.ok([...x].every((c) => l.pool.includes(c)), `${l.id}: ${x}`);
        assert.ok(l.keys.some((k) => x.includes(k)), `${l.id}: "${x}" yangi tugmasiz`);
      }
    }
  }
});

test('lessons: katta harf, tinish va boshqa belgilar, aralash', () => {
  const caps = drillWords(lessonById('symbols1'), { rng: seeded(3), count: 40 });
  assert.ok(caps.some((w) => /^[A-Z]/.test(w)));
  const punct = drillWords(lessonById('symbols2'), { rng: seeded(3), count: 40 });
  assert.ok(punct.every((w) => /['.,/-]/.test(w)), punct.join(' '));
  const sym = drillWords(lessonById('symbols3'), { rng: seeded(3), count: 40 });
  assert.ok(sym.every((w) => /[!?:"()]/.test(w)), sym.join(' '));
  const mixed = drillWords(lessonById('symbols4'), { rng: seeded(3), count: 60 }).join(' ');
  assert.ok(/\d/.test(mixed) && /[a-z]/.test(mixed) && /[A-Z]/.test(mixed));
  assert.ok(drillWords(lessonById('numbers1'), { rng: seeded(1) }).every((w) => /^\d+$/.test(w)));
});

test('lessons: mos haqiqiy so\'zlar aralashadi, mos kelmaydiganlari aralashmaydi', () => {
  const l = lessonById('letters10'); // barcha harflar takrori
  const real = ['salad', 'flask', 'glass', 'adds', 'dads', 'fall', 'hall', 'kids', 'house', "o'z"];
  const w = drillWords(l, { rng: seeded(5), realWords: real, count: 30 });
  assert.ok(w.some((x) => real.includes(x)));
  assert.ok(!w.includes("o'z")); // apostrofli so'z harf mashqiga kirmaydi
  const early = drillWords(lessonById('letters2'), { rng: seeded(5), realWords: real, count: 30 });
  assert.ok(!early.includes('house') && !early.includes('salad')); // faqat F J D K harflari ruxsat etilgan
});

test('lessons: ketma-ketlikdagi har bir belgiga barmoq biriktirilgan', () => {
  for (const l of allLessons()) {
    const seq = drillSequence(l, { rng: seeded(11), chars: 44 });
    assert.ok(seq.length >= 20 && seq.length <= 60, `${l.id}: uzunlik ${seq.length}`);
    for (const ch of seq) assert.notEqual(fingerOf(ch), null, `${l.id}: "${ch}"`);
    assert.ok(!seq.startsWith(' ') && !seq.endsWith(' ') && !seq.includes('  '), `${l.id}: probel`);
  }
});

test('lessons: yulduzlar va keyingi dars', () => {
  assert.deepEqual([89, 90, 94.9, 95, 98.9, 99, 100].map(starsFor), [0, 1, 1, 2, 2, 3, 3]);
  assert.equal(nextLesson('letters1').id, 'letters2');
  assert.equal(nextLesson('letters10').id, 'numbers1'); // bo'lim chegarasidan o'tadi
  assert.equal(nextLesson(allLessons().at(-1).id), null);
});

test('drill: to\'g\'ri tugma oldinga, xato joyida qoladi va sanaladi', () => {
  const d = new Drill('fj f');
  assert.equal(d.target, 'f');
  assert.deepEqual(d.press('f', 1000), { ok: true, started: true, done: false });
  assert.deepEqual(d.press('x', 1100), { ok: false, started: false, done: false });
  assert.equal(d.target, 'j'); // xato bosilsa joyida
  assert.equal(d.keys, 2);
  assert.equal(d.wrong, 1);
  assert.deepEqual(d.misses, { j: 1 });
  d.press('j', 1200); d.press(' ', 1300);
  assert.equal(d.done, false);
  assert.equal(d.press('f', 1400).done, true);
  assert.equal(d.press('f', 1500), null); // tugagach qabul qilinmaydi
  assert.equal(d.accuracy(), 80); // 5 tugma, 1 xato
});

test('drill: tezlik 5 belgi = 1 so\'z', () => {
  const d = new Drill('abcde');
  assert.equal(d.wpm(0), 0);
  d.press('a', 0); d.press('b', 6000); d.press('c', 12000); d.press('d', 18000); d.press('e', 60000);
  assert.equal(d.wpm(60000), 1);
  assert.equal(new Drill('a').accuracy(), 100);
});

test('lessons: mashq namunalari — takror, almashish, blok va aralash (ffff, fjfj, qppq)', () => {
  const l = lessonById('letters1'); // F J
  const w = drillWords(l, { rng: seeded(21), count: 40 });
  assert.ok(w.some((x) => /^(.)\1{2,}$/.test(x)), `takror yo'q: ${w.join(' ')}`);            // ffff
  assert.ok(w.some((x) => /^(fj|jf){2,}f?j?$/.test(x) && x.length >= 4), `almashish yo'q`);  // fjfj
  assert.ok(w.some((x) => /^(.)\1(.)\2$/.test(x) || /^(.)(.)\2\1$/.test(x)), `blok yo'q`);  // ffjj, fjjf
  assert.ok(w.every((x) => x.length <= 7), 'guruh juda uzun');
  const q = drillWords(lessonById('letters9'), { rng: seeded(4), count: 40 }); // Q Z P
  assert.ok(q.some((x) => /^[qzp]{5,7}$/.test(x)), `aralash yo'q: ${q.join(' ')}`);         // qppqqpq
  const n = drillWords(lessonById('numbers1'), { rng: seeded(4), count: 40 });
  assert.ok(n.some((x) => /^(.)\1{2,}$/.test(x)) && n.some((x) => /^(45|54){2,}/.test(x)));
});

test('lessons: takrorlashda tasodifiy tugmalar juftligidan namunalar', () => {
  const r = drillWords(lessonById('letters10'), { rng: seeded(9), count: 40 });
  assert.ok(r.some((x) => /^(.)\1{2,}$/.test(x)), r.join(' '));
  assert.ok(r.every((x) => [...x].every((c) => lessonById('letters10').pool.includes(c))));
});