import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../public/js/engine/typing.js';

const typeWord = (s, word) => { for (const ch of word) s.type(ch, 0); };

test('to\'g\'ri yozish: hisob va tugash', () => {
  const s = new Session(['salom', 'dunyo']);
  typeWord(s, 'salom');
  s.space();
  typeWord(s, 'dun');
  assert.equal(s.finished, false);
  s.type('y', 0);
  const r = s.type('o', 0);
  assert.equal(r.done, true);
  assert.equal(s.finished, true);
  assert.equal(s.keys, 11);       // 5 + probel + 5
  assert.equal(s.wrongKeys, 0);
  assert.equal(s.correctChars(), 6 + 5);
  assert.equal(s.type('x', 0), null); // tugagach kiritish yo'q
});

test('xato: aniqlik va errChars', () => {
  const s = new Session(['abc', 'def']);
  s.type('a', 0);
  s.type('x', 0); // b o'rniga x
  s.type('c', 0);
  assert.equal(s.keys, 3);
  assert.equal(s.wrongKeys, 1);
  assert.deepEqual(s.errChars, { b: 1 });
  s.space();
  assert.equal(s.wrongKeys, 2);   // xato so'zdan keyin probel ham xato
  assert.equal(s.correctChars(), 0); // xato so'z hisobga kirmaydi
});

test('backspace tuzatadi, lekin xato keystroke saqlanadi', () => {
  const s = new Session(['abc', 'def']);
  s.type('x', 0);
  s.backspace();
  typeWord(s, 'abc');
  assert.equal(s.wrongKeys, 1);
  assert.equal(s.keys, 4);
  assert.equal(s.typed[0], 'abc');
});

test('ortiqcha belgilar va chegara', () => {
  const s = new Session(['ab', 'cd']);
  typeWord(s, 'abxxxxxxxxxxxx');
  assert.equal(s.typed[0].length, 2 + 8);
  assert.deepEqual(s.charCounts(), { correct: 2, incorrect: 0, extra: 8, missed: 0 });
});

test('probel bo\'sh so\'zda ishlamaydi; o\'tkazib yuborilgan harflar', () => {
  const s = new Session(['salom', 'dunyo']);
  assert.equal(s.space(), null);
  assert.equal(s.keys, 0);
  typeWord(s, 'sa');
  s.space();
  assert.equal(s.idx, 1);
  assert.deepEqual(s.charCounts(), { correct: 2, incorrect: 0, extra: 0, missed: 3 });
});

test('oldingi xato so\'zga qaytish', () => {
  const s = new Session(['abc', 'def', 'ghi']);
  typeWord(s, 'abx');
  s.space();
  assert.equal(s.idx, 1);
  s.backspace();
  assert.equal(s.idx, 0);
  s.backspace();
  s.type('c', 0);
  s.space();
  typeWord(s, 'def');
  s.space();
  assert.equal(s.idx, 2);
  s.backspace(); // oldingi so'z to'g'ri — qaytib bo'lmaydi
  assert.equal(s.idx, 2);
});

test('minIdx: ekrandan chiqqan so\'zlarga qaytib bo\'lmaydi', () => {
  const s = new Session(['a', 'b', 'c']);
  typeWord(s, 'x');
  s.space();
  s.minIdx = 1;
  assert.equal(s.backspace(), null);
  assert.equal(s.idx, 1);
});

test('time rejimi: endOnLast=false oxirgi so\'zda tugamaydi', () => {
  const s = new Session(['ab', 'cd'], { endOnLast: false });
  typeWord(s, 'ab');
  s.space();
  const r = s.type('c', 0);
  s.type('d', 0);
  assert.equal(r.done, false);
  assert.equal(s.finished, false);
  s.addWords(['ef']);
  s.space();
  assert.equal(s.idx, 2);
});

test('turbo: ketma-ket 5 ta xatosiz so\'zdan keyin yoqiladi', () => {
  const s = new Session(Array(10).fill('ab'));
  const events = [];
  for (let i = 0; i < 6; i++) {
    typeWord(s, 'ab');
    events.push(s.space().turbo);
  }
  assert.deepEqual(events, [undefined, undefined, undefined, undefined, 'on', undefined]);
  assert.equal(s.turbo, true);
});

test('turbo: xato uzadi va qurt jazolanadi (wrong)', () => {
  const s = new Session(Array(10).fill('ab'));
  for (let i = 0; i < 5; i++) { typeWord(s, 'ab'); s.space(); }
  assert.equal(s.turbo, true);
  const r = s.type('x', 0);
  assert.equal(r.wrong, true);
  assert.equal(r.turbo, 'off');
  assert.equal(s.turbo, false);
  assert.equal(s.streak, 0);
});

test('turbo: tuzatilgan xato ham seriyani buzadi', () => {
  const s = new Session(Array(10).fill('ab'));
  for (let i = 0; i < 4; i++) { typeWord(s, 'ab'); s.space(); }
  s.type('x', 0); s.backspace(); typeWord(s, 'ab');
  assert.equal(s.space().turbo, undefined);
  assert.equal(s.streak, 0);
  assert.equal(s.turbo, false);
});

test('probel bilan so\'zni to\'liq yozmay o\'tish — jazo (wrong)', () => {
  const s = new Session(['abc', 'def']);
  s.type('a', 0);
  assert.equal(s.space().wrong, true);
  const t = new Session(['abc', 'def']);
  t.type('x', 0);
  assert.equal(t.space().wrong, false); // xato harf allaqachon jazolangan
});

test('progressChars: xato harf faqat o\'zini yo\'qotadi, qurt to\'xtamaydi', () => {
  const s = new Session(['salom', 'dunyo']);
  typeWord(s, 'sal');
  assert.equal(s.progressChars(), 3);
  s.type('x', 0);                       // 'o' o'rniga xato
  assert.equal(s.progressChars(), 3);   // xato harf sanalmaydi
  s.type('m', 0);
  assert.equal(s.progressChars(), 4);   // lekin keyingi to'g'ri harf sanaladi
  s.backspace(); s.backspace();
  typeWord(s, 'om');
  assert.equal(s.progressChars(), 5);
  s.space();
  assert.equal(s.progressChars(), 6);   // to'g'ri so'z + probel
});

test('progressChars: xato so\'z o\'tib ketganda qurt orqaga qaytmaydi', () => {
  const s = new Session(['salom', 'dunyo']);
  typeWord(s, 'saxom');
  const before = s.progressChars();
  assert.equal(before, 4);
  s.space();
  assert.equal(s.progressChars(), 4);   // probel xato so'zga qo'shilmaydi, lekin kamaymaydi
  typeWord(s, 'dun');
  assert.equal(s.progressChars(), 7);
});

test('ortiqcha harf chegarasida tugma o\'lik bo\'lmaydi', () => {
  const s = new Session(['ab', 'cd']);
  typeWord(s, 'ab' + 'x'.repeat(8));
  const keys = s.keys;
  const wrong = s.wrongKeys;
  const r = s.type('y', 0);             // chegaradan keyin
  assert.equal(r.wrong, true);
  assert.deepEqual(r.paint, []);
  assert.equal(s.keys, keys + 1);
  assert.equal(s.wrongKeys, wrong + 1);
  assert.equal(s.typed[0].length, 10);  // ekranda ortiqcha harf chizilmaydi
  s.space();                            // yozish davom etadi
  assert.equal(s.idx, 1);
});

test('so\'zlar soni: jami va to\'g\'ri, har soniya snapshot\'ida', () => {
  const s = new Session(['ab', 'cd', 'ef', 'gh'], { endOnLast: false });
  typeWord(s, 'ab'); s.space();      // to'g'ri
  typeWord(s, 'cx'); s.space();      // xato
  s.sampleTo(1);
  typeWord(s, 'ef'); s.space();      // to'g'ri
  s.sampleTo(2);
  assert.deepEqual(s.wordCounts(), { typed: 3, correct: 2 });
  assert.equal(s.samples[0].words, 2);
  assert.equal(s.samples[0].okWords, 1);
  assert.equal(s.samples[1].words, 3);
  assert.equal(s.samples[1].okWords, 2);
  assert.deepEqual(s.exportData(2).words, { typed: 3, correct: 2 });
});

test('so\'zlar soni: xato so\'zga qaytib tuzatsa bir marta sanaladi; oxirgi so\'z probelsiz', () => {
  const s = new Session(['ab', 'cd']);
  typeWord(s, 'ax'); s.space();      // xato
  s.backspace(); s.backspace();      // oldingi so'zga qaytish
  s.backspace();
  typeWord(s, 'ab'); s.space();      // tuzatildi
  assert.deepEqual(s.wordCounts(), { typed: 1, correct: 1 });
  typeWord(s, 'cd');                 // oxirgi so'z tugadi
  assert.deepEqual(s.wordCounts(), { typed: 2, correct: 2 });
});

test('sampleTo va exportData', () => {
  const s = new Session(['salom', 'dunyo'], { endOnLast: false });
  typeWord(s, 'salom');
  s.sampleTo(1);
  s.space();
  typeWord(s, 'du');
  s.sampleTo(2);
  const d = s.exportData(2.7);
  assert.equal(d.samples.length, 3);
  assert.equal(d.samples[0].correct, 5);
  assert.equal(d.samples[1].correct, 6 + 2);
  assert.equal(d.samples[2].t, 2.7);
  assert.equal(d.correctChars, 8);
});
