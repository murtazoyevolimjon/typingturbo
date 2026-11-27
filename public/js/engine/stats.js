// WPM / aniqlik / consistency hisobi. 1 so'z = 5 belgi.
export const LEVELS = [
  { min: 0, id: 'beginner', label: 'Boshlovchi' },
  { min: 30, id: 'mid', label: "O'rta" },
  { min: 50, id: 'fast', label: 'Tez' },
  { min: 80, id: 'master', label: 'Usta' },
];

const r2 = (n) => Math.round(n * 100) / 100;

export function levelFor(wpm) {
  let lvl = LEVELS[0];
  for (const l of LEVELS) if (wpm >= l.min) lvl = l;
  return lvl;
}

export function wpmOf(chars, seconds) {
  return seconds > 0 ? chars / 5 / (seconds / 60) : 0;
}

export function accuracyOf(keys, wrongKeys) {
  return keys > 0 ? ((keys - wrongKeys) / keys) * 100 : 0;
}

// Raw tezlik qanchalik tekis bo'lsa, shuncha yuqori (0..100).
export function consistency(values) {
  if (values.length < 2) return 100;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean <= 0) return 0;
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
  const cv = sd / mean;
  const c = 100 * (1 - Math.tanh(cv + cv ** 3 / 3 + cv ** 5 / 5));
  return r2(Math.min(100, Math.max(0, c)));
}

// Kumulyativ snapshot'lardan har soniyadagi qatorni quradi.
// sample: { t, correct, keys, wrong }
export function buildSeries(samples) {
  const out = [];
  let prev = { t: 0, correct: 0, keys: 0, wrong: 0 };
  for (const s of samples) {
    const dt = s.t - prev.t;
    if (dt < 0.5 && out.length) continue;
    out.push({
      t: s.t,
      wpm: r2(wpmOf(s.correct, s.t)),
      raw: r2(wpmOf(s.keys - prev.keys, dt)),
      err: s.wrong - prev.wrong,
      words: s.words ?? 0,       // shu soniyagacha yozilgan so'zlar (jami)
      okWords: s.okWords ?? 0,   // ulardan to'liq to'g'rilari
    });
    prev = s;
  }
  return out;
}

export function errorList(errChars, limit = 12) {
  return Object.entries(errChars)
    .map(([ch, count]) => ({ ch, count }))
    .sort((a, b) => b.count - a.count || a.ch.localeCompare(b.ch))
    .slice(0, limit);
}

// Session.exportData() natijasidan yakuniy natija obyekti.
export function summarize(d) {
  const elapsed = Math.max(d.elapsed, 0.1);
  const series = buildSeries(d.samples);
  return {
    wpm: r2(wpmOf(d.correctChars, elapsed)),
    raw: r2(wpmOf(d.keys, elapsed)),
    acc: r2(accuracyOf(d.keys, d.wrongKeys)),
    consistency: consistency(series.map((s) => s.raw)),
    elapsed: r2(elapsed),
    keys: d.keys,
    wrongKeys: d.wrongKeys,
    counts: d.counts,
    words: d.words || { typed: 0, correct: 0 },
    series,
    errList: errorList(d.errChars),
  };
}
