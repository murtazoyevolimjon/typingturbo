import { t } from '../i18n/index.js';

// Grafik ustiga sichqoncha (yoki barmoq) olib borilganda shu soniyadagi ma'lumot ko'rsatiladi:
// nechta so'z yozilgani, tezlik va xatolar. wrap — canvas turgan nisbiy konteyner.
export function attachHover(canvas, series, wrap) {
  const tip = wrap.querySelector('.chart-tip');
  const guide = wrap.querySelector('.chart-guide');

  const show = (clientX) => {
    const g = canvas._geo;
    if (!g || !series.length) return;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    let best = 0;
    let bestD = Infinity;
    series.forEach((s, i) => {
      const d = Math.abs(g.x(s.t) - mx);
      if (d < bestD) { bestD = d; best = i; }
    });
    const s = series[best];
    const px = g.x(s.t);

    guide.style.left = `${px}px`;
    guide.style.top = `${g.top}px`;
    guide.style.height = `${g.bottom - g.top}px`;
    guide.hidden = false;

    tip.innerHTML = `
      <b>${t('tip.sec', { n: Math.round(s.t) })}</b>
      <span class="tw">${t('tip.words', { n: s.words, ok: s.okWords })}</span>
      <span>${Math.round(s.wpm)} ${t('unit.wpm')} &middot; raw ${Math.round(s.raw)}</span>
      ${s.err ? `<span class="tbad">${t('tip.err', { n: s.err })}</span>` : ''}`;
    tip.hidden = false;
    const tw = tip.offsetWidth;
    // o'ng chetga yaqin bo'lsa, ko'rsatkichning chap tomoniga chiqadi
    const left = px + 14 + tw > rect.width ? px - 14 - tw : px + 14;
    tip.style.left = `${Math.max(0, left)}px`;
  };
  const hide = () => { tip.hidden = true; guide.hidden = true; };

  canvas.addEventListener('mousemove', (e) => show(e.clientX));
  canvas.addEventListener('mouseleave', hide);
  canvas.addEventListener('touchstart', (e) => show(e.touches[0].clientX), { passive: true });
  canvas.addEventListener('touchmove', (e) => show(e.touches[0].clientX), { passive: true });
  canvas.addEventListener('touchend', hide);
}

// Har soniyadagi tezlik grafigi (yengil canvas). series: [{ t, wpm, raw, err, words, okWords }]
export function drawChart(canvas, series) {
  const css = getComputedStyle(document.documentElement);
  const color = (n) => css.getPropertyValue(n).trim();
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  ctx.font = '12px ui-monospace, Consolas, monospace';

  const pad = { l: 38, r: 10, t: 10, b: 24 };
  const W = w - pad.l - pad.r;
  const H = h - pad.t - pad.b;
  if (!series.length) return;

  const top = Math.max(10, ...series.map((s) => Math.max(s.wpm, s.raw)));
  // 4-6 ta gorizontal chiziq: qadam 1/2/5 × 10^n
  const rough = top / 5;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((k) => k * pow).find((s) => s >= rough);
  const max = Math.ceil(top / step) * step;
  const t0 = series[0].t;
  const t1 = series[series.length - 1].t;
  const x = (t) => pad.l + (t1 === t0 ? W / 2 : ((t - t0) / (t1 - t0)) * W);
  const y = (v) => pad.t + H - (v / max) * H;
  canvas._geo = { x, top: pad.t, bottom: pad.t + H }; // sichqoncha ko'rsatkichi uchun

  // to'r
  ctx.strokeStyle = color('--line');
  ctx.fillStyle = color('--muted');
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  for (let v = 0; v <= max; v += step) {
    ctx.beginPath();
    ctx.moveTo(pad.l, y(v) + 0.5);
    ctx.lineTo(w - pad.r, y(v) + 0.5);
    ctx.stroke();
    ctx.fillText(String(v), pad.l - 6, y(v) + 4);
  }
  ctx.textAlign = 'center';
  const every = Math.max(1, Math.ceil(series.length / 8));
  series.forEach((s, i) => { if (i % every === 0) ctx.fillText(String(Math.round(s.t)), x(s.t), h - 6); });

  const line = (key, stroke, width) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    series.forEach((s, i) => (i ? ctx.lineTo(x(s.t), y(s[key])) : ctx.moveTo(x(s.t), y(s[key]))));
    ctx.stroke();
  };
  // tezlik chizig'i ostidagi yumshoq maydon
  ctx.beginPath();
  series.forEach((s, i) => (i ? ctx.lineTo(x(s.t), y(s.wpm)) : ctx.moveTo(x(s.t), y(s.wpm))));
  ctx.lineTo(x(t1), y(0));
  ctx.lineTo(x(t0), y(0));
  ctx.closePath();
  ctx.fillStyle = color('--accent-soft');
  ctx.fill();

  line('raw', color('--untyped'), 2);
  line('wpm', color('--accent'), 3);

  // xato bo'lgan soniyalar: raw chizig'ida qizil nuqta
  ctx.fillStyle = color('--error');
  for (const s of series) {
    if (!s.err) continue;
    ctx.beginPath();
    ctx.arc(x(s.t), y(s.raw), 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
