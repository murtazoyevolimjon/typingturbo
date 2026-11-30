// Serversiz musobaqa (Vercel kabi statik hosting): xonani ochgan o'qituvchining brauzeri "server" bo'ladi,
// o'quvchilar unga to'g'ridan-to'g'ri WebRTC orqali ulanadi. PeerJS'ning bepul xizmati faqat bir-birini topishga yordam beradi;
// to'g'ridan ulanib bo'lmasa, ma'lumot uning TURN serveri orqali o'tadi.
// Xona mantig'i Node serveridagi bilan bir xil kod (js/host/).
import { Hub } from '../host/rooms.js';
import { parseMessage } from '../host/protocol.js';
import { handleClientMessage } from '../host/dispatch.js';
import { loadTextSource } from '../host/textsource.js';

export const PEER_PREFIX = 'turboqurt-v1-'; // PeerJS xizmati umumiy: boshqa ilovalar bilan to'qnashmaslik uchun
const OPEN_TIMEOUT_MS = 15000;
const DEAD_MS = 90000;           // shuncha vaqt hech narsa kelmasa ulanish uzilgan (fon tab taymerlari sekinlashadi)
const CHECK_MS = 10000;
const RECONNECT_LIMIT = 8;
const GONE_AFTER_NOT_FOUND = 3;  // xona egasi shuncha urinishda topilmasa — xona yopilgan
// Bepul PeerJS xizmati bir IP'dan (butun sinf — bitta IP) ko'p so'rov kelsa vaqtincha rad etadi (429),
// shuning uchun birinchi ulanish o'zi qayta uriniladi.
const FIRST_RETRIES = 2; // ko'p urinish blokni yengmaydi (u bir soatgacha cho'ziladi), faqat so'rovni ko'paytiradi
const FIRST_RETRY_WINDOW_MS = 20000; // shundan uzoq cho'zilgan bo'lsa, foydalanuvchiga xato ko'rsatiladi
const TEMPORARY = new Set(['network', 'server-error', 'socket-error', 'socket-closed', 'timeout']);
const MAX_FROM_PLAYER = 64 * 1024; // Node serveridagi maxPayload bilan bir xil
const MAX_FROM_HOST = 1024 * 1024; // natijalar xabari katta bo'lishi mumkin

let peerLib = null;
export function loadPeerJs() {
  peerLib ??= new Promise((resolve, reject) => {
    if (globalThis.Peer) { resolve(globalThis.Peer); return; }
    const el = document.createElement('script');
    el.src = new URL('../../vendor/peerjs.min.js', import.meta.url).href;
    el.onload = () => (globalThis.Peer ? resolve(globalThis.Peer) : reject(new Error('PeerJS yuklanmadi')));
    el.onerror = () => reject(new Error('PeerJS yuklanmadi'));
    document.head.appendChild(el);
  }).catch((e) => { peerLib = null; throw e; });
  return peerLib;
}

async function fetchData(file) {
  const r = await fetch(new URL(`../../data/${file}`, import.meta.url));
  if (!r.ok) throw new Error(`${file}: ${r.status}`);
  return r.json();
}

const failure = (type) => Object.assign(new Error(type), { type });

// PeerJS xizmatida ro'yxatdan o'tishini kutadi
function whenPeerOpen(peer) {
  return new Promise((resolve, reject) => {
    const finish = (fn, value) => { clearTimeout(timer); peer.off('open', ok); peer.off('error', bad); fn(value); };
    const ok = () => finish(resolve, peer);
    const bad = (e) => finish(reject, e);
    const timer = setTimeout(() => finish(reject, failure('timeout')), OPEN_TIMEOUT_MS);
    peer.on('open', ok);
    peer.on('error', bad);
  });
}

// Xona egasiga ulanadi. "Bunday xona yo'q" xatosi ulanishda emas, peer obyektida chiqadi.
function connectTo(peer, id) {
  return new Promise((resolve, reject) => {
    const conn = peer.connect(id, { reliable: true }); // standart serializatsiya katta xabarni bo'laklab yuboradi
    const finish = (fn, value) => { clearTimeout(timer); peer.off('error', bad); conn.off('open', ok); conn.off('error', bad); fn(value); };
    const ok = () => finish(resolve, conn);
    const bad = (e) => finish(reject, e);
    const timer = setTimeout(() => finish(reject, failure('timeout')), OPEN_TIMEOUT_MS);
    peer.on('error', bad);
    conn.on('open', ok);
    conn.on('error', bad);
  });
}

// Net bilan bir xil "til": send(msg), connected, close(). events: { onOpen, onClose, onMessage }
export class P2PTransport {
  // ikkinchi argument — sinovlar uchun almashtiriladigan qismlar
  constructor(events, { loadPeer = loadPeerJs, loadText = () => loadTextSource(fetchData), hubOptions = {}, random = Math.random, retryMs = 1500 } = {}) {
    this.events = events;
    Object.assign(this, { loadPeer, loadText, hubOptions, random, retryMs });
    this.gen = 0;
    this._reset();
    // sahifa yopilsa qarshi tomon darhol bilsin (sahifa o'chayotganda kechiktirilgan taymer ishlamaydi)
    this._onPageHide = () => {
      if (this.role !== 'client') { this.lostRoom = this.role === 'host'; this.close(); return; }
      this.conn?.close();
      this.peer?.destroy();
    };
    globalThis.addEventListener?.('pagehide', this._onPageHide);
    // brauzer sahifani xotiradan qaytarsa ("orqaga"), xona allaqachon yopilgan: egasi buni bilishi kerak
    this._onPageShow = () => {
      if (!this.lostRoom) return;
      this.lostRoom = false;
      this.events.onMessage({ t: 'closed' });
    };
    globalThis.addEventListener?.('pageshow', this._onPageShow);
    // xona egasi tasodifan yopib yubormasin: xonada o'quvchilar bo'lsa brauzer so'raydi
    this._onBeforeUnload = (e) => {
      if (this.role !== 'host' || !this.sockets.size) return;
      e.preventDefault();
      e.returnValue = '';
    };
    globalThis.addEventListener?.('beforeunload', this._onBeforeUnload);
  }

  _reset() {
    this.gen++; // eski ulanishlardan kelgan hodisalar e'tiborsiz qoladi
    clearInterval(this.checkTimer);
    clearTimeout(this.retryTimer);
    this.role = null;      // 'host' | 'client'
    this.ready = false;
    this.wasOpen = false;
    this.code = '';
    this.pending = null;   // ulanish tayyor bo'lguncha kutayotgan create/join
    this.peer = null;
    this.conn = null;
    this.hub = null;
    this.local = null;     // xona egasining o'zi (shu sahifadagi mijoz)
    this.sockets = new Set();
    this.attempts = 0;
    this.notFound = 0;
    this.firstTries = 0;
    this.startedAt = 0;
  }

  get connected() { return this.ready; }
  get hosting() { return this.role === 'host' && this.ready; }

  send(msg) {
    if (msg.t === 'create' && this.role !== 'host') {
      this.close();
      this.role = 'host';
      this.pending = msg;
      this.startedAt = Date.now();
      this._startHost();
      return true;
    }
    const code = String(msg.code ?? '');
    const ownRoom = this.role === 'host' && code === this.code;
    if (msg.t === 'join' && !ownRoom && (this.role !== 'client' || code !== this.code)) {
      this.close();
      this.role = 'client';
      this.code = code;
      this.pending = msg;
      this.startedAt = Date.now();
      this._dial();
      return true;
    }
    if (!this.ready) {
      if (msg.t !== 'create' && msg.t !== 'join') return false;
      this.pending = msg;
      return true;
    }
    this._deliver(msg);
    return true;
  }

  _deliver(msg) {
    if (this.role === 'client') { this.conn.send(JSON.stringify(msg)); return; }
    if (msg.t === 'leave') { this.close(); return; } // xona shu sahifada: egasi chiqsa xona yopiladi
    handleClientMessage(this.hub, this.local, parseMessage(JSON.stringify(msg)));
  }

  _opened() {
    this.ready = true;
    this.wasOpen = true;
    this.attempts = 0;
    this.notFound = 0;
    this.events.onOpen();
    const msg = this.pending;
    this.pending = null;
    if (msg && this.ready) this._deliver(msg);
  }

  // ---------- xona egasi ----------
  async _startHost() {
    const { gen } = this;
    try {
      const [Peer, text] = await Promise.all([this.loadPeer(), this.loadText()]);
      if (gen !== this.gen) return;
      let peer = null;
      let code = '';
      for (let i = 0; i < 8 && !peer; i++) {
        code = String(Math.floor(this.random() * 10000)).padStart(4, '0');
        const candidate = new Peer(PEER_PREFIX + code);
        try {
          await whenPeerOpen(candidate);
          peer = candidate;
        } catch (e) {
          candidate.destroy();
          if (e.type !== 'unavailable-id') throw e; // band kod bo'lsa boshqasini sinaymiz
        }
        if (gen !== this.gen) { peer?.destroy(); return; }
      }
      if (!peer) throw failure('nocode');

      this.peer = peer;
      this.code = code;
      this.hub = new Hub({ text, ...this.hubOptions });
      this.hub.newCode = () => code; // xona kodi — shu brauzerning manzili
      this.local = {
        readyState: 1,
        ctx: null,
        send: (raw) => queueMicrotask(() => { if (gen === this.gen) this.events.onMessage(JSON.parse(raw)); }),
        close() {},
      };
      peer.on('connection', (conn) => this._accept(conn, gen));
      // xizmat bilan aloqa uzilsa qayta ro'yxatdan o'tadi; ochiq ulanishlar saqlanadi
      peer.on('disconnected', () => { if (gen === this.gen && !peer.destroyed) peer.reconnect(); });
      peer.on('error', () => {}); // bitta o'quvchining ulanish xatosi xonani buzmasin
      this.checkTimer = setInterval(() => this._dropDead(), CHECK_MS);
      this._opened();
    } catch (e) {
      if (gen === this.gen) this._failed(e);
    }
  }

  _accept(conn, gen) {
    if (gen !== this.gen) return;
    const socket = {
      readyState: 1,
      ctx: null,
      lastSeen: Date.now(),
      send: (raw) => { if (conn.open) conn.send(raw); },
      close: () => conn.close(),
    };
    this.sockets.add(socket);
    socket.drop = () => {
      if (!this.sockets.delete(socket)) return;
      socket.readyState = 3;
      if (gen === this.gen) this.hub.disconnect(socket);
      conn.close();
    };
    conn.on('data', (raw) => {
      if (gen !== this.gen || typeof raw !== 'string' || raw.length > MAX_FROM_PLAYER) return;
      socket.lastSeen = Date.now();
      const msg = parseMessage(raw);
      if (msg) handleClientMessage(this.hub, socket, msg);
    });
    conn.on('close', socket.drop);
    conn.on('error', socket.drop);
  }

  _dropDead(now = Date.now()) {
    for (const s of [...this.sockets]) if (now - s.lastSeen > DEAD_MS) s.drop();
    this.hub?.sweep(now);
  }

  // ---------- o'quvchi ----------
  async _dial() {
    const { gen, code } = this;
    try {
      const Peer = await this.loadPeer();
      if (gen !== this.gen) return;
      this.peer?.destroy();
      const peer = new Peer();
      this.peer = peer;
      await whenPeerOpen(peer);
      if (gen !== this.gen) return;
      const conn = await connectTo(peer, PEER_PREFIX + code);
      if (gen !== this.gen) { conn.close(); return; }
      this.conn = conn;
      let lastSeen = Date.now();
      conn.on('data', (raw) => {
        if (gen !== this.gen || conn !== this.conn || typeof raw !== 'string' || raw.length > MAX_FROM_HOST) return;
        lastSeen = Date.now();
        const msg = parseMessage(raw);
        if (msg) this.events.onMessage(msg);
      });
      const lost = () => this._lost(gen, conn);
      conn.on('close', lost);
      conn.on('error', lost);
      peer.on('error', () => {});
      clearInterval(this.checkTimer);
      this.checkTimer = setInterval(() => { if (Date.now() - lastSeen > DEAD_MS) lost(); }, CHECK_MS);
      this._opened();
    } catch (e) {
      if (gen === this.gen) this._failed(e);
    }
  }

  _lost(gen, conn) {
    if (gen !== this.gen || conn !== this.conn) return;
    this.conn = null;
    this.ready = false;
    clearInterval(this.checkTimer);
    conn.close();
    this.events.onClose();
    this._retry();
  }

  _retry() {
    this.attempts++;
    if (this.attempts > RECONNECT_LIMIT) { this._gone(); return; }
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this._dial(), this.retryMs * Math.min(this.attempts, 4));
  }

  // Xona egasi qaytmadi
  _gone() {
    this.close();
    this.events.onMessage({ t: 'closed' });
  }

  _failed(e) {
    if (this.role === 'client' && this.wasOpen) { // avval ulangan edik: qayta urinamiz
      if (e.type === 'peer-unavailable' && ++this.notFound >= GONE_AFTER_NOT_FOUND) this._gone();
      else this._retry();
      return;
    }
    if (TEMPORARY.has(e.type) && this.firstTries < FIRST_RETRIES && Date.now() - this.startedAt < FIRST_RETRY_WINDOW_MS) {
      this.firstTries++;
      // tasodifiy qo'shimcha: butun sinf bir vaqtda qayta urinmasin
      const wait = this.retryMs * this.firstTries * (1 + Math.random());
      this.retryTimer = setTimeout(() => (this.role === 'host' ? this._startHost() : this._dial()), wait);
      return;
    }
    const code = e.type === 'peer-unavailable' ? 'notfound' : e.type === 'nocode' ? 'nocode' : 'p2p';
    if (code === 'p2p') console.warn('P2P ulanish xatosi:', e.type || e.message);
    this.close(); // foydalanuvchi qaytadan urinishi mumkin
    this.events.onMessage({ t: 'error', code });
  }

  close() {
    const { hub, local, peer, conn } = this;
    this._reset();
    if (hub) {
      if (local) local.readyState = 3; // o'ziga "xona yopildi" yubormaydi
      for (const room of [...hub.rooms.values()]) hub.close(room); // o'quvchilar darhol xabar oladi
    }
    // oxirgi xabarlar yetib borishi uchun biroz keyin yopiladi
    if (peer || conn) setTimeout(() => { conn?.close(); peer?.destroy(); }, 400);
  }

  destroy() {
    this.close();
    globalThis.removeEventListener?.('pagehide', this._onPageHide);
    globalThis.removeEventListener?.('pageshow', this._onPageShow);
    globalThis.removeEventListener?.('beforeunload', this._onBeforeUnload);
  }
}
