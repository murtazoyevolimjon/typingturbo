const MAX_EXTRA = 8; // so'zdan ortiq yozilishi mumkin bo'lgan belgilar
export const TURBO_WORDS = 5; // ketma-ket shuncha xatosiz so'z — turbo

// o'z o'rnida to'g'ri yozilgan harflar soni
function matching(typed, word) {
  const m = Math.min(typed.length, word.length);
  let k = 0;
  for (let j = 0; j < m; j++) if (typed[j] === word[j]) k++;
  return k;
}

// Yozish holati. DOM'ga bog'liq emas — UI shu obyektning natijasiga qarab chizadi.
// Metodlar { paint: [so'z indekslari], ... } qaytaradi (o'zgarmasa null).
export class Session {
  constructor(words, { endOnLast = true } = {}) {
    this.words = words;
    this.typed = words.map(() => '');
    this.endOnLast = endOnLast;
    this.idx = 0;
    this.minIdx = 0; // bundan oldingi so'zlarga qaytib bo'lmaydi (ekrandan chiqib ketgan)
    this.startedAt = null;
    this.finished = false;
    this.keys = 0;
    this.wrongKeys = 0;
    this.errChars = {};
    this.samples = [];
    this.streak = 0;       // ketma-ket xatosiz so'zlar
    this.turbo = false;
    this.wordErr = false;  // joriy so'zda xato bo'lganmi (tuzatilgan bo'lsa ham)
    this.correctWords = 0; // to'liq to'g'ri yozilgan so'zlar
    this.lastDone = false; // matnning oxirgi so'zi tugatilganmi (probelsiz tugaydi)
  }

  addWords(more) {
    for (const w of more) { this.words.push(w); this.typed.push(''); }
  }

  _begin(now) {
    if (this.startedAt !== null) return false;
    this.startedAt = now;
    return true;
  }

  type(ch, now) {
    if (this.finished) return null;
    const i = this.idx;
    const w = this.words[i];
    const t = this.typed[i];

    // Ortiqcha harf chegarasiga yetganda ham tugma "o'lik" bo'lmaydi: xato sifatida hisoblanadi
    // (ekranda yangi harf chizilmaydi), yozish davom etadi — probel yoki Backspace bilan chiqiladi.
    const full = t.length >= w.length + MAX_EXTRA;
    const started = this._begin(now);
    const want = w[t.length];
    const ok = !full && ch === want;
    if (!full) this.typed[i] = t + ch;
    this.keys++;
    let turbo;
    if (!ok) {
      this.wrongKeys++;
      if (want !== undefined) this.errChars[want] = (this.errChars[want] || 0) + 1;
      this.wordErr = true;
      this.streak = 0;
      if (this.turbo) { this.turbo = false; turbo = 'off'; }
    }
    const done = this.endOnLast && i === this.words.length - 1 && this.typed[i].length >= w.length;
    if (done) {
      this.finished = true;
      this.lastDone = true;
      if (this.typed[i] === w) this.correctWords++;
    }
    return { started, ok, wrong: !ok, turbo, done, paint: full ? [] : [i] };
  }

  space() {
    if (this.finished) return null;
    const i = this.idx;
    const t = this.typed[i];
    if (t === '' || i >= this.words.length - 1) return null;
    this.keys++;
    if (t !== this.words[i]) this.wrongKeys++;

    // turbo: so'z to'g'ri va butun so'z davomida birorta ham xato bo'lmagan bo'lsa
    const clean = t === this.words[i] && !this.wordErr;
    let turbo;
    let wrong = false;
    if (clean) {
      this.streak++;
      if (!this.turbo && this.streak >= TURBO_WORDS) { this.turbo = true; turbo = 'on'; }
    } else {
      wrong = !this.wordErr; // harf xatosi allaqachon hisoblangan; harf tashlab ketilgan bo'lsa — endi xato
      this.streak = 0;
      if (this.turbo) { this.turbo = false; turbo = 'off'; }
    }
    this.wordErr = false;
    if (t === this.words[i]) this.correctWords++;
    this.idx = i + 1;
    return { ok: t === this.words[i], wrong, turbo, paint: [i, i + 1] };
  }

  backspace() {
    if (this.finished) return null;
    const i = this.idx;
    const t = this.typed[i];
    if (t) {
      this.typed[i] = t.slice(0, -1);
      return { paint: [i] };
    }
    // oldingi so'z xato bo'lsa, unga qaytish mumkin
    if (i > this.minIdx && this.typed[i - 1] !== this.words[i - 1]) {
      this.idx = i - 1;
      this.wordErr = true; // u so'z xato edi
      return { paint: [i, i - 1] };
    }
    return null;
  }

  deleteWord() {
    if (this.finished) return null;
    const i = this.idx;
    if (this.typed[i]) { this.typed[i] = ''; return { paint: [i] }; }
    return this.backspace();
  }

  // WPM hisobiga kiradigan belgilar: to'liq to'g'ri so'zlar (+ probel) va joriy so'zning to'g'ri boshlanishi.
  correctChars() {
    let n = 0;
    for (let i = 0; i < this.idx; i++) {
      if (this.typed[i] === this.words[i]) n += this.words[i].length + 1;
    }
    const t = this.typed[this.idx];
    if (t && this.words[this.idx].startsWith(t)) n += t.length;
    return n;
  }

  // Qurt masofasi: o'z o'rnida to'g'ri yozilgan har bir harf. Xato harf faqat o'zini yo'qotadi
  // (so'zning qolgani sanalaveradi), qurt to'xtab qolmaydi — jazo titrash va sekinlashish bilan beriladi.
  // To'g'ri yozilgan so'zdan keyingi probel ham 1 belgi.
  progressChars() {
    let n = 0;
    for (let i = 0; i < this.idx; i++) {
      n += matching(this.typed[i], this.words[i]);
      if (this.typed[i] === this.words[i]) n++;
    }
    return n + matching(this.typed[this.idx], this.words[this.idx]);
  }

  charCounts() {
    let correct = 0, incorrect = 0, extra = 0, missed = 0;
    for (let i = 0; i <= this.idx; i++) {
      const t = this.typed[i];
      const w = this.words[i];
      const m = Math.min(t.length, w.length);
      for (let k = 0; k < m; k++) t[k] === w[k] ? correct++ : incorrect++;
      extra += Math.max(0, t.length - w.length);
      if (i < this.idx) missed += Math.max(0, w.length - t.length);
    }
    return { correct, incorrect, extra, missed };
  }

  // Yozilgan so'zlar: tugatilgan (probel bosilgan) so'zlar va ulardan nechtasi to'liq to'g'ri.
  wordCounts() {
    return { typed: this.idx + (this.lastDone ? 1 : 0), correct: this.correctWords };
  }

  _sample(t) {
    return { t, correct: this.correctChars(), keys: this.keys, wrong: this.wrongKeys, words: this.wordCounts().typed, okWords: this.correctWords };
  }

  // Har soniya oxirida kumulyativ holatni saqlaydi (grafik uchun).
  sampleTo(sec) {
    while (this.samples.length < sec) this.samples.push(this._sample(this.samples.length + 1));
  }

  exportData(elapsed) {
    const samples = this.samples.filter((s) => s.t <= elapsed);
    const lastT = samples.length ? samples[samples.length - 1].t : 0;
    if (elapsed - lastT >= 0.5) samples.push(this._sample(elapsed));
    return {
      elapsed,
      correctChars: this.correctChars(),
      keys: this.keys,
      wrongKeys: this.wrongKeys,
      counts: this.charCounts(),
      words: this.wordCounts(),
      samples,
      errChars: { ...this.errChars },
    };
  }
}
