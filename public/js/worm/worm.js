// Bitta qatordagi (lane) qahramon: shilliq iz, ism nishonchasi, turbo va xato effektlari.
// Har kadrda faqat bir nechta transform yangilanadi (tana, ko'z poyalari, chig'anoq).
import { characterMarkup, resolveLook, DEFAULT_SKIN } from './skins.js';

const NS = 'http://www.w3.org/2000/svg';
const HIT_MS = 350;   // titrash davomiyligi
const SLOW_MS = 900;  // sekinlashish davomiyligi
export const LANE_H = 124; // bitta qatorning balandligi (u = 1 da)
export const COMPACT_H = 76; // zich ko'rinish (proyektorda ko'p qurt): ism ustida emas, chapda turadi

function svgEl(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Lane {
  // u — o'lcham koeffitsiyenti; ease — maqsadga intilish tezligi; onChange — animatsiyani uyg'otish
  constructor(parent, { name, skin = DEFAULT_SKIN, u = 1, ease = 9, onNameClick, onChange }) {
    this.u = u;
    this.ease = ease;
    this.onChange = onChange || (() => {});
    this.frac = 0;
    this.x = this.target = 0;
    this.phase = 0;
    this.speed = 0;
    this.tl = 0;          // turbo darajasi 0..1 (silliq o'tish)
    this.turboOn = false;
    this.hitT = 0;
    this.slowT = 0;

    this.g = svgEl('g', { class: 'lane' }, parent);
    this.decor = svgEl('g', {}, this.g);
    this.glow = svgEl('rect', { class: 'tr-glow' }, this.g);
    this.trail = svgEl('rect', { class: 'tr-trail' }, this.g);
    this.lines = [0, 1, 2].map(() => svgEl('rect', { class: 'tr-speed' }, this.g));
    this.halo = svgEl('circle', { class: 'tr-halo' }, this.g);
    this.body = svgEl('g', {}, this.g);
    this.setSkin(skin);

    // ism nishonchasi (qurt ustida)
    this.tag = svgEl('rect', { class: 'tr-tag', rx: 9 }, this.g);
    this.nameEl = svgEl('text', { class: 'tr-name' }, this.g);
    if (onNameClick) {
      for (const el of [this.tag, this.nameEl]) {
        el.classList.add('clickable');
        el.addEventListener('click', onNameClick);
      }
    }
    this.setName(name || '');
  }

  // Qahramonni almashtirish (tanlangan qurt)
  setSkin(id) {
    this.skin = resolveLook(id).s;
    this.g.style.setProperty('--worm', this.skin.body);
    this.body.innerHTML = characterMarkup(id);
    const pivot = (el) => ({ el, px: Number(el.dataset.px), py: Number(el.dataset.py) });
    this.eyes = [...this.body.querySelectorAll('[data-part=eye]')].map(pivot);
    this.sways = [...this.body.querySelectorAll('[data-part=sway]')].map(pivot);
    const shell = this.body.querySelector('[data-part=shell]');
    this.shell = shell ? pivot(shell) : null;
    if (this.hx0 !== undefined) this.render(0);
  }

  // Qator o'lchami va ko'rinishini o'zgartiradi; keyin layout() chaqiriladi.
  // gutter — zich ko'rinishda ism uchun chapdagi joy kengligi (0 — oddiy ko'rinish)
  setScale(u, gutter = 0) {
    this.u = u;
    this.gutter = gutter;
    this.setName(this.name);
  }

  setName(name) {
    this.name = name;
    this.fs = this.gutter ? clamp(COMPACT_H * this.u * 0.36, 11, 16) : Math.max(10, 12.5 * this.u);
    let shown = name;
    if (this.gutter) { // uzun ism ajratilgan joyga sig'dirib qisqartiriladi
      const max = Math.max(4, Math.floor((this.gutter - 22) / (0.6 * this.fs)));
      if (name.length > max) shown = `${name.slice(0, max - 1)}…`;
    }
    this.nameEl.textContent = shown;
    this.nameEl.setAttribute('font-size', this.fs);
    this.nameHalf = (shown.length * 0.6 * this.fs) / 2 + 9; // nishonchaning yarim kengligi
    this.tag.setAttribute('width', this.nameHalf * 2);
    this.tag.setAttribute('height', this.fs + 9);
  }

  // Trassa kengligi o'zgarganda statik qismlarni qayta chizadi.
  // opts: { target: 0..1 | null, label, flag }
  layout(width, { target = null, label = '', flag = false } = {}) {
    const u = this.u;
    this.width = width;
    this.len = 76 * u;           // qurt uzunligi (dumidan burnigacha)
    const left = this.gutter || 0;
    const gy = (this.gutter ? COMPACT_H - 8 : 100) * u; // qurt turgan yer chizig'i
    this.gy = gy;
    this.hx0 = left + 12 * u + this.len;
    this.hx1 = Math.max(this.hx0 + 50, width - (flag ? 40 : 18) * u - 8);

    this.decor.replaceChildren();
    svgEl('rect', { x: left, y: gy - 4 * u, width: Math.max(0, width - left), height: 13 * u, rx: 6.5 * u, class: 'tr-ground' }, this.decor);
    // maysa o'tlari (bir marta chiziladi, animatsiyaga aralashmaydi)
    for (let x = left + 26 * u, i = 0; x < width - 10; x += (34 + ((i * 17) % 22)) * u, i++) {
      const h = (6 + ((i * 7) % 5)) * u;
      svgEl('path', { d: `M${x} ${gy - 4 * u}q-${1 * u} -${h * 0.6} -${3 * u} -${h}M${x} ${gy - 4 * u}q${1.5 * u} -${h * 0.7} ${4 * u} -${h * 0.9}`, class: 'tr-tuft' }, this.decor);
    }
    if (target !== null) {
      const x = this.xAt(target);
      const fs = Math.max(9, 11 * u);
      const w = label.length * 0.62 * fs + 16;
      svgEl('line', { x1: x, x2: x, y1: gy - 62 * u, y2: gy + 10 * u, class: 'tr-target' }, this.decor);
      if (label) {
        svgEl('rect', { x: x - w / 2, y: gy + 17 * u - fs * 0.5 - 4, width: w, height: fs + 8, rx: (fs + 8) / 2, class: 'tr-flag' }, this.decor);
        const t = svgEl('text', { x, y: gy + 17 * u, class: 'tr-label', 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': fs }, this.decor);
        t.textContent = label;
      }
    }
    if (flag) {
      const fx = this.hx1 + 24 * u;
      const s = 5 * u;
      svgEl('line', { x1: fx, x2: fx, y1: gy - 60 * u, y2: gy + 8 * u, class: 'tr-pole' }, this.decor);
      for (let c = 0; c < 2; c++) {
        for (let r = 0; r < 6; r++) {
          svgEl('rect', { x: fx + c * s, y: gy - 60 * u + r * s, width: s, height: s, class: (c + r) % 2 ? 'tr-chk-a' : 'tr-chk-b' }, this.decor);
        }
      }
    }

    this.glow.setAttribute('y', gy - 5.5 * u);
    this.glow.setAttribute('height', 9 * u);
    this.trail.setAttribute('y', gy - 3.5 * u);
    this.trail.setAttribute('height', 5 * u);
    this.halo.setAttribute('r', 40 * u);
    this.lines.forEach((l, i) => {
      l.setAttribute('height', 1.8 * u);
      l.setAttribute('width', (10 + i * 5) * u);
    });

    this.target = this.x = this.xAt(this.frac);
    this.render(0);
  }

  xAt(f) { return this.hx0 + clamp(f, 0, 1) * (this.hx1 - this.hx0); }

  setFrac(f) {
    this.frac = clamp(f, 0, 1);
    this.target = this.xAt(this.frac);
    this.onChange();
  }

  setTurbo(on) {
    if (on === this.turboOn) return;
    this.turboOn = on;
    this.nameEl.classList.toggle('turbo', on);
    this.tag.classList.toggle('turbo', on);
    this.onChange();
  }

  // Xato: qurt titraydi va sekinlashadi.
  hit() {
    this.hitT = HIT_MS;
    this.slowT = SLOW_MS;
    this.onChange();
  }

  reset() {
    this.frac = 0;
    this.turboOn = false;
    this.nameEl.classList.remove('turbo');
    this.tag.classList.remove('turbo');
    this.tl = 0; this.speed = 0; this.phase = 0; this.hitT = 0; this.slowT = 0;
    if (this.hx0 !== undefined) { this.target = this.x = this.xAt(0); this.render(0); }
  }

  // dt — soniya. Animatsiya hali tugamagan bo'lsa true qaytaradi.
  step(dt, now) {
    const mult = (this.turboOn ? 1.8 : 1) * (1 - 0.65 * (this.slowT / SLOW_MS));
    const dx = (this.target - this.x) * (1 - Math.exp(-this.ease * mult * dt));
    this.x += dx;
    this.phase += Math.abs(dx) * 0.22;
    this.speed += (Math.abs(dx) / dt - this.speed) * Math.min(1, dt * 10);
    this.tl += ((this.turboOn ? 1 : 0) - this.tl) * Math.min(1, dt * 6);
    this.hitT = Math.max(0, this.hitT - dt * 1000);
    this.slowT = Math.max(0, this.slowT - dt * 1000);
    this.render(now);
    return Math.abs(this.target - this.x) > 0.3 || this.speed > 1 || this.hitT > 0 || this.slowT > 0 || this.turboOn || this.tl > 0.01;
  }

  render(now) {
    const u = this.u;
    const x = this.x;
    const moving = Math.min(1, this.speed / 150);
    const hitK = this.hitT > 0 ? this.hitT / HIT_MS : 0;
    const wave = Math.sin(this.phase);

    // tana: yurganda cho'ziladi va qisiladi (burun joyida, dum ergashadi)
    const sx = (1 + 0.1 * moving * wave) * u;
    const sy = (1 - 0.07 * moving * wave) * (1 - 0.1 * hitK) * u;
    const shake = hitK ? Math.sin(now * 0.09) * 3 * u * hitK : 0;
    this.body.setAttribute('transform', `translate(${(x + shake).toFixed(1)},${this.gy}) scale(${sx.toFixed(3)},${sy.toFixed(3)})`);

    // ko'z poyalari, chig'anoq va ro'mol/lenta tebranadi
    this.eyes.forEach((e, i) => {
      const a = Math.sin(this.phase * 1.4 + i * 1.3) * 8 * moving + (hitK ? Math.sin(now * 0.07 + i * 2) * 12 * hitK : 0);
      e.el.setAttribute('transform', `rotate(${a.toFixed(1)} ${e.px} ${e.py})`);
    });
    if (this.shell) {
      const a = Math.sin(this.phase * 0.9 + 1) * 3 * moving + (hitK ? Math.sin(now * 0.08) * 7 * hitK : 0);
      this.shell.el.setAttribute('transform', `rotate(${a.toFixed(1)} ${this.shell.px} ${this.shell.py})`);
    }
    this.sways.forEach((s, i) => {
      const a = Math.sin(this.phase * 1.6 + 2 + i) * 12 * (0.25 + moving) - 6 * moving;
      s.el.setAttribute('transform', `rotate(${a.toFixed(1)} ${s.px} ${s.py})`);
    });

    // turbo: yorqin gard va chiziqlar
    this.halo.setAttribute('cx', (x - 36 * u + shake).toFixed(1));
    this.halo.setAttribute('cy', (this.gy - 24 * u).toFixed(1));
    this.halo.setAttribute('opacity', (this.tl * 0.32).toFixed(2));

    // shilliq iz
    const start = (this.gutter || 0) + 6 * u;
    const w = Math.max(0, x - this.len * 0.62 - start);
    this.trail.setAttribute('x', start);
    this.trail.setAttribute('width', w);
    this.trail.setAttribute('opacity', (0.32 + this.tl * 0.4).toFixed(2));
    this.glow.setAttribute('x', start);
    this.glow.setAttribute('width', w);
    this.glow.setAttribute('opacity', (this.tl * 0.45).toFixed(2));

    const tail = x - this.len - 8 * u;
    for (let i = 0; i < 3; i++) {
      const off = (now * 0.35 + i * 17) % 30;
      this.lines[i].setAttribute('transform', `translate(${(tail - 14 * u - off).toFixed(1)},${(this.gy - 20 * u + (i - 1) * 6 * u).toFixed(1)})`);
      this.lines[i].setAttribute('opacity', (this.tl * 0.8).toFixed(2));
    }

    // ism nishonchasi qurt ustida turadi (zich ko'rinishda — chapda qo'zg'almaydi)
    const nx = this.gutter ? this.nameHalf + 1 : clamp(x - 36 * u, this.nameHalf + 4, this.width - this.nameHalf - 4);
    const ny = this.gutter ? this.gy - 18 * u : 16 * u + Math.sin(this.phase * 0.5) * moving * u * 1.5;
    this.nameEl.setAttribute('x', nx.toFixed(1));
    this.nameEl.setAttribute('y', ny.toFixed(1));
    this.tag.setAttribute('x', (nx - this.nameHalf).toFixed(1));
    this.tag.setAttribute('y', (ny - (this.fs + 9) / 2).toFixed(1));
  }
}
