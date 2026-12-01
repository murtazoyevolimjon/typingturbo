// "Chiniqmoq": barmoqlarni to'g'ri qo'yishni o'rgatadigan darslar. DOM'ga bog'liq emas.
// 3 bo'lim: harflar (barmoq-barmoq), sonlar, belgilar. Har bir dars — yangi tugmalar + shu paytgacha o'rganilganlar.
// assist (1 → 0): klaviatura va qo'llar ko'rsatmasi darslar o'tgan sari xiralashadi, oxirida butunlay yo'qoladi.
import { fingerOf } from './fingers.js';

export const PASS_ACC = 90; // shundan past aniqlikda dars o'tilmagan hisoblanadi
export const GROUP_IDS = ['letters', 'numbers', 'symbols'];

const isLetter = (c) => /^[a-z]$/.test(c);

let _groups = null;

function build() {
  const out = [];
  const add = (id, base, steps, assists, tail) => {
    const lessons = [];
    let pool = base;
    steps.forEach(([keys, kind = id === 'numbers' ? 'numbers' : 'letters'], i) => {
      pool += keys;
      lessons.push({ id: `${id}${i + 1}`, level: id, n: i + 1, keys: [...keys], pool: [...pool], kind });
    });
    for (const extra of tail(pool)) lessons.push({ id: `${id}${lessons.length + 1}`, level: id, n: lessons.length + 1, ...extra });
    lessons.forEach((l, i) => { l.assist = assists[i] ?? 0; });
    out.push({ id, lessons });
    return pool;
  };
  const review = (pool, kind = 'review') => ({ keys: [...pool], pool: [...pool], kind });

  const letters = add('letters', '', [['fj'], ['dk'], ['sl'], ['a;'], ['rtgvb'], ['uyhnm'], ['eci'], ['wxo'], ['qzp']],
    [1, 0.9, 0.8, 0.7, 0.55, 0.45, 0.35, 0.2, 0.1, 0], (p) => [review(p)]);
  const abc = [...letters].filter(isLetter);
  add('numbers', '', [['45'], ['67'], ['38'], ['29'], ['10']], [0.7, 0.55, 0.4, 0.2, 0.1, 0], (p) => [review(p, 'numbers-review')]);
  add('symbols', '', [], [0.5, 0.35, 0.2, 0], () => [
    { keys: ['Shift'], pool: abc, kind: 'caps' },
    { keys: ["'", ',', '.', '/', '-'], pool: abc, kind: 'punct' },
    { keys: ['!', '?', ':', '"', '(', ')'], pool: abc, kind: 'symbols' },
    { keys: [], pool: [...abc, ...'0123456789'], kind: 'mixed' },
  ]);
  return out;
}

// [{ id, lessons }] — bo'limlar
export function levels() {
  return _groups || (_groups = build());
}

export const allLessons = () => levels().flatMap((l) => l.lessons);
export const lessonById = (id) => allLessons().find((l) => l.id === id) || null;

// Yangi tugmalar o'rgatiladigan darslarda avval "ko'r" ekrani chiqadi; takrorlashda yo'q
export const hasIntro = (lesson) => !['review', 'numbers-review', 'mixed'].includes(lesson.kind);

// Keyingi dars (bo'lim chegarasidan ham o'tadi)
export function nextLesson(id) {
  const all = allLessons();
  const i = all.findIndex((l) => l.id === id);
  return i >= 0 && i < all.length - 1 ? all[i + 1] : null;
}

// Aniqlik bo'yicha yulduzlar: 90% — o'tdi, 95% — 2 yulduz, 99% — 3 yulduz
export function starsFor(acc) {
  if (acc >= 99) return 3;
  if (acc >= 95) return 2;
  if (acc >= PASS_ACC) return 1;
  return 0;
}

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const between = (lo, hi, rng) => lo + Math.floor(rng() * (hi - lo + 1));
const fitsPool = (w, pool) => [...w].every((c) => pool.includes(c));

// Yangi tugmalardan kamida bittasi bor tasodifiy "so'z"
function pseudoWord(pool, keys, len, rng) {
  const fresh = keys.filter((k) => pool.includes(k));
  let w = '';
  for (let i = 0; i < len; i++) w += fresh.length && rng() < 0.5 ? pick(fresh, rng) : pick(pool, rng);
  if (fresh.length && !fresh.some((k) => w.includes(k))) {
    const at = Math.floor(rng() * len);
    w = w.slice(0, at) + pick(fresh, rng) + w.slice(at + 1);
  }
  return w;
}

// Mashq namunalari: takror (ffff), almashish (fjfjfj), bloklar (ffjj, fjjf) va aralash (qppqqpq)
const PLAN = ['run', 'run', 'alt', 'block', 'mix', 'word', 'alt', 'mix', 'block', 'word', 'run', 'mix'];
const PLAN_REVIEW = ['word', 'mix', 'word', 'alt', 'word', 'run', 'word', 'block']; // takrorlashda ko'proq haqiqiy so'z
const BLOCKS = ['aabb', 'abba', 'aab', 'abb', 'aaab', 'abbb', 'abab'];

function patternGroup(type, keys, rng, a = pick(keys, rng)) {
  const rest = keys.filter((k) => k !== a);
  const b = rest.length ? pick(rest, rng) : a;
  if (type === 'run') return a.repeat(between(3, 5, rng));
  if (type === 'alt') {
    let w = '';
    for (let i = 0, n = between(4, 6, rng); i < n; i++) w += i % 2 ? b : a;
    return w;
  }
  if (type === 'block') return [...pick(BLOCKS, rng)].map((c) => (c === 'a' ? a : b)).join('');
  let w = '';
  for (let i = 0, n = between(5, 7, rng); i < n; i++) w += pick(keys, rng);
  return w;
}

// Harf va son darslari: yangi tugmalardan namunalar, oralariga yangi tugmali so'zlar aralashadi
function patternWords(lesson, count, rng, realWords) {
  const { pool, kind } = lesson;
  const isReview = kind === 'review' || kind === 'numbers-review';
  const fresh = isReview ? [] : lesson.keys;
  const real = kind === 'letters' || kind === 'review'
    ? [...new Set(realWords.filter((w) => w.length >= 3 && w.length <= 6 && fitsPool(w, pool) && (isReview || fresh.some((k) => w.includes(k)))))] : [];
  const out = [];
  for (let g = 0; out.length < count && g < count * 40; g++) {
    // takrorlashda har gal 2-3 ta tasodifiy tugma tanlanadi, aks holda shu darsning yangi tugmalari
    const keys = isReview ? [...pool].sort(() => rng() - 0.5).slice(0, between(2, 3, rng)) : fresh;
    const plan = isReview ? PLAN_REVIEW : PLAN;
    const type = plan[out.length % plan.length];
    let w;
    if (type !== 'word') w = patternGroup(type, keys, rng);
    else if (real.length && rng() < 0.5) w = pick(real, rng);
    else w = pseudoWord(pool, fresh, between(3, 5, rng), rng);
    if (w && w !== out[out.length - 1]) out.push(w);
  }
  return out;
}
// belgi bilan o'ralgan so'z: !, ?, :, "...", (...)
const WRAP = {
  '!': (w) => `${w}!`, '?': (w) => `${w}?`, ':': (w) => `${w}:`, '"': (w) => `"${w}"`,
  '(': (w) => `(${w})`, ')': (w) => `(${w})`,
};

// Dars uchun mashq so'zlari. realWords — joriy matn tilidagi haqiqiy so'zlar (mos kelganlari aralashtiriladi).
export function drillWords(lesson, { count = 24, rng = Math.random, realWords = [] } = {}) {
  const { pool, keys, kind } = lesson;
  const out = [];
  const push = (w) => { if (w && w !== out[out.length - 1]) out.push(w); };
  const guardMax = count * 40;

  if (kind === 'numbers' || kind === 'numbers-review' || kind === 'letters' || kind === 'review') return patternWords(lesson, count, rng, realWords);

  if (kind === 'mixed') {
    const digits = pool.filter((c) => /\d/.test(c));
    const abc = pool.filter(isLetter);
    const real = realWords.filter((w) => w.length >= 3 && w.length <= 7 && fitsPool(w, abc));
    for (let g = 0; out.length < count && g < guardMax; g++) {
      const w = real.length && rng() < 0.6 ? pick(real, rng) : pseudoWord(abc, [], between(3, 5, rng), rng);
      const r = rng();
      if (r < 0.3) push(w[0].toUpperCase() + w.slice(1));
      else if (r < 0.55) push(pseudoWord(digits, [], between(2, 4, rng), rng));
      else if (r < 0.7) push(w + pick(digits, rng));
      else if (r < 0.85) push(w + pick([',', '.', '!', '?'], rng));
      else push(w);
    }
    return out;
  }

  // haqiqiy so'zlar: faqat shu darsda ruxsat etilgan harflardan iborat bo'lganlari
  const fitting = [...new Set(realWords.filter((w) => w.length >= 3 && w.length <= 7 && fitsPool(w, pool)))];
  const useReal = fitting.length >= 6;
  const fresh = kind === 'letters' ? keys : [];
  const short = pool.length <= 4;

  for (let g = 0; out.length < count && g < guardMax; g++) {
    // har ikkinchi so'z haqiqiy (agar mos so'zlar yetarli bo'lsa)
    let w = useReal && out.length % 2 === 1
      ? pick(fitting, rng)
      : pseudoWord(pool, fresh, short ? between(2, 4, rng) : between(3, 5, rng), rng);
    if (kind === 'caps' && rng() < 0.75) {
      w = w[0].toUpperCase() + w.slice(1);
    } else if (kind === 'symbols') {
      w = WRAP[pick(keys, rng)](w);
    } else if (kind === 'punct') {
      const mark = pick(keys, rng);
      if (mark === "'") {
        const at = between(1, Math.max(1, w.length - 1), rng);
        w = `${w.slice(0, at)}'${w.slice(at)}`;
      } else {
        w += mark;
      }
    }
    push(w);
  }
  return out;
}

// ---------- Zaif harflar mashqi (yakka natija ekranidan) ----------
export const WEAK_MAX = 5; // bitta mashqda eng ko'pi shuncha tugma

// errList: [{ ch, count }] — xato qilingan belgilar. Katta va kichik harf bitta tugma; eng ko'p xato qilinganlari.
export function weakKeys(errList, max = WEAK_MAX) {
  const total = new Map();
  for (const { ch, count } of errList) {
    const k = ch.toLowerCase();
    if (k.trim()) total.set(k, (total.get(k) || 0) + count);
  }
  return [...total].sort((a, b) => b[1] - a[1]).slice(0, max).map(([k]) => k);
}

// Barmoqning asosiy qatordagi tugmasi: zaif tugmaga undan cho'zilib va qaytib mashq qilinadi (frfr, l.l.)
const ANCHOR = { 0: 'a', 1: 's', 2: 'd', 3: 'f', 6: 'j', 7: 'k', 8: 'l', 9: ';' };
const anchorFor = (key) => {
  const a = ANCHOR[fingerOf(key)];
  return a && a !== key ? a : null;
};

const WEAK_PLAN = ['run', 'word', 'alt', 'word', 'mix', 'word', 'block', 'word'];
const WEAK_GROUP = 6; // xodaga sig'adigan eng uzun guruh

// Zaif tugmali "so'z": mos haqiqiy so'z; bo'lmasa raqam guruhi, harf namunasi yoki tinish belgisi qo'shilgan qisqa so'z
function weakWord(key, realWords, rng) {
  const real = realWords.filter((w) => w.length >= 2 && w.length <= WEAK_GROUP && w.includes(key));
  if (real.length) return pick(real, rng);
  if (/\d/.test(key)) {
    const other = pick([...'0123456789'], rng);
    return `${key}${other}${key}${other}`;
  }
  if (/\p{L}/u.test(key)) {
    const pool = /\p{Script=Cyrillic}/u.test(key) ? [key, 'а', 'о'] : [key, anchorFor(key) || 'a', 'e'];
    return pseudoWord(pool, [key], between(3, 4, rng), rng);
  }
  const short = realWords.filter((w) => w.length >= 2 && w.length <= 4 && /^\p{L}+$/u.test(w));
  const base = short.length ? pick(short, rng) : 'as';
  if (WRAP[key]) return WRAP[key](base);
  if (key === "'" || key === '-') return `${base[0]}${key}${base.slice(1)}`;
  return `${base}${key}`;
}

// Natijadagi zaif tugmalardan mashq: namunalar va shu tugmali so'zlar navbatlashadi; har bir tugma albatta uchraydi.
export function weakSequence(keys, { chars = 64, rng = Math.random, realWords = [] } = {}) {
  const out = [];
  let len = 0;
  for (let i = 0; keys.length && i < 40; i++) {
    if (len >= chars && i >= keys.length * 2) break; // har bir tugma kamida bir marta namunada va bir marta so'zda
    const key = keys[Math.floor(i / 2) % keys.length];
    const type = WEAK_PLAN[i % WEAK_PLAN.length];
    let w;
    if (type === 'word') {
      w = weakWord(key, realWords, rng);
    } else {
      const partner = anchorFor(key) || keys.find((k) => k !== key) || key;
      w = patternGroup(type, [key, partner], rng, key).slice(0, 5);
      if (!w.includes(key)) w = key + w.slice(1);
    }
    if (w === out[out.length - 1]) continue;
    out.push(w);
    len += (len ? 1 : 0) + w.length;
  }
  return out.join(' ');
}

// Qurt xodalardan sakraydigan mashq: so'zlar probel bilan ulangan belgilar qatori (probel — bosh barmoq).
// chars — taxminiy uzunlik; boshida qisqaroq, o'rganilgan sari uzunroq bo'lishi uchun chaqiruvchi beradi.
export function drillSequence(lesson, { chars = 44, ...opts } = {}) {
  const words = drillWords(lesson, { count: 60, ...opts });
  const out = [];
  let len = 0;
  for (const w of words) {
    if (len && len + 1 + w.length > chars) break;
    out.push(w);
    len += (len ? 1 : 0) + w.length;
  }
  return out.join(' ');
}
