// WebSocket mijozi: avtomatik qayta ulanish va server soati bilan sinxron (offset).
import { nowMs, estimateOffset } from './clock.js';

// Musobaqa serveri manzili: <meta name="tq-server"> (statik hostingda Node serveri alohida turganda), aks holda shu sayt.
export function serverUrl() {
  let v = (typeof document !== 'undefined' && document.querySelector('meta[name="tq-server"]')?.content) || '';
  v = v.trim().replace(/^http/, 'ws');
  if (/^wss?:\/\/[^\s]+$/.test(v)) return v.replace(/\/+$/, '');
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
}

export class Net {
  constructor() {
    this.handlers = new Map();
    this.ws = null;
    this.wantOpen = false;
    this.retry = 0;
    this.samples = [];
    this.offset = 0; // server soati - mijoz soati (ms)
    this.rtt = null;
    this.syncTimer = null;
  }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
  }

  emit(type, msg) {
    for (const fn of this.handlers.get(type) || []) fn(msg);
  }

  get connected() { return this.ws?.readyState === WebSocket.OPEN; }

  serverNow() { return nowMs() + this.offset; }

  connect() {
    this.wantOpen = true;
    if (!this.ws || this.ws.readyState > WebSocket.OPEN) this._open();
  }

  _open() {
    const ws = new WebSocket(serverUrl());
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.emit('open');
      this.sync();
      this.syncTimer ??= setInterval(() => this.sync(3), 8000);
    };
    ws.onmessage = (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      if (msg.t === 'pong') this._pong(msg);
      else this.emit(msg.t, msg);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.emit('close');
      if (this.wantOpen) setTimeout(() => this.wantOpen && this._open(), Math.min(3000, 400 * 2 ** this.retry++));
    };
    ws.onerror = () => {};
  }

  send(msg) {
    if (!this.connected) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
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
    clearInterval(this.syncTimer);
    this.syncTimer = null;
    this.samples = [];
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }
}
