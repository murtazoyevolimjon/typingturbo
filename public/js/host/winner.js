// G'olibni aniqlash. Natija: { id, name, status, wpm, acc, correct, wrongKeys, ... }
export const RULES = ['chars', 'wpm', 'wpm_acc'];
export const MAX_REAL_WPM = 300; // undan yuqori — shubhali

export function scoreOf(e, rule) {
  if (rule === 'chars') return e.correct;                // eng ko'p to'g'ri harf
  if (rule === 'wpm_acc') return (e.wpm * e.acc) / 100;  // tezlik aniqlik bilan birga
  return e.wpm;                                          // eng yuqori WPM
}

// Tenglikda: aniqlik yuqori, keyin xato kam bo'lgan oldinda.
function compare(a, b, rule) {
  return scoreOf(b, rule) - scoreOf(a, rule) || b.acc - a.acc || a.wrongKeys - b.wrongKeys;
}

// Natijalarni tartiblaydi va o'rin beradi. Minimal aniqlikdan past, shubhali va
// uzilgan o'yinchilarga o'rin berilmaydi (rank = null, ro'yxat oxirida).
export function rank(entries, { rule = 'wpm', minAcc = 80, maxWpm = MAX_REAL_WPM } = {}) {
  const list = entries.map((e) => {
    let status = e.status;
    if (status === 'ok') {
      if (e.wpm > maxWpm) status = 'suspicious';
      else if (e.acc < minAcc) status = 'lowacc';
    }
    return { ...e, status, rank: null };
  });

  const ranked = list.filter((e) => e.status === 'ok').sort((a, b) => compare(a, b, rule));
  ranked.forEach((e, i) => {
    e.rank = i > 0 && compare(ranked[i - 1], e, rule) === 0 ? ranked[i - 1].rank : i + 1;
  });
  const rest = list.filter((e) => e.status !== 'ok').sort((a, b) => b.wpm - a.wpm);
  return [...ranked, ...rest];
}
