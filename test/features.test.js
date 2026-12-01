import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leaveRisk } from '../public/js/rooms/leave.js';
import { pickServer, wakeServer } from '../public/js/rooms/net.js';
import { weakKeys, weakSequence, WEAK_MAX } from '../public/js/engine/lessons.js';
import { podiumSeats, podiumHtml } from '../public/js/ui/podium.js';
import { rank } from '../public/js/host/winner.js';
import { dictionaries } from '../public/js/i18n/index.js';

// takrorlanadigan tasodif
const seeded = (seed) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

test('chiqishni tasdiqlash: kimga zarar bo\'lsa o\'shanda so\'raladi', () => {
  const base = { inRoom: true, host: false, hosting: false, others: 3, racing: false };
  assert.equal(leaveRisk({ ...base, inRoom: false, host: true }), null);
  assert.deepEqual(leaveRisk({ ...base, host: true, hosting: true }), { key: 'leave.closes', n: 3 }); // Vercel: xona yopiladi
  assert.deepEqual(leaveRisk({ ...base, host: true }), { key: 'leave.transfer' }); // npm start: boshqaruv o'tadi
  assert.deepEqual(leaveRisk({ ...base, host: true, hosting: true, others: 0 }), { key: 'leave.empty' });
  assert.deepEqual(leaveRisk({ ...base, racing: true }), { key: 'leave.race' });
  assert.equal(leaveRisk(base), null); // o'quvchi kutish zalidan bemalol chiqadi
  for (const k of ['leave.closes', 'leave.transfer', 'leave.empty', 'leave.race', 'leave.title', 'leave.yes', 'leave.stay']) {
    for (const lang of ['uz', 'en', 'ru']) assert.ok(dictionaries[lang][k], `${lang}: ${k}`);
  }
});

test('uzoqdagi server: faqat internetdagi saytda ishlatiladi, lokal npm start o\'zgarmaydi', () => {
  const site = 'typingturbo.vercel.app';
  assert.equal(pickServer('https://typingturbo.onrender.com', site), 'wss://typingturbo.onrender.com');
  assert.equal(pickServer(' wss://a.onrender.com/ ', site), 'wss://a.onrender.com');
  assert.equal(pickServer('', site), '');
  assert.equal(pickServer(undefined, site), '');
  assert.equal(pickServer('ftp://a.com', site), '');
  for (const local of ['localhost', '127.0.0.1', '[::1]', '192.168.100.56', '10.0.0.7', '172.16.1.2', '172.31.255.1', '169.254.3.4', 'teacher-pc', 'ustoz.local']) {
    assert.equal(pickServer('https://typingturbo.onrender.com', local), '', local);
  }
  assert.equal(pickServer('https://a.onrender.com', '172.32.0.1'), 'wss://a.onrender.com'); // bu ommaviy manzil
});

test('uxlab yotgan server sayt ochilishi bilan uyg\'otiladi', async () => {
  const calls = [];
  const fake = (url, opts) => { calls.push([url, opts.mode]); return Promise.reject(new Error('uxlayapti')); };
  wakeServer('', fake);
  wakeServer('wss://a.onrender.com', fake);
  wakeServer('ws://192.0.2.1:3000', fake);
  await new Promise((r) => setImmediate(r)); // rad etilgan so'rov ushlanmay qolmasin
  assert.deepEqual(calls, [['https://a.onrender.com/info', 'no-cors'], ['http://192.0.2.1:3000/info', 'no-cors']]);
});

test('zaif harflar: katta-kichik harf birlashadi, eng ko\'p xatolar olinadi', () => {
  const errs = [{ ch: 't', count: 5 }, { ch: 'R', count: 2 }, { ch: 'r', count: 2 }, { ch: ' ', count: 9 }, { ch: 'a', count: 1 }];
  assert.deepEqual(weakKeys(errs), ['t', 'r', 'a']);
  assert.equal(weakKeys('abcdefgh'.split('').map((ch) => ({ ch, count: 1 }))).length, WEAK_MAX);
  assert.deepEqual(weakKeys([]), []);
});

// har bir guruh xodaga sig'adi (6 belgigacha), bo'sh joylar ikkilanmaydi va har bir zaif tugma uchraydi
function checkWeak(keys, seq, label) {
  assert.ok(seq.length > 0, label);
  assert.ok(!/\s\s|^\s|\s$/.test(seq), `${label}: ${seq}`);
  for (const w of seq.split(' ')) {
    assert.ok(w.length >= 1 && w.length <= 6, `${label}: "${w}" (${seq})`);
    assert.ok(keys.some((k) => w.includes(k)), `${label}: "${w}" da zaif tugma yo'q`);
  }
  for (const k of keys) assert.ok(seq.includes(k), `${label}: "${k}" uchramadi (${seq})`);
  assert.ok(seq.length <= 100, `${label}: juda uzun (${seq.length})`);
}

test('zaif harflar mashqi: lotin, tinish belgisi, raqam va kirill; har doim sig\'adi', () => {
  const uz = ['bola', 'maktab', 'kitob', 'qalam', "o'qish", "tog'", 'zamin', 'piyoda', 'daraxt', 'rang', 'suv', 'juda'];
  const ru = ['фраза', 'мышь', 'дом', 'ручка', 'город', 'школа', 'флаг'];
  for (let seed = 1; seed <= 200; seed++) {
    const rng = seeded(seed);
    checkWeak(['r', 't'], weakSequence(['r', 't'], { rng, realWords: uz }), `lotin ${seed}`);
    checkWeak(['q', 'z', 'p', "'", '5'], weakSequence(['q', 'z', 'p', "'", '5'], { rng, realWords: uz }), `aralash ${seed}`);
    checkWeak([',', '"', '(', '!', '-'], weakSequence([',', '"', '(', '!', '-'], { rng, realWords: uz }), `belgilar ${seed}`);
    checkWeak([';', 'f', '.'], weakSequence([';', 'f', '.'], { rng, realWords: [] }), `so'zsiz ${seed}`);
    const cyr = weakSequence(['ф', 'ы'], { rng, realWords: ru });
    checkWeak(['ф', 'ы'], cyr, `kirill ${seed}`);
    assert.ok(!/[a-z]/i.test(cyr), `kirill mashqida lotin harfi: ${cyr}`);
  }
  assert.equal(weakSequence([]), '');
  assert.equal(weakSequence(['r'], { rng: seeded(7), realWords: uz }), weakSequence(['r'], { rng: seeded(7), realWords: uz }));
});

test('shohsupa: 2-o\'rin chapda, 1-o\'rin o\'rtada; o\'rinsizlar chiqmaydi, teng o\'rinlar saqlanadi', () => {
  const e = (name, wpm, acc = 95, status = 'ok') => ({ id: name, name, skin: 'lola', status, wpm, acc, correct: wpm * 3, wrongKeys: 1 });
  const seats = (list) => podiumSeats(rank(list, { rule: 'wpm', minAcc: 80 })).map((s) => `${s.seat}:${s.r.name}#${s.r.rank}`);
  assert.deepEqual(seats([e('Ali', 40), e('Vali', 60), e('Gani', 50), e('Soli', 30)]), ['2:Gani#2', '1:Vali#1', '3:Ali#3']);
  assert.deepEqual(seats([e('Ali', 40)]), ['1:Ali#1']);
  assert.deepEqual(seats([e('Ali', 40), e('Vali', 30)]), ['2:Vali#2', '1:Ali#1']);
  assert.deepEqual(seats([e('Ali', 50), e('Vali', 50), e('Gani', 40)]), ['2:Vali#1', '1:Ali#1', '3:Gani#3']);
  assert.deepEqual(seats([e('Ali', 90, 50), e('Vali', 400), e('Gani', 20, 0, 'disconnected')]), []);
  assert.equal(podiumHtml(rank([e('Ali', 90, 50)], { minAcc: 80 })), '');
  const html = podiumHtml(rank([e('<img src=x>', 40)]), { animate: true });
  assert.ok(html.includes('podium card play') && html.includes('&lt;img src=x&gt;') && !html.includes('<img'), 'ism ekranlanadi');
});
