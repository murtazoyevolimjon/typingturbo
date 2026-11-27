// Trassa: bir yoki bir nechta qatordagi qurtlar. Animatsiya faqat kerak bo'lganda requestAnimationFrame bilan yuradi.
import { Lane, LANE_H } from './worm.js';

export class Track {
  constructor(svg, { u = 1 } = {}) {
    this.svg = svg;
    this.u = u;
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
    this.lanes = list.map((l, i) => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('transform', `translate(0,${i * LANE_H * this.u})`);
      this.svg.appendChild(g);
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
    // maqsad yorlig'i faqat pastki qatorda (10 ta qatorda takrorlanib ekranni to'ldirmasligi uchun); chiziq hammasida
    const last = this.lanes.length - 1;
    this.lanes.forEach((l, i) => l.layout(w, i === last ? this.opts : { ...this.opts, label: '' }));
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
