// Trassa: bir yoki bir nechta qatordagi qurtlar. Animatsiya faqat kerak bo'lganda requestAnimationFrame bilan yuradi.
import { Lane, LANE_H, COMPACT_H } from './worm.js';
import { planLanes } from './scale.js';

export class Track {
  // fitHeight() — berilsa, hamma qator shu balandlikka sig'diriladi (proyektor ko'rinishi)
  constructor(svg, { u = 1, fitHeight = null } = {}) {
    this.svg = svg;
    this.u = u;
    this.fitHeight = fitHeight;
    this.lanes = [];
    this.opts = {};
    this.raf = 0;
    this.last = 0;
    this._loop = (now) => this.loop(now);
    this._kick = () => this.kick();
  }

  // list: [{ id, name, skin?, ease?, onNameClick? }]
  setLanes(list) {
    this.svg.replaceChildren();
    this.byId = new Map();
    this.groups = [];
    this.lanes = list.map((l, i) => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('transform', `translate(0,${i * LANE_H * this.u})`);
      this.svg.appendChild(g);
      this.groups.push(g);
      const lane = new Lane(g, { ...l, u: this.u, onChange: this._kick });
      this.byId.set(l.id, lane);
      return lane;
    });
    this.svg.style.height = `${this.lanes.length * LANE_H * this.u}px`;
  }

  lane(id) { return this.byId.get(id); }

  // opts: { target: 0..1 | null, label, flag }
  configure(opts) {
    this.opts = opts;
    this.resize();
  }

  resize() {
    const w = this.svg.clientWidth;
    if (!w) return;
    const n = this.lanes.length;
    const plan = this.fitHeight
      ? planLanes(n, w, this.fitHeight(), LANE_H, COMPACT_H)
      : { compact: false, cols: 1, rows: n, u: this.u, colW: w, gap: 0, gutter: 0 };
    const rowH = (plan.compact ? COMPACT_H : LANE_H) * plan.u;
    let bottom = plan.rows * rowH;
    this.lanes.forEach((l, i) => {
      const col = Math.floor(i / plan.rows); // avval chap ustun yuqoridan pastga, keyin o'ng ustun
      const row = i % plan.rows;
      this.groups[i].setAttribute('transform', `translate(${(col * (plan.colW + plan.gap)).toFixed(1)},${(row * rowH).toFixed(1)})`);
      if (this.fitHeight) l.setScale(plan.u, plan.gutter);
      // maqsad yorlig'i faqat har ustunning pastki qatorida (hamma qatorda takrorlanmasin); chiziq hammasida
      const labeled = !!this.opts.label && (row === plan.rows - 1 || i === n - 1);
      l.layout(plan.colW, labeled ? this.opts : { ...this.opts, label: '' });
      if (labeled) { // yorliq qatordan pastga chiqsa, kesilib qolmasin
        const ground = (plan.compact ? COMPACT_H - 8 : 100) * plan.u;
        const fs = Math.max(9, 11 * plan.u);
        bottom = Math.max(bottom, row * rowH + ground + 17 * plan.u + fs / 2 + 6);
      }
    });
    this.svg.style.height = `${Math.ceil(bottom)}px`;
  }

  reset() {
    for (const l of this.lanes) l.reset();
  }

  kick() {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this._loop);
  }

  loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    let busy = false;
    for (const l of this.lanes) if (l.step(dt, now)) busy = true;
    this.raf = busy ? requestAnimationFrame(this._loop) : 0;
  }
}
