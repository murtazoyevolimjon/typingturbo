// Barmoq mashqi: belgilar ketma-ketligi. To'g'ri tugma — keyingi belgiga o'tadi, xato — joyida qoladi (xato sanaladi).
// DOM'ga bog'liq emas.
export class Drill {
  constructor(seq) {
    this.seq = [...seq];
    this.i = 0;
    this.keys = 0;
    this.wrong = 0;
    this.startedAt = null;
    this.done = false;
    this.misses = {}; // belgi -> necha marta xato bosilgan (qaysi tugmalar qiyin)
  }

  get target() { return this.seq[this.i]; }

  press(ch, now) {
    if (this.done) return null;
    const started = this.startedAt === null;
    if (started) this.startedAt = now;
    this.keys++;
    const ok = ch === this.seq[this.i];
    if (ok) {
      this.i++;
      if (this.i >= this.seq.length) this.done = true;
    } else {
      this.wrong++;
      const want = this.seq[this.i];
      this.misses[want] = (this.misses[want] || 0) + 1;
    }
    return { ok, started, done: this.done };
  }

  accuracy() {
    return this.keys ? Math.round(((this.keys - this.wrong) / this.keys) * 1000) / 10 : 100;
  }

  // 5 belgi = 1 so'z
  wpm(now) {
    if (this.startedAt === null) return 0;
    const min = Math.max((now - this.startedAt) / 60000, 1 / 600);
    return Math.round((this.i / 5 / min) * 10) / 10;
  }
}