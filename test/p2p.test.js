// Brauzerlararo musobaqa (p2p.js): PeerJS o'rniga xotirada ishlaydigan soxtasi bilan butun oqim.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { P2PTransport, PEER_PREFIX } from '../public/js/rooms/p2p.js';
import { loadTextSource } from '../public/js/host/textsource.js';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data');
const loadText = () => loadTextSource(async (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const later = (fn) => setTimeout(fn, 1); // tarmoq kabi: javob keyinroq, tartib saqlanadi

// ---------- soxta PeerJS ----------
class Emitter {
  handlers = {};
  on(e, f) { (this.handlers[e] ||= []).push(f); }
  off(e, f) { this.handlers[e] = (this.handlers[e] || []).filter((x) => x !== f); }
  emit(e, ...a) { for (const f of [...(this.handlers[e] || [])]) f(...a); }
}
class FakeConn extends Emitter {
  open = false;
  send(data) { const other = this.other; later(() => { if (other.open) other.emit('data', data); }); }
  close() {
    if (!this.open) return;
    this.open = false;
    later(() => {
      this.emit('close');
      if (this.other.open) { this.other.open = false; this.other.emit('close'); }
    });
  }
}
function fakeNetwork() {
  const registry = new Map();
  let anon = 0;
  return class FakePeer extends Emitter {
    static registry = registry;
    destroyed = false;
    conns = [];
    constructor(id) {
      super();
      later(() => {
        if (id && registry.has(id)) { this.emit('error', { type: 'unavailable-id' }); return; }
        this.id = id || `anon-${++anon}`;
        registry.set(this.id, this);
        this.emit('open', this.id);
      });
    }
    connect(target) {
      const mine = new FakeConn();
      const theirs = new FakeConn();
      mine.other = theirs; theirs.other = mine;
      later(() => {
        const peer = registry.get(target);
        if (!peer) { this.emit('error', { type: 'peer-unavailable' }); return; }
        this.conns.push(mine); peer.conns.push(theirs);
        peer.emit('connection', theirs);
        mine.open = true; theirs.open = true;
        theirs.emit('open'); mine.emit('open');
      });
      return mine;
    }
    reconnect() {}
    destroy() {
      this.destroyed = true;
      if (registry.get(this.id) === this) registry.delete(this.id);
      for (const c of this.conns) c.close();
    }
  };
}

// test yiqilsa ham ulanishlar yopilsin (aks holda taymerlar jarayonni ushlab qoladi)
const opened = [];
afterEach(() => { for (const tr of opened.splice(0)) tr.destroy(); });

// Net o'rnidagi oddiy mijoz: kelgan xabarlarni yig'adi va kutadi
function client(Peer, extra = {}) {
  const msgs = [];
  const state = { opens: 0, closes: 0 };
  const tr = new P2PTransport(
    { onOpen: () => state.opens++, onClose: () => state.closes++, onMessage: (m) => msgs.push(m) },
    { loadPeer: async () => Peer, loadText, hubOptions: { countdownMs: 30, graceMs: 200 }, retryMs: 5, ...extra },
  );
  opened.push(tr);
  const waitFor = async (pred, ms = 4000) => {
    const t0 = Date.now();
    for (;;) {
      const m = msgs.find(pred);
      if (m) return m;
      if (Date.now() - t0 > ms) throw new Error(`kutish vaqti tugadi; kelganlar: ${msgs.map((x) => x.t).join(',')}`);
      await sleep(5);
    }
  };
  return { tr, msgs, state, waitFor, send: (m) => tr.send(m) };
}

async function hostRoom(Peer, plays = false, extra) {
  const host = client(Peer, extra);
  assert.equal(host.send({ t: 'create', name: 'Ustoz', plays, skin: 'tun' }), true);
  const joined = await host.waitFor((m) => m.t === 'joined');
  return { host, code: joined.code, joined };
}

async function student(Peer, code, name) {
  const c = client(Peer);
  assert.equal(c.send({ t: 'join', code, name, skin: 'lola:wizard' }), true);
  const joined = await c.waitFor((m) => m.t === 'joined' || m.t === 'error');
  return { c, joined };
}

test('p2p: xona ochiladi, o\'quvchilar kod bilan qo\'shiladi, shapka ham o\'tadi', async () => {
  const Peer = fakeNetwork();
  const { host, code } = await hostRoom(Peer);
  assert.match(code, /^\d{4}$/);
  assert.ok(Peer.registry.has(PEER_PREFIX + code), 'xona kodi = PeerJS manzili');
  assert.equal(host.tr.hosting, true);
  const { c: ali, joined } = await student(Peer, code, 'Ali');
  assert.equal(joined.t, 'joined');
  const room = (await host.waitFor((m) => m.t === 'room' && m.room.players.length === 2)).room;
  assert.equal(room.players.find((p) => p.name === 'Ali').skin, 'lola:wizard');
});

test('p2p: to\'liq poyga — bir xil matn, yashirin poyga, kuzatuvchiga jonli, natijalar hammaga', async () => {
  const Peer = fakeNetwork();
  const { host, code } = await hostRoom(Peer);
  const { c: ali } = await student(Peer, code, 'Ali');
  const { c: vali } = await student(Peer, code, 'Vali');
  host.send({ t: 'settings', settings: { time: 5 } });
  host.send({ t: 'start' });
  const [ra, rv, rh] = await Promise.all([ali, vali, host].map((x) => x.waitFor((m) => m.t === 'round')));
  assert.deepEqual(ra.words, rv.words);
  assert.ok(ra.words.length >= 120);
  assert.equal(rh.words, undefined, 'kuzatuvchiga matn kerak emas');
  ali.send({ t: 'progress', round: ra.round, chars: 20 });
  vali.send({ t: 'progress', round: rv.round, chars: 10, turbo: true });
  const live = await host.waitFor((m) => m.t === 'live' && m.p.length === 2);
  assert.equal(live.p.length, 2);
  host.send({ t: 'stop' });
  const stop = await ali.waitFor((m) => m.t === 'stop');
  await sleep(Math.max(0, stop.endAt - Date.now()) + 20);
  ali.send({ t: 'finish', round: ra.round, result: { wpm: 60, acc: 97, correctChars: 100 }, snaps: [10, 20] });
  vali.send({ t: 'finish', round: rv.round, result: { wpm: 40, acc: 95, correctChars: 70 }, snaps: [5] });
  for (const x of [host, ali, vali]) {
    const res = await x.waitFor((m) => m.t === 'results');
    assert.deepEqual(res.results.map((r) => r.name), ['Ali', 'Vali']);
  }
  assert.ok(!ali.msgs.some((m) => m.t === 'live') && !vali.msgs.some((m) => m.t === 'live'), "o'yinchiga jonli progress yuborilmaydi");
});

test('p2p: o\'qituvchi o\'zi ham o\'ynasa matn oladi', async () => {
  const Peer = fakeNetwork();
  const { host } = await hostRoom(Peer, true);
  host.send({ t: 'start' });
  const round = await host.waitFor((m) => m.t === 'round');
  assert.ok(round.words.length > 0);
});

test('p2p: yo\'q kod — "topilmadi", keyin to\'g\'ri kod bilan kirish ishlaydi', async () => {
  const Peer = fakeNetwork();
  const { host, code } = await hostRoom(Peer);
  const wrong = code === '0000' ? '1111' : '0000';
  const c = client(Peer);
  c.send({ t: 'join', code: wrong, name: 'Ali' });
  assert.equal((await c.waitFor((m) => m.t === 'error')).code, 'notfound');
  c.send({ t: 'join', code, name: 'Ali' });
  assert.equal((await c.waitFor((m) => m.t === 'joined')).code, code);
});

// PeerJS xizmati birinchi `fail` ta ro'yxatdan o'tishni rad etadi (429 brauzerda 'network' xatosi bo'lib keladi)
function busyNetwork(fail) {
  const Base = fakeNetwork();
  const stats = { left: fail, tried: 0 };
  class BusyPeer extends Base {
    constructor(id) {
      super(id);
      stats.tried++;
      if (stats.left > 0) {
        stats.left--;
        const emit = this.emit.bind(this);
        this.emit = (e, ...a) => (e === 'open' ? emit('error', { type: 'network' }) : emit(e, ...a));
      }
    }
  }
  return { Peer: BusyPeer, stats };
}

test("p2p: xizmat vaqtincha rad etsa, xona ochish va kirish o'zi qayta uriniladi", async () => {
  const { Peer, stats } = busyNetwork(2);
  const { host, code } = await hostRoom(Peer);
  assert.equal(stats.tried, 3, 'ikki rad javobidan keyin uchinchisida ochildi');
  assert.ok(!host.msgs.some((m) => m.t === 'error'));
  stats.left = 2;
  const { c: ali, joined } = await student(Peer, code, 'Ali');
  assert.equal(joined.t, 'joined');
  assert.ok(!ali.msgs.some((m) => m.t === 'error'));
});

test("p2p: xizmat umuman javob bermasa, 3 urinishdan keyin tushunarli xato; keyin yana urinish mumkin", async () => {
  const { Peer, stats } = busyNetwork(100);
  const c = client(Peer);
  c.send({ t: 'join', code: '1234', name: 'Ali' });
  assert.equal((await c.waitFor((m) => m.t === 'error')).code, 'p2p');
  await sleep(60);
  assert.equal(stats.tried, 3, 'cheksiz urinilmaydi');
  stats.left = 0;
  c.msgs.length = 0;
  c.send({ t: 'join', code: '1234', name: 'Ali' });
  assert.equal((await c.waitFor((m) => m.t === 'error')).code, 'notfound');
});

test('p2p: band kod bo\'lsa boshqa kod tanlanadi', async () => {
  const Peer = fakeNetwork();
  const first = await hostRoom(Peer, false, { random: () => 0.1234 });
  const rolls = [0.1234, 0.1234, 0.5678];
  const second = await hostRoom(Peer, false, { random: () => rolls.shift() ?? 0.9 });
  assert.equal(first.code, '1234');
  assert.equal(second.code, '5678');
});

test('p2p: aloqa uzilsa o\'quvchi qayta ulanadi va token bilan o\'z joyiga qaytadi', async () => {
  const Peer = fakeNetwork();
  const { host, code } = await hostRoom(Peer);
  const { c: ali, joined } = await student(Peer, code, 'Ali');
  // xona egasi tomonidagi ulanish uziladi (Wi-Fi uzilishi kabi)
  [...host.tr.sockets][0].drop();
  const t0 = Date.now();
  while (ali.state.opens < 2) { assert.ok(Date.now() - t0 < 3000, 'qayta ulanmadi'); await sleep(5); }
  assert.equal(ali.state.closes, 1);
  ali.msgs.length = 0;
  ali.send({ t: 'join', code, token: joined.token, name: 'Ali' });
  const back = await ali.waitFor((m) => m.t === 'joined');
  assert.equal(back.id, joined.id);
  assert.equal(back.room.players.length, 2);
});

test('p2p: o\'quvchi chiqsa ro\'yxatdan ketadi va o\'sha ulanishdan qayta kira oladi', async () => {
  const Peer = fakeNetwork();
  const { host, code } = await hostRoom(Peer);
  const { c: ali, joined } = await student(Peer, code, 'Ali');
  ali.send({ t: 'leave' });
  await host.waitFor((m) => m.t === 'room' && m.room.players.length === 1 && m.room.players[0].name === 'Ustoz');
  ali.send({ t: 'join', code, name: 'Ali' });
  assert.ok(await ali.waitFor((m) => m.t === 'joined' && m.id !== joined.id));
});

test('p2p: xona egasi chiqsa o\'quvchilar darhol "xona yopildi" oladi; egasi yangi xona ocha oladi', async () => {
  const Peer = fakeNetwork();
  const { host, code } = await hostRoom(Peer);
  const { c: ali } = await student(Peer, code, 'Ali');
  host.send({ t: 'leave' });
  await ali.waitFor((m) => m.t === 'closed');
  assert.ok(!host.msgs.some((m) => m.t === 'closed'), "egasiga o'zi yopgani haqida xabar kelmaydi");
  host.msgs.length = 0;
  host.send({ t: 'create', name: 'Ustoz', plays: false });
  assert.ok(await host.waitFor((m) => m.t === 'joined'));
});

test('p2p: xona egasi ogohlantirishsiz yo\'qolsa o\'quvchi oxiri "xona yopildi" oladi', async () => {
  const Peer = fakeNetwork();
  const { host, code } = await hostRoom(Peer);
  const { c: ali } = await student(Peer, code, 'Ali');
  host.tr.peer.destroy(); // brauzer yopildi
  await ali.waitFor((m) => m.t === 'closed', 5000);
});

test('p2p: 15 o\'quvchi birga o\'ynaydi, hammasi natija oladi', async () => {
  const Peer = fakeNetwork();
  const { host, code } = await hostRoom(Peer);
  const students = [];
  for (let i = 1; i <= 15; i++) students.push((await student(Peer, code, `Bola${i}`)).c);
  host.send({ t: 'settings', settings: { time: 5 } });
  host.send({ t: 'start' });
  const rounds = await Promise.all(students.map((s) => s.waitFor((m) => m.t === 'round')));
  await sleep(Math.max(0, rounds[0].startAt - Date.now()) + 20); // sanoq tugamasdan "to'xtatish" ishlamaydi
  host.send({ t: 'stop' });
  const stop = await students[0].waitFor((m) => m.t === 'stop');
  await sleep(Math.max(0, stop.endAt - Date.now()) + 20);
  students.forEach((s, i) => s.send({ t: 'finish', round: rounds[i].round, result: { wpm: i, acc: 99 } }));
  const all = await Promise.all([host, ...students].map((x) => x.waitFor((m) => m.t === 'results')));
  assert.ok(all.every((r) => r.results.length === 15));
});

test('p2p: begona yoki juda katta xabar xonani buzmaydi', async () => {
  const Peer = fakeNetwork();
  const { host, code } = await hostRoom(Peer);
  const { c: ali } = await student(Peer, code, 'Ali');
  for (const junk of [{ x: 1 }, '{buzuq', 'x'.repeat(200000), JSON.stringify({ t: 'start' }), 42]) ali.tr.conn.send(junk);
  await sleep(30);
  const { c: vali, joined } = await student(Peer, code, 'Vali');
  assert.equal(joined.t, 'joined');
  assert.equal(joined.room.state, 'lobby'); // o'quvchi poygani boshlay olmaydi
});
