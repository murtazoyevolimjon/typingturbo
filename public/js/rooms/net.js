// Xona bilan aloqa va xona soati bilan sinxron (offset). Ikki xil yo'l:
//  - WebSocket: Node serveri bor joyda (npm start yoki <meta name="tq-server">);
//  - brauzerlararo (p2p.js): server yo'q statik saytda (Vercel) — xonani ochgan odamning brauzeri server bo'ladi.
import { nowMs, estimateOffset } from './clock.js';
import { P2PTransport } from './p2p.js';

const WS_HANG_MS = 5000; // WebSocket shu vaqtda ochilmasa, sayt turi tekshiriladi
const REMOTE_HANG_MS = 20000; // uzoqdagi server uyg'onayotgan bo'lishi mumkin: so'rov erta uzilmaydi

// Lokal tarmoqdagi sahifa (npm start): localhost, uy/maktab tarmog'i IP'lari, nuqtasiz kompyuter nomi
const LOCAL_HOST = /^(\[::1\]|[^.:]+|.+\.local|127(\.\d+){3}|10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2}|169\.254(\.\d+){2})$/i;

// <meta name="tq-server"> dagi manzil (https://... yoki wss://...) -> WebSocket manzili, yaroqsiz bo'lsa ''.
// Lokal sahifada ham '': u doim o'z serveridan foydalanadi, aks holda internetsiz lokal rejim buzilardi.
export function pickServer(meta, hostname) {
  if (LOCAL_HOST.test(hostname)) return '';
  const v = String(meta || '').trim().replace(/^http/, 'ws');
  return /^wss?:\/\/[^\s]+$/.test(v) ? v.replace(/\/+$/, '') : '';
}

// Musobaqa serveri alohida turganda (statik hostingda sayt, Node serveri boshqa joyda)
function customServer() {
  if (typeof document === 'undefined') return '';
  return pickServer(document.querySelector('meta[name="tq-server"]')?.content, location.hostname);
}

// Bepul server (masalan, Render) bo'sh tursa uxlaydi, uyg'onishi taxminan bir daqiqa. Sayt ochilishi bilanoq
// uyg'otib qo'yamiz: o'qituvchi "Xona ochish" ni bosguncha u tayyor bo'ladi.
export function wakeServer(url, fetchFn = globalThis.fetch) {
  if (url) fetchFn(`${url.replace(/^ws/, 'http')}/info`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
}

export function serverUrl() {
  return customServer() || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
}

// Sayt javob beryapti, lekin bizning Node serverimiz emas (/info yo'q) — statik hosting.
// Sayt umuman javob bermasa false: server vaqtincha o'chgan bo'lishi mumkin, qayta urinamiz.
async function isStaticHost() {
  try {
    const r = await fetch('/info', { cache: 'no-store' });
    if (!r.ok) return true;
    const info = await r.json().catch(() => null);
    return !Array.isArray(info?.lan);
  } catch { return false; }
}

export class Net {
  constructor() {
    this.handlers = new Map();
    this.ws = null;
    this.wsOpened = false; // WebSocket kamida bir marta ochilganmi
    this.p2p = null;
    this.p2pMode = false;
    this.pending = null;   // aloqa yo'li aniqlanguncha kutayotgan create/join
    this.wantOpen = false;
    this.retry = 0;
    this.samples = [];
    this.offset = 0; // server soati - mijoz soati (ms)
    this.rtt = null;
    this.syncTimer = null;
    this.remote = !!customServer(); // musobaqa serveri boshqa manzilda
    wakeServer(customServer());
    // Boshqa sahifaga o'tilganda brauzer eski sahifani xotirada ushlab qolishi mumkin va ulanish "tirik" qoladi:
    // o'qituvchi "onlayn" ko'rinib, boshqaruv hech kimga o'tmaydi. Ulanishni o'zimiz yopamiz;
    // sahifaga qaytilsa onclose qayta ulaydi.
    globalThis.addEventListener?.('pagehide', () => this.ws?.close());
  }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
  }

  emit(type, msg) {
    for (const fn of this.handlers.get(type) || []) fn(msg);
  }

  get connected() { return this.p2pMode ? !!this.p2p?.connected : this.ws?.readyState === WebSocket.OPEN; }

  // Xona shu brauzerda ishlayaptimi (sahifa yopilsa xona yo'qoladi)
  get hosting() { return !!this.p2p?.hosting; }

  serverNow() { return nowMs() + this.offset; }

  connect() {
    this.wantOpen = true;
    if (this.p2pMode) return; // brauzerlararo ulanish birinchi create/join bilan boshlanadi
    if (!this.ws || this.ws.readyState > WebSocket.OPEN) this._open();
  }

  _open() {
    const ws = new WebSocket(serverUrl());
    this.ws = ws;
    const hang = setTimeout(() => { if (ws.readyState === WebSocket.CONNECTING && !this.wsOpened) ws.close(); }, this.remote ? REMOTE_HANG_MS : WS_HANG_MS);
    ws.onopen = () => {
      clearTimeout(hang);
      this.wsOpened = true;
      this.retry = 0;
      this._onOpen();
      const msg = this.pending;
      this.pending = null;
      if (msg) this.send(msg);
    };
    ws.onmessage = (e) => {
      if (this.ws !== ws) return; // eski ulanishdan qolgan xabar
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      this._receive(msg);
    };
    ws.onclose = async () => {
      clearTimeout(hang);
      if (this.ws !== ws) return;
      this.emit('close');
      if (!this.wantOpen) return;
      // server hech qachon javob bermagan va sayt statik bo'lsa — brauzerlararo rejimga o'tamiz
      if (!this.wsOpened && !customServer() && await isStaticHost()) {
        if (this.ws === ws && this.wantOpen) this._useP2P();
        return;
      }
      if (this.ws !== ws) return;
      setTimeout(() => { if (this.wantOpen && this.ws === ws) this._open(); }, Math.min(3000, 400 * 2 ** this.retry++));
    };
    ws.onerror = () => {};
  }

  _useP2P() {
    this.p2pMode = true;
    this.ws = null;
    const msg = this.pending;
    this.pending = null;
    if (msg) this.send(msg);
  }

  _transport() {
    this.p2p ??= new P2PTransport({
      onOpen: () => this._onOpen(),
      onClose: () => this.emit('close'),
      onMessage: (msg) => this._receive(msg),
    });
    return this.p2p;
  }

  // yangi ulanish — boshqa soat bo'lishi mumkin, o'lchovlar qaytadan
  _onOpen() {
    this.samples = [];
    this.emit('open');
    this.sync();
    this.syncTimer ??= setInterval(() => this.sync(3), 8000);
  }

  _receive(msg) {
    if (msg.t === 'pong') this._pong(msg);
    else this.emit(msg.t, msg);
  }

  // false — xabar yuborib bo'lmadi
  send(msg) {
    if (this.p2pMode) return this._transport().send(msg);
    if (this.connected) {
      this.ws.send(JSON.stringify(msg));
      return true;
    }
    // aloqa yo'li hali aniqlanmagan: xona ochish/qo'shilish so'rovi navbatda turadi
    if (this.wantOpen && !this.wsOpened && (msg.t === 'create' || msg.t === 'join')) {
      this.pending = msg;
      return true;
    }
    return false;
  }

  // n ta ping: eng kichik RTT'li namuna bo'yicha offset aniqlanadi
  sync(n = 6) {
    for (let i = 0; i < n; i++) setTimeout(() => this.send({ t: 'ping', c: nowMs() }), i * 120);
  }

  _pong(m) {
    this.samples.push({ c0: m.c, c1: nowMs(), s: m.s });
    if (this.samples.length > 12) this.samples.shift();
    const est = estimateOffset(this.samples);
    if (est) { this.offset = est.offset; this.rtt = est.rtt; }
  }

  close() {
    this.wantOpen = false;
    this.pending = null;
    clearInterval(this.syncTimer);
    this.syncTimer = null;
    this.samples = [];
    this.offset = 0;
    this.p2p?.close();
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }
}
