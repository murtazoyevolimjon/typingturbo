// Qisqa konfetti: butun ekran ustida, bosishlarga xalaqit bermaydi va o'zi o'chadi. Kutubxonasiz (canvas).
const COLORS = ['#2e9e4f', '#ff7a1a', '#f5b82e', '#3fa7e8', '#f59bc0', '#b48cf2', '#f2504b'];
const rnd = (lo, hi) => lo + Math.random() * (hi - lo);

// Qaytgan funksiya konfettini darrov o'chiradi (ekran almashganda). "Harakatni kamaytirish" yoqilgan bo'lsa chiqmaydi.
export function confetti({ count = 180, duration = 4500 } = {}) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti';
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);

  // ikki pastki burchakdan otiladi, havo qarshiligida sekinlashib, tebranib tushadi
  const drag = 2.2;
  const gravity = h * 0.9;
  const parts = Array.from({ length: count }, (_, i) => {
    const left = i % 2 === 0;
    return {
      x: left ? -8 : w + 8, y: h * rnd(0.55, 0.9),
      vx: (left ? 1 : -1) * w * rnd(0.12, 1.4), vy: -h * rnd(1.4, 2.8),
      size: rnd(7, 14), spin: rnd(-12, 12), angle: rnd(0, Math.PI * 2),
      color: COLORS[i % COLORS.length], delay: rnd(0, 0.3),
    };
  });

  let raf = 0;
  const t0 = performance.now();
  let last = t0;
  const stop = () => { cancelAnimationFrame(raf); canvas.remove(); };
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const age = now - t0;
    if (age > duration) { stop(); return; }
    g.clearRect(0, 0, w, h);
    g.globalAlpha = Math.max(0, Math.min(1, (duration - age) / 900));
    for (const p of parts) {
      if (age < p.delay * 1000) continue;
      p.vx -= p.vx * drag * dt;
      p.vy += (gravity - p.vy * drag) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.angle);
      g.fillStyle = p.color;
      g.fillRect(-p.size / 2, -p.size / 4, p.size, (p.size / 2) * Math.abs(Math.cos(p.angle * 1.7)) + 2);
      g.restore();
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return stop;
}
