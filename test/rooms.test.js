import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createApp } from '../server/app.js';

let app;
let port;
const clients = [];

before(async () => {
  app = createApp({ countdownMs: 100, graceMs: 400, hostGraceMs: 200, dropMs: 300 });
  port = await app.listen(0, '127.0.0.1');
});

after(async () => {
  for (const c of clients) c.ws.terminate();
  await app.close();
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function client() {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  const msgs = [];
  const waiters = [];
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    msgs.push(m);
    for (const w of [...waiters]) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(m); }
  });
  await new Promise((r) => ws.on('open', r));
  const c = {
    ws, msgs,
    send: (o) => ws.send(JSON.stringify(o)),
    // tarixdan yoki kelajakdan birinchi mos xabarni kutadi
    waitFor: (pred, ms = 3000) => {
      const old = msgs.find(pred);
      if (old) return Promise.resolve(old);
      return new Promise((resolve, reject) => {
        const w = { pred, resolve };
        waiters.push(w);
        setTimeout(() => reject(new Error('kutish vaqti tugadi')), ms);
      });
    },
  };
  clients.push(c);
  return c;
}

async function newRoom(plays = false) {
  const host = await client();
  host.send({ t: 'create', name: 'Host', plays });
  const joined = await host.waitFor((m) => m.t === 'joined');
  return { host, code: joined.code, joined };
}

async function joinAs(code, name) {
  const c = await client();
  c.send({ t: 'join', code, name });
  const joined = await c.waitFor((m) => m.t === 'joined' || m.t === 'error');
  return { c, joined };
}

test('xona 4 xonali kod bilan ochiladi, ism bilan qo\'shilinadi', async () => {
  const { host, code } = await newRoom();
  assert.match(code, /^\d{4}$/);
  const { c, joined } = await joinAs(code, 'Ali');
  assert.equal(joined.t, 'joined');
  const room = (await host.waitFor((m) => m.t === 'room' && m.room.players.length === 2)).room;
  assert.deepEqual(room.players.map((p) => p.name), ['Host', 'Ali']);
  assert.equal(room.players[0].spectator, true);
  assert.equal(room.hostId, room.players[0].id);
  assert.ok(!JSON.stringify(room).includes('token'), 'token boshqalarga ko\'rinmasin');
  c.ws.close();
});

test("bir xil kalit bilan ikkinchi oyna kirsa, eskisiga 'replaced' xabari boradi", async () => {
  const { host, code } = await newRoom();
  const { c: first, joined } = await joinAs(code, 'Ali');
  const second = await client();
  second.send({ t: 'join', code, name: 'Ali', token: joined.token });
  assert.equal((await second.waitFor((m) => m.t === 'joined')).id, joined.id);
  await first.waitFor((m) => m.t === 'replaced'); // mijoz shu xabarni olib qayta ulanishni to'xtatadi
  const room = (await host.waitFor((m) => m.t === 'room' && m.room.players.length === 2)).room;
  assert.equal(room.players.length, 2);
  second.ws.close();
  host.ws.close();
});

test("noto'g'ri kod va bir xil ismlar", async () => {
  const bad = await client();
  bad.send({ t: 'join', code: '0000x', name: 'Ali' });
  assert.equal((await bad.waitFor((m) => m.t === 'error')).code, 'notfound');

  const { code } = await newRoom();
  await joinAs(code, 'Ali');
  const { joined } = await joinAs(code, 'Ali');
  assert.equal(joined.room.players.at(-1).name, 'Ali 2');
});

test("31-o'yinchi kirsa \"Xona to'ldi\" (kuzatuvchi-host hisobga olinmaydi, 30 kishi sig'adi)", async () => {
  const { code } = await newRoom(false);
  for (let i = 1; i <= 30; i++) {
    const { joined } = await joinAs(code, `P${i}`);
    assert.equal(joined.t, 'joined', `P${i}`);
  }
  const { joined } = await joinAs(code, 'P31');
  assert.equal(joined.t, 'error');
  assert.equal(joined.code, 'full');
  assert.equal(joined.msg, "Xona to'ldi");
});

test('faqat host sozlaydi va boshlaydi; sozlamalar tozalanadi', async () => {
  const { host, code } = await newRoom();
  const { c } = await joinAs(code, 'Ali');
  c.send({ t: 'settings', settings: { time: 60 } });
  c.send({ t: 'start' });
  host.send({ t: 'settings', settings: { time: 1, lang: 'en', rule: 'wpm_acc', minAcc: 70 } });
  const room = (await host.waitFor((m) => m.t === 'room' && m.room.settings.rule === 'wpm_acc')).room;
  assert.equal(room.settings.time, 5);
  assert.equal(room.settings.lang, 'en');
  assert.equal(room.settings.minAcc, 70);
  assert.equal(room.state, 'lobby');
});

test('poyga: bir xil matn, yashirin progress, natijalar birdan', async () => {
  const { host, code } = await newRoom(false);
  const { c: a } = await joinAs(code, 'Ali');
  const { c: b } = await joinAs(code, 'Vali');
  host.send({ t: 'settings', settings: { time: 5, minAcc: 80, rule: 'wpm' } });
  host.send({ t: 'start' });

  const ra = await a.waitFor((m) => m.t === 'round');
  const rb = await b.waitFor((m) => m.t === 'round');
  const rh = await host.waitFor((m) => m.t === 'round');
  assert.deepEqual(ra.words, rb.words, 'hamma bir xil matn oladi');
  assert.ok(ra.words.length > 100);
  assert.equal(rh.words, undefined, 'kuzatuvchiga matn yuborilmaydi');
  assert.equal(ra.endAt - ra.startAt, 5000);

  // progress yuboriladi
  a.send({ t: 'progress', round: ra.round, chars: 40, turbo: true });
  b.send({ t: 'progress', round: rb.round, chars: 25, turbo: false });
  const live = await host.waitFor((m) => m.t === 'live' && m.p.length === 2);
  const byId = Object.fromEntries(live.p.map((p) => [p.id, p]));
  assert.deepEqual(Object.values(byId).map((p) => p.chars).sort((x, y) => x - y), [25, 40]);

  // host to'xtatadi: hamma bir vaqtda tugatadi
  await sleep(150);
  host.send({ t: 'stop' });
  const stop = await a.waitFor((m) => m.t === 'stop');
  await b.waitFor((m) => m.t === 'stop');
  await sleep(Math.max(0, stop.endAt - Date.now()) + 50);

  const res = (acc, wpm) => ({ wpm, raw: wpm, acc, correct: wpm * 5, correctChars: wpm * 5, keys: 100, wrongKeys: 100 - acc });
  a.send({ t: 'finish', round: ra.round, result: res(97, 60), snaps: [10, 20] });
  b.send({ t: 'finish', round: rb.round, result: res(70, 90), snaps: [15, 30] }); // aniqlik past
  const results = await host.waitFor((m) => m.t === 'results');
  assert.deepEqual(results.results.map((r) => [r.name, r.rank, r.status]), [
    ['Ali', 1, 'ok'],
    ['Vali', null, 'lowacc'],
  ]);
  assert.deepEqual(results.results[0].snaps, [10, 20]);
  await a.waitFor((m) => m.t === 'results');

  // YASHIRIN POYGA: o'yinchilarga boshqalarning progressi hech qachon bormagan
  for (const player of [a, b]) {
    assert.ok(!player.msgs.some((m) => m.t === 'live'), "o'yinchi 'live' olmasligi kerak");
    const beforeResults = player.msgs.slice(0, player.msgs.findIndex((m) => m.t === 'results'));
    const text = JSON.stringify(beforeResults);
    assert.ok(!text.includes('"chars"'), 'progress ma\'lumotlari o\'yinchiga yuborilgan');
  }
});

test('poyga ketayotganda yangi kishi kira olmaydi; uzilgan qayta ulanadi; natija kelmasa "uzildi"', async () => {
  const { host, code } = await newRoom(false);
  const { c: a, joined: ja } = await joinAs(code, 'Ali');
  const { c: b } = await joinAs(code, 'Vali');
  host.send({ t: 'settings', settings: { time: 5 } });
  host.send({ t: 'start' });
  const round = await a.waitFor((m) => m.t === 'round');
  await b.waitFor((m) => m.t === 'round');

  const late = await joinAs(code, 'Kech');
  assert.equal(late.joined.code, 'busy');

  // Ali uziladi va token bilan qaytadi — poyga to'xtamaydi
  a.ws.close();
  await host.waitFor((m) => m.t === 'room' && m.room.players.some((p) => p.name === 'Ali' && !p.connected));
  const a2 = await client();
  a2.send({ t: 'join', code, token: ja.token });
  assert.equal((await a2.waitFor((m) => m.t === 'joined')).id, ja.id);
  const again = await a2.waitFor((m) => m.t === 'round');
  assert.deepEqual(again.words, round.words);

  // Vali umuman natija yubormaydi va uziladi
  b.send({ t: 'progress', round: round.round, chars: 30 });
  await sleep(150);
  b.ws.close();
  host.send({ t: 'stop' });
  const stop = await a2.waitFor((m) => m.t === 'stop');
  await sleep(Math.max(0, stop.endAt - Date.now()) + 50);
  a2.send({ t: 'finish', round: round.round, result: { wpm: 50, acc: 95, correct: 200, keys: 100, wrongKeys: 5 }, snaps: [] });

  const results = await host.waitFor((m) => m.t === 'results');
  const byName = Object.fromEntries(results.results.map((r) => [r.name, r]));
  assert.equal(byName.Ali.status, 'ok');
  assert.equal(byName.Ali.rank, 1);
  assert.equal(byName.Vali.status, 'disconnected');
  assert.equal(byName.Vali.rank, null);
});

test('host uzilsa boshqaruv keyingi odamga o\'tadi; qayta o\'ynash', async () => {
  const { host, code } = await newRoom(true); // host ham o'ynaydi
  const { c: a, joined } = await joinAs(code, 'Ali');
  host.ws.terminate();
  const room = (await a.waitFor((m) => m.t === 'room' && m.room.hostId === joined.id)).room;
  assert.equal(room.hostId, joined.id);

  // yangi host raundni boshlaydi (5 s), to'xtatadi, lobbiga qaytadi
  a.send({ t: 'settings', settings: { time: 5 } });
  a.send({ t: 'start' });
  const round = await a.waitFor((m) => m.t === 'round');
  await sleep(150);
  a.send({ t: 'stop' });
  const stop = await a.waitFor((m) => m.t === 'stop');
  await sleep(Math.max(0, stop.endAt - Date.now()) + 50);
  a.send({ t: 'finish', round: round.round, result: { wpm: 30, acc: 90 }, snaps: [] });
  await a.waitFor((m) => m.t === 'results');

  a.send({ t: 'start' }); // qayta o'ynash: yangi matn
  const round2 = await a.waitFor((m) => m.t === 'round' && m.round === 2);
  assert.notDeepEqual(round2.words, round.words);
});

test('qurt tanlovi: xonada saqlanadi, almashtiriladi, natijada ko\'rinadi, noto\'g\'ri id tozalanadi', async () => {
  const host = await client();
  host.send({ t: 'create', name: 'Host', plays: false, skin: 'tun' });
  const { code } = await host.waitFor((m) => m.t === 'joined');

  const a = await client();
  a.send({ t: 'join', code, name: 'Ali', skin: 'chaqmoq' });
  const ja = await a.waitFor((m) => m.t === 'joined');
  const b = await client();
  b.send({ t: 'join', code, name: 'Vali', skin: '<img onerror=x>' });
  await b.waitFor((m) => m.t === 'joined');

  let room = (await host.waitFor((m) => m.t === 'room' && m.room.players.length === 3)).room;
  const skins = Object.fromEntries(room.players.map((p) => [p.name, p.skin]));
  assert.deepEqual(skins, { Host: 'tun', Ali: 'chaqmoq', Vali: 'quyosh' });

  a.send({ t: 'skin', skin: 'lola' });
  room = (await host.waitFor((m) => m.t === 'room' && m.room.players.find((p) => p.name === 'Ali')?.skin === 'lola')).room;
  assert.equal(room.players.find((p) => p.id === ja.id).skin, 'lola');

  host.send({ t: 'settings', settings: { time: 5 } });
  host.send({ t: 'start' });
  const round = await a.waitFor((m) => m.t === 'round');
  a.send({ t: 'skin', skin: 'oltin' }); // poyga paytida almashtirib bo'lmaydi
  await sleep(150);
  host.send({ t: 'stop' });
  const stop = await a.waitFor((m) => m.t === 'stop');
  await sleep(Math.max(0, stop.endAt - Date.now()) + 50);
  a.send({ t: 'finish', round: round.round, result: { wpm: 50, acc: 95, correct: 100, keys: 100, wrongKeys: 5 }, snaps: [] });
  b.send({ t: 'finish', round: round.round, result: { wpm: 40, acc: 95, correct: 90, keys: 100, wrongKeys: 5 }, snaps: [] });
  const res = await host.waitFor((m) => m.t === 'results');
  assert.deepEqual(res.results.map((r) => [r.name, r.skin]), [['Ali', 'lola'], ['Vali', 'quyosh']]);
});

test('ping/pong: server soatini qaytaradi', async () => {
  const c = await client();
  const t0 = Date.now();
  c.send({ t: 'ping', c: 123 });
  const pong = await c.waitFor((m) => m.t === 'pong');
  assert.equal(pong.c, 123);
  assert.ok(Math.abs(pong.s - t0) < 1000);
});

// "Xonadan chiqish" tugmasidan keyin o'sha sahifada yana xona ochish yoki qo'shilish ishlashi kerak
test('xonadan chiqqandan keyin o\'sha ulanishda qayta qo\'shilish va yangi xona ochish ishlaydi', async () => {
  const { code } = await newRoom(false);
  const { c, joined } = await joinAs(code, 'Ali');
  assert.equal(joined.t, 'joined');

  c.send({ t: 'leave' });
  c.send({ t: 'join', code, name: 'Ali' });
  const again = await c.waitFor((m) => m.t === 'joined' && m.id !== joined.id);
  assert.equal(again.code, code);

  c.send({ t: 'leave' });
  c.send({ t: 'create', name: 'Ali', plays: true });
  const own = await c.waitFor((m) => m.t === 'joined' && m.code !== code);
  assert.equal(own.room.hostId, own.id);

  // yolg'iz egasi chiqsa xona yopiladi; shundan keyin ham yangi xona ochiladi
  c.send({ t: 'leave' });
  c.send({ t: 'create', name: 'Ali', plays: true });
  const third = await c.waitFor((m) => m.t === 'joined' && m.id !== own.id && m.code !== code);
  assert.ok(third.code);
});