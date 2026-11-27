// Yengil tovushlar (Web Audio, fayl kerak emas).
let ctx = null;
let enabled = false;

export function setEnabled(v) { enabled = v; }

function beep(freq, dur, type, vol, delay = 0) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch { /* tovush ishlamasa ham o'yin davom etadi */ }
}

export function key(ok) {
  if (!enabled) return;
  if (ok) beep(520 + Math.random() * 60, 0.05, 'triangle', 0.06);
  else beep(140, 0.08, 'square', 0.07);
}

// 3-2-1 sanog'i
export function tick(go) {
  if (!enabled) return;
  beep(go ? 880 : 520, go ? 0.25 : 0.1, 'triangle', 0.1);
}

export function turbo() {
  if (!enabled) return;
  beep(440, 0.07, 'sawtooth', 0.05);
  beep(660, 0.07, 'sawtooth', 0.05, 0.07);
  beep(990, 0.12, 'sawtooth', 0.05, 0.14);
}

export function done(record) {
  if (!enabled) return;
  beep(660, 0.12, 'triangle', 0.1);
  beep(880, 0.16, 'triangle', 0.1, 0.12);
  if (record) beep(1175, 0.22, 'triangle', 0.1, 0.26);
}
