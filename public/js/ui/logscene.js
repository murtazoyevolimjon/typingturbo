// Xodalar sahnasi: har bir xoda ustida bitta guruh (ffff, fjfj, qppq...), qurt guruhni yozib bo'lgach keyingi xodaga sakraydi.
// Yozilgan belgilar yashil bo'ladi, joriy belgi ajratiladi. Kamera qurtni kuzatadi. Faqat sakrash va titrash paytida rAF ishlaydi.
import { characterMarkup } from '../worm/skins.js';
import { esc } from './esc.js';

const W = 900;
const H = 300;
const TOP = 60;        // osmonning bo'sh yuqori qismi kesiladi: past ekranda harflar kattaroq chiqadi
const STEP = 176;      // xodalar orasidagi masofa
const LOG_W = 116;
const LOG_Y = 222;     // xoda usti
const CAM_X = 300;     // qurt ekranning shu joyida turadi
const WORM_S = 1.25;   // qurt o'lchami
const NOSE = 100;      // qurt burni xodaning chap chetidan shuncha o'ngda
const HOP_MS = 280;
const SHAKE_MS = 320;

const ease = (t) => 1 - (1 - t) * (1 - t);
const glyph = (ch) => (ch === ' ' ? '␣' : ch);

export class LogScene {
  constructor(root) {
    this.root = root;
    this.groups = [];
    this.starts = [];     // har bir guruhning birinchi belgisi (umumiy indeks)
    this.total = 0;
    this.i = 0;           // nechta belgi yozilgan
    this.logIdx = 0;      // qurt turgan xoda
    this.wx = 0;          // qurt burnining joriy dunyo x koordinatasi
    this.hop = null;
    this.shakeT = 0;
    this.raf = 0;
    root.innerHTML = `<svg class="logscene-svg" viewBox="0 ${TOP} ${W} ${H - TOP}" preserveAspectRatio="xMidYMid meet" role="img" aria-hidden="true">
      <g class="ls-far"></g><g class="ls-world"></g><g class="ls-worm"></g></svg>`;
    this.svg = root.firstElementChild;
    this.far = this.svg.querySelector('.ls-far');
    this.world = this.svg.querySelector('.ls-world');
    this.worm = this.svg.querySelector('.ls-worm');
    this._drawFar();
  }

  // Orqa fon: tepaliklar va bulutlar (qo'zg'almaydi). Sahna past bo'lib markazga yig'ilganda
  // fon ikki yon chetgacha davom etadi (shuning uchun -700..1600).
  _drawFar() {
    this.far.innerHTML = `
      <path class="ls-hill a" d="M -700 ${H} L -700 200 Q -360 120 -20 190 Q 120 90 300 190 T 560 175 T 940 160 Q 1260 110 1600 190 L 1600 ${H} Z"/>
      <path class="ls-hill b" d="M -700 ${H} L -700 220 Q -360 180 -20 215 Q 200 150 380 215 T 700 205 T 940 195 Q 1260 170 1600 215 L 1600 ${H} Z"/>
      <g class="ls-cloud"><ellipse cx="150" cy="104" rx="46" ry="15"/><ellipse cx="185" cy="92" rx="30" ry="16"/></g>
      <g class="ls-cloud"><ellipse cx="640" cy="92" rx="52" ry="16"/><ellipse cx="676" cy="80" rx="30" ry="15"/></g>`;
  }

  // seq — probel bilan ajratilgan guruhlar ("ffff jjjj fjfj"), look — qurt ("id" yoki "id:shapka").
  // Har bir guruhning oxirida (oxirgisidan tashqari) probel bor: bosh barmoq mashq qilinadi.
  load(seq, look) {
    this.groups = seq.split(' ');
    this.starts = [];
    this.total = 0;
    this.groups.forEach((g, k) => {
      this.starts.push(this.total);
      this.total += [...g].length + (k < this.groups.length - 1 ? 1 : 0);
    });
    this.i = 0;
    this.logIdx = 0;
    this.hop = null;
    this.shakeT = 0;
    this.worm.innerHTML = `<g class="ls-worm-in">${characterMarkup(look)}</g>`;
    this._drawLogs();
    this.wx = this._noseX(0);
    this._render(0);
    this._style();
  }

  _logX(k) { return k * STEP; }
  _noseX(k) { return this._logX(k) + NOSE; }

  _drawLogs() {
    let g = '';
    const n = this.groups.length;
    for (let k = 0; k <= n; k++) {
      let label = '';
      if (k > 0) {
        const chars = [...this.groups[k - 1]];
        if (k < n) chars.push(' ');
        const fs = chars.length <= 4 ? 44 : chars.length <= 6 ? 36 : 30;
        const sw = fs * 0.66;
        const bw = chars.length * sw + 26;
        const x0 = LOG_W / 2 - (chars.length * sw) / 2;
        label = `<rect class="ls-key" x="${(LOG_W / 2 - bw / 2).toFixed(1)}" y="-96" width="${bw.toFixed(1)}" height="70" rx="16"/>
          <rect class="ls-curbox" x="0" y="-86" width="${(sw + 2).toFixed(1)}" height="50" rx="10"/>
          ${chars.map((c, j) => `<text class="ls-c${c === ' ' ? ' sp' : ''}" x="${(x0 + sw * (j + 0.5)).toFixed(1)}" y="-61" font-size="${fs}" text-anchor="middle" dominant-baseline="central">${esc(glyph(c))}</text>`).join('')}`;
      }
      g += `<g class="ls-log" data-k="${k}" transform="translate(${this._logX(k)} ${LOG_Y})">
        <path d="M 24 20 l -7 18 M 82 20 l 7 18 M 34 20 l -2 12 M 72 20 l 3 12" class="ls-needles"/>
        <rect x="0" y="0" width="${LOG_W}" height="22" rx="9" class="ls-wood"/>
        <path d="M 14 7 H 64 M 32 15 H 90" class="ls-grain"/>
        <ellipse cx="${LOG_W - 3}" cy="11" rx="6" ry="11" class="ls-ring"/>
        <ellipse cx="${LOG_W - 3}" cy="11" rx="2.200" ry="4.500" class="ls-ring-in"/>
        ${label}
        ${k === n ? `<path d="M ${LOG_W - 8} 0 V -50" class="ls-pole"/><path d="M ${LOG_W - 8} -50 h 24 l -5 8 l 5 8 h -24 z" class="ls-flagcloth"/>` : ''}
      </g>`;
    }
    this.world.innerHTML = g;
    this.logs = [...this.world.querySelectorAll('.ls-log')];
  }

  // i-belgi qaysi guruhda va nechanchi o'rinda
  _locate(i) {
    for (let k = this.groups.length - 1; k >= 0; k--) if (i >= this.starts[k]) return { g: k, off: i - this.starts[k] };
    return { g: 0, off: 0 };
  }

  // Joriy guruh yorqin, keyingilari xira, o'tganlari yo'qoladi; yozilgan belgilar yashil, joriy belgi ajratiladi
  _style() {
    const finished = this.i >= this.total;
    const { g, off } = finished ? { g: this.groups.length, off: 0 } : this._locate(this.i);
    for (const el of this.logs) {
      const k = Number(el.dataset.k);
      if (k === 0) continue;
      const d = k - 1 - g; // 0 — joriy guruh
      el.classList.toggle('cur', d === 0);
      el.classList.toggle('past', d < 0);
      el.style.setProperty('--o', d < 0 ? 0 : d === 0 ? 1 : Math.max(0.25, 1 - d * 0.2).toFixed(2));
      if (d !== 0) continue;
      const cs = [...el.querySelectorAll('.ls-c')];
      cs.forEach((c, j) => { c.classList.toggle('typed', j < off); c.classList.toggle('now', j === off); });
      const box = el.querySelector('.ls-curbox');
      if (cs[off] && box) box.setAttribute('x', (Number(cs[off].getAttribute('x')) - Number(box.getAttribute('width')) / 2).toFixed(1));
    }
  }

  // i — nechta belgi yozilgani. Guruh tugasa qurt keyingi xodaga sakraydi.
  advance(i) {
    if (i === this.i) return;
    this.i = i;
    const target = i >= this.total ? this.groups.length : this._locate(i).g;
    this._style();
    if (target !== this.logIdx) {
      this.logIdx = target;
      this.hop = { from: this.wx, to: this._noseX(target), t0: performance.now() };
      this._loop();
    }
  }

  // Xato bosilganda qurt titraydi
  shake() {
    this.shakeT = SHAKE_MS;
    this._loop();
  }

  _loop() {
    if (this.raf) return;
    let last = performance.now();
    const tick = (now) => {
      const dt = now - last;
      last = now;
      this.shakeT = Math.max(0, this.shakeT - dt);
      let busy = this.shakeT > 0;
      if (this.hop) {
        const t = Math.min(1, (now - this.hop.t0) / HOP_MS);
        this.wx = this.hop.from + (this.hop.to - this.hop.from) * ease(t);
        this.hopY = -Math.sin(Math.PI * t) * 50;
        this.squash = Math.sin(Math.PI * t);
        if (t >= 1) { this.hop = null; this.hopY = 0; this.squash = 0; } else busy = true;
      }
      this._render(now);
      this.raf = busy ? requestAnimationFrame(tick) : 0;
    };
    this.raf = requestAnimationFrame(tick);
  }

  _render(now) {
    const hy = this.hopY || 0;
    const sq = this.squash || 0;
    const shake = this.shakeT > 0 ? Math.sin(now * 0.09) * 5 * (this.shakeT / SHAKE_MS) : 0;
    this.world.setAttribute('transform', `translate(${(CAM_X - this.wx).toFixed(1)} 0)`);
    const sx = WORM_S * (1 + 0.1 * sq);
    const sy = WORM_S * (1 - 0.08 * sq);
    this.worm.setAttribute('transform', `translate(${(CAM_X + shake).toFixed(1)} ${(LOG_Y + hy).toFixed(1)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})`);
  }

  destroy() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.root.innerHTML = '';
  }
}
