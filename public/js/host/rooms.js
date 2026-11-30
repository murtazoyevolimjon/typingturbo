// Xonalar xotirada turadi (bazasiz). Poyga davomida o'yinchilarning progressi FAQAT kuzatuvchi-hostga yuboriladi.
// Bu kod ikki joyda ishlaydi: Node serverida (npm start) va, server yo'q saytda (Vercel), xonani ochgan o'qituvchining brauzerida.
import { DEFAULT_SETTINGS, MAX_PLAYERS, cleanName, cleanResult, cleanSettings, cleanSkin } from './protocol.js';
import { rank } from './winner.js';

const OPEN = 1;
export function send(ws, msg) {
  if (ws && ws.readyState === OPEN) ws.send(JSON.stringify(msg));
}

let nextId = 1;

// qayta ulanish kaliti (Node va brauzerda bir xil ishlaydi)
const newToken = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

export class Room {
  constructor(code, hub) {
    this.code = code;
    this.hub = hub;
    this.players = new Map();
    this.hostId = null;
    this.settings = { ...DEFAULT_SETTINGS };
    this.state = 'lobby'; // lobby | race | results
    this.roundNo = 0;
    this.round = null;
    this.results = null;
    this.timers = new Set();
    this.idleSince = Date.now();
  }

  // ---------- yordamchilar ----------
  timeout(ms, fn) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
    return t;
  }

  clearTimers() {
    for (const t of this.timers) { clearTimeout(t); clearInterval(t); }
    this.timers.clear();
  }

  get host() { return this.players.get(this.hostId); }
  isHost(p) { return p.id === this.hostId; }
  racerCount() { return [...this.players.values()].filter((p) => !p.spectator).length; }
  anyConnected() { return [...this.players.values()].some((p) => p.ws); }

  snapshot() {
    return {
      code: this.code,
      state: this.state,
      hostId: this.hostId,
      round: this.roundNo,
      settings: this.settings,
      max: MAX_PLAYERS,
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, skin: p.skin, connected: !!p.ws, spectator: p.spectator })),
    };
  }

  broadcast(msg) {
    for (const p of this.players.values()) send(p.ws, msg);
  }

  broadcastRoom() { this.broadcast({ t: 'room', room: this.snapshot() }); }

  fail(p, code, msg) { send(p.ws, { t: 'error', code, msg }); }

  // ---------- qo'shilish va uzilish ----------
  addPlayer(ws, name, spectator, skin) {
    const base = cleanName(name) || 'Qurt';
    let unique = base;
    for (let i = 2; [...this.players.values()].some((p) => p.name === unique); i++) unique = `${base} ${i}`;
    const p = { id: `p${nextId++}`, name: unique, skin: cleanSkin(skin), token: newToken(), ws, spectator, joinedAt: Date.now() };
    this.players.set(p.id, p);
    if (!this.hostId) this.hostId = p.id;
    return p;
  }

  attach(p, ws) {
    if (p.ws && p.ws !== ws) {
      const old = p.ws;
      old.ctx = null;
      send(old, { t: 'replaced' }); // eski oyna qayta ulanishga urinmasin
      setTimeout(() => { try { old.close(4000, 'replaced'); } catch { /* ignore */ } }, 500); // xabar yetib borsin
    }
    p.ws = ws;
    if (p.hostTimer) { clearTimeout(p.hostTimer); p.hostTimer = null; }
    if (!this.players.has(this.hostId)) this.hostId = p.id;
  }

  // Uzilish: poyga to'xtamaydi, holat "uzildi". Host uzilsa boshqaruv ko'chadi.
  detach(p) {
    p.ws = null;
    this.idleSince = Date.now();
    if (this.isHost(p)) {
      p.hostTimer = setTimeout(() => { if (!p.ws && this.isHost(p)) this.transferHost(); }, this.hub.hostGraceMs);
    } else if (this.state !== 'race') {
      p.dropTimer = setTimeout(() => { if (!p.ws) this.remove(p); }, this.hub.dropMs);
    }
    this.broadcastRoom();
    this.maybeFinalize();
  }

  remove(p) {
    this.players.delete(p.id);
    if (this.isHost(p)) this.transferHost();
    this.broadcastRoom();
    this.maybeFinalize();
    if (!this.players.size) this.hub.close(this);
  }

  transferHost() {
    const next = [...this.players.values()]
      .filter((p) => p.ws && p.id !== this.hostId)
      .sort((a, b) => Number(a.spectator) - Number(b.spectator) || a.joinedAt - b.joinedAt)[0];
    if (!next) { this.hostId = this.players.has(this.hostId) ? this.hostId : null; return; }
    this.hostId = next.id;
    next.spectator = false; // yangi host o'yinchi sifatida davom etadi
    this.broadcastRoom();
  }

  // ---------- xabarlar ----------
  handle(p, msg) {
    this.idleSince = Date.now();
    switch (msg.t) {
      case 'settings': return this.setSettings(p, msg.settings);
      case 'start': return this.start(p);
      case 'stop': return this.stop(p);
      case 'lobby': return this.toLobby(p);
      case 'skin': return this.setSkin(p, msg.skin);
      case 'progress': return this.progress(p, msg);
      case 'finish': return this.finish(p, msg);
      case 'leave':
        if (p.ws) p.ws.ctx = null; // shu ulanishdan yana xona ochish yoki qo'shilish mumkin bo'lsin
        return this.remove(p);
      default: return undefined;
    }
  }

  setSettings(p, input) {
    if (!this.isHost(p) || this.state === 'race') return;
    this.settings = cleanSettings(input, this.settings, this.hub.text.ids());
    this.broadcastRoom();
  }

  // Qurtni almashtirish poyga boshlanishidan oldin mumkin
  setSkin(p, skin) {
    if (this.state === 'race') return;
    p.skin = cleanSkin(skin);
    this.broadcastRoom();
  }

  // Uzilib qaytmagan o'yinchilar keyingi raunddan oldin ro'yxatdan chiqariladi.
  pruneDisconnected() {
    for (const p of [...this.players.values()]) {
      if (!p.ws && !this.isHost(p)) this.players.delete(p.id);
    }
  }

  toLobby(p) {
    if (!this.isHost(p) || this.state === 'race') return;
    this.pruneDisconnected();
    this.state = 'lobby';
    this.results = null;
    this.broadcastRoom();
  }

  roundMsg(p) {
    const r = this.round;
    const msg = { t: 'round', round: r.n, settings: this.settings, startAt: r.startAt, endAt: r.endAt, serverNow: Date.now() };
    if (!p.spectator) msg.words = r.words; // kuzatuvchiga matn kerak emas
    return msg;
  }

  start(p) {
    if (!this.isHost(p) || this.state === 'race') return;
    this.pruneDisconnected();
    const racers = [...this.players.values()].filter((x) => !x.spectator);
    if (!racers.some((x) => x.ws)) { this.fail(p, 'noplayers', "Kamida bitta o'yinchi kerak"); return; }

    this.clearTimers();
    const now = Date.now();
    const s = this.settings;
    this.roundNo++;
    this.results = null;
    this.round = {
      n: this.roundNo,
      words: this.hub.text.generate(s),
      startAt: now + this.hub.countdownMs,
      endAt: now + this.hub.countdownMs + s.time * 1000,
      racers: new Set(racers.map((x) => x.id)),
      names: new Map(racers.map((x) => [x.id, x.name])),
      skins: new Map(racers.map((x) => [x.id, x.skin])),
      progress: new Map(),
      finished: new Map(),
    };
    this.state = 'race';
    for (const x of this.players.values()) send(x.ws, this.roundMsg(x));
    this.broadcastRoom();

    const live = setInterval(() => this.sendLive(), 1000);
    this.timers.add(live);
    this.scheduleFinalize();
  }

  scheduleFinalize() {
    if (this.finalTimer) { clearTimeout(this.finalTimer); this.timers.delete(this.finalTimer); }
    this.finalTimer = this.timeout(this.round.endAt + this.hub.graceMs - Date.now(), () => this.finalize());
  }

  // Host poygani erta to'xtatadi: hamma bir vaqtda tugatadi.
  stop(p) {
    if (!this.isHost(p) || this.state !== 'race') return;
    const r = this.round;
    const now = Date.now();
    if (now < r.startAt) return;
    r.endAt = Math.min(r.endAt, now + 400);
    this.broadcast({ t: 'stop', round: r.n, endAt: r.endAt });
    this.scheduleFinalize();
  }

  progress(p, msg) {
    const r = this.round;
    if (this.state !== 'race' || !r || msg.round !== r.n || !r.racers.has(p.id)) return;
    const chars = Number(msg.chars);
    if (!Number.isFinite(chars)) return;
    r.progress.set(p.id, { chars: Math.min(100000, Math.max(0, Math.round(chars))), turbo: !!msg.turbo });
  }

  // Faqat kuzatuvchi-host jonli ko'radi. O'yinchilarga boshqalarning progressi HECH QACHON yuborilmaydi.
  sendLive() {
    const r = this.round;
    const host = this.host;
    if (this.state !== 'race' || !r || !host || !host.spectator) return;
    const p = [...r.progress].map(([id, v]) => ({ id, chars: v.chars, turbo: v.turbo }));
    send(host.ws, { t: 'live', round: r.n, p });
  }

  finish(p, msg) {
    const r = this.round;
    if (this.state !== 'race' || !r || msg.round !== r.n || !r.racers.has(p.id) || r.finished.has(p.id)) return;
    if (Date.now() < r.endAt - 2000) return; // vaqtidan oldin kelgan natija
    r.finished.set(p.id, cleanResult(msg.result, msg.snaps));
    this.broadcast({
      t: 'finished',
      total: r.racers.size,
      finished: [...r.finished.keys()].map((id) => ({ id, name: r.names.get(id) })),
    });
    this.maybeFinalize();
  }

  // Ulangan hamma o'yinchi natijasini yuborgan bo'lsa, kutmaymiz.
  maybeFinalize() {
    const r = this.round;
    if (this.state !== 'race' || !r || Date.now() < r.endAt) return;
    const waiting = [...r.racers].some((id) => this.players.get(id)?.ws && !r.finished.has(id));
    if (!waiting) setTimeout(() => this.finalize(), 0);
  }

  finalize() {
    const r = this.round;
    if (this.state !== 'race' || !r) return;
    this.clearTimers();
    const duration = (r.endAt - r.startAt) / 1000;
    const entries = [...r.racers].map((id) => {
      const name = r.names.get(id);
      const skin = r.skins.get(id);
      const fin = r.finished.get(id);
      if (fin) return { id, name, skin, status: 'ok', ...fin };
      // natija kelmadi (uzilgan): oxirgi ma'lum progress bo'yicha taxminiy
      const chars = r.progress.get(id)?.chars || 0;
      return {
        id, name, skin, status: 'disconnected', wpm: Math.round((chars / 5 / (duration / 60)) * 100) / 100, raw: 0, acc: 0,
        correctChars: chars, correct: chars, incorrect: 0, extra: 0, missed: 0, keys: 0, wrongKeys: 0, snaps: [],
      };
    });
    this.results = rank(entries, { rule: this.settings.rule, minAcc: this.settings.minAcc });
    this.state = 'results';
    this.broadcast({ t: 'results', round: r.n, settings: this.settings, results: this.results });
    this.broadcastRoom();
  }

  destroy() {
    this.clearTimers();
    for (const p of this.players.values()) { clearTimeout(p.hostTimer); clearTimeout(p.dropTimer); }
  }
}

export class Hub {
  constructor({ text, countdownMs = 5000, graceMs = 6000, hostGraceMs = 10000, dropMs = 30000, idleMs = 120000 } = {}) {
    this.text = text;
    this.countdownMs = countdownMs;
    this.graceMs = graceMs;
    this.hostGraceMs = hostGraceMs;
    this.dropMs = dropMs;
    this.idleMs = idleMs;
    this.rooms = new Map();
  }

  newCode() {
    for (let i = 0; i < 200; i++) {
      const code = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
      if (!this.rooms.has(code)) return code;
    }
    return null;
  }

  joined(ws, room, p) {
    ws.ctx = { room, player: p };
    send(ws, { t: 'joined', id: p.id, token: p.token, code: room.code, room: room.snapshot() });
    if (room.state === 'race') send(ws, room.roundMsg(p));
    if (room.state === 'results') send(ws, { t: 'results', round: room.roundNo, settings: room.settings, results: room.results });
    room.broadcastRoom();
  }

  create(ws, msg) {
    const code = this.newCode();
    if (!code) { send(ws, { t: 'error', code: 'nocode', msg: 'Hozir yangi xona ochib bo\'lmaydi' }); return; }
    if (!cleanName(msg.name)) { send(ws, { t: 'error', code: 'name', msg: 'Ismingizni kiriting' }); return; }
    const room = new Room(code, this);
    this.rooms.set(code, room);
    const p = room.addPlayer(ws, msg.name, !msg.plays, msg.skin);
    this.joined(ws, room, p);
  }

  join(ws, msg) {
    const room = this.rooms.get(String(msg.code ?? '').trim());
    if (!room) { send(ws, { t: 'error', code: 'notfound', msg: "Bunday xona yo'q" }); return; }

    // qayta ulanish (token bo'yicha)
    const old = msg.token && [...room.players.values()].find((p) => p.token === msg.token);
    if (old) {
      room.attach(old, ws);
      clearTimeout(old.dropTimer);
      this.joined(ws, room, old);
      return;
    }
    if (!cleanName(msg.name)) { send(ws, { t: 'error', code: 'name', msg: 'Ismingizni kiriting' }); return; }
    if (room.state === 'race') { send(ws, { t: 'error', code: 'busy', msg: 'Poyga ketyapti, tugashini kuting' }); return; }
    if (room.racerCount() >= MAX_PLAYERS) { send(ws, { t: 'error', code: 'full', msg: "Xona to'ldi" }); return; }
    this.joined(ws, room, room.addPlayer(ws, msg.name, false, msg.skin));
  }

  disconnect(ws) {
    const ctx = ws.ctx;
    if (!ctx) return;
    const { room, player } = ctx;
    if (player.ws === ws) room.detach(player);
  }

  close(room) {
    room.destroy();
    room.broadcast({ t: 'closed' });
    for (const p of room.players.values()) if (p.ws) p.ws.ctx = null;
    this.rooms.delete(room.code);
  }

  // Hech kim ulanmagan eski xonalarni tozalaydi.
  sweep(now = Date.now()) {
    for (const room of [...this.rooms.values()]) {
      if (!room.anyConnected() && now - room.idleSince > this.idleMs) this.close(room);
    }
  }
}
