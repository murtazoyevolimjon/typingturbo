// localStorage: sozlamalar, rekordlar, tarix. Brauzer bloklagan bo'lsa ham o'yin ishlaydi.
import { isSkin } from './worm/skins.js';
import { isHat } from './worm/hats.js';
import { getLang } from './i18n/index.js';
import { starsFor } from './engine/lessons.js';

const P = 'tq.';

const DEFAULTS = {
  mode: 'time',
  time: 30,
  words: 25,
  quoteLen: 'all',
  punctuation: false,
  numbers: false,
  lang: 'uz',
  theme: 'yaproq',
  fontSize: 1,
  sound: false,
  customText: '',
  name: '',
  skin: '', // tanlangan qurt; bo'sh bo'lsa birinchi kirishda tanlash oynasi chiqadi
  hat: '', // shapka: '' — qahramonning asl shapkasi, 'none' — shapkasiz, yoki hats.js dagi id
};

function read(key, fallback) {
  try {
    const v = localStorage.getItem(P + key);
    return v ? JSON.parse(v) : fallback;
  } catch { return fallback; }
}

// Saqlangan ma'lumot buzilgan bo'lsa ham (null, son, satr) o'yin to'xtamasin
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
function readObject(key) {
  const v = read(key, {});
  return isObject(v) ? v : {};
}

function write(key, value) {
  try { localStorage.setItem(P + key, JSON.stringify(value)); } catch { /* ignore */ }
}

export function loadSettings() {
  // matn tili birinchi marta interfeys tiliga mos keladi (uz / en / ru)
  const s = { ...DEFAULTS, lang: getLang(), ...readObject('settings') };
  if (!['time', 'words', 'quote', 'custom'].includes(s.mode)) s.mode = DEFAULTS.mode;
  if (!(s.time >= 5 && s.time <= 600)) s.time = DEFAULTS.time;
  if (!(s.words >= 1 && s.words <= 1000)) s.words = DEFAULTS.words;
  if (!['all', 'short', 'medium', 'long'].includes(s.quoteLen)) s.quoteLen = 'all';
  if (!(s.fontSize >= 0 && s.fontSize <= 3)) s.fontSize = DEFAULTS.fontSize;
  if (typeof s.customText !== 'string') s.customText = '';
  if (s.mode === 'custom' && !s.customText.trim()) s.mode = DEFAULTS.mode;
  if (typeof s.name !== 'string') s.name = '';
  if (!isSkin(s.skin)) s.skin = '';
  if (s.hat !== 'none' && !isHat(s.hat)) s.hat = '';
  if (!['yaproq', 'tun', 'quyosh', 'okean'].includes(s.theme)) s.theme = DEFAULTS.theme; // eski mavzu nomlari
  return s;
}

export function saveSettings(s) { write('settings', s); }

// Rekord kaliti: har bir sozlama kombinatsiyasi uchun alohida.
export function recordKey(s) {
  if (s.mode === 'custom') return null;
  const flags = s.mode === 'time' || s.mode === 'words'
    ? `${s.punctuation ? 'p' : ''}${s.numbers ? 'n' : ''}`
    : '';
  const v = s.mode === 'time' ? s.time : s.mode === 'words' ? s.words : s.quoteLen;
  return `${s.mode}:${v}:${s.lang}:${flags}`;
}

export function getRecord(key) {
  return key ? readObject('records')[key] || null : null;
}

// "Chiniqmoq" darslari: { [darsId]: { stars, acc, wpm } } — eng yaxshi natija saqlanadi
export function getTrain() {
  return readObject('train');
}

export function saveLesson(id, { acc, wpm }) {
  const all = getTrain();
  const stars = starsFor(acc);
  const prev = all[id] || null;
  all[id] = { stars: Math.max(stars, prev?.stars || 0), acc: Math.max(acc, prev?.acc || 0), wpm: Math.max(wpm, prev?.wpm || 0) };
  write('train', all);
  return { stars, best: all[id], isBest: !prev || acc > prev.acc };
}

// Natijani tarixga yozadi; yangi rekord bo'lsa saqlaydi.
export function submitResult(key, res) {
  const entry = { date: Date.now(), key, wpm: res.wpm, acc: res.acc, raw: res.raw };
  const saved = read('history', []);
  const history = Array.isArray(saved) ? saved : [];
  history.push(entry);
  write('history', history.slice(-200));

  if (!key) return { isRecord: false, prev: null };
  const records = readObject('records');
  const prev = records[key] || null;
  const isRecord = res.wpm > 0 && (!prev || res.wpm > prev.wpm);
  if (isRecord) {
    records[key] = { wpm: res.wpm, acc: res.acc, raw: res.raw, date: entry.date };
    write('records', records);
  }
  return { isRecord, prev };
}
