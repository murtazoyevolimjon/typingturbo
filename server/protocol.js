// Xabarlarni tekshirish va tozalash: mijozdan kelgan hech narsaga ishonilmaydi.
import { RULES } from './winner.js';
import { isSkin, isLook, DEFAULT_SKIN } from '../public/js/worm/skins.js';

export const MAX_PLAYERS = 30; // bitta xonada (sinf 15-25 kishi bo'ladi)
export const MIN_TIME = 5;
export const MAX_TIME = 600;
export const MAX_NAME = 16;

export const DEFAULT_SETTINGS = {
  time: 30,
  lang: 'uz',
  textType: 'words',   // words | quote
  punctuation: false,
  numbers: false,
  rule: 'wpm',         // chars | wpm | wpm_acc
  minAcc: 80,
};

export function parseMessage(raw) {
  try {
    const msg = JSON.parse(String(raw));
    return msg && typeof msg === 'object' && typeof msg.t === 'string' ? msg : null;
  } catch { return null; }
}

export function cleanName(s) {
  const name = String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  return name || null;
}

// Noma'lum qahramon id'si bo'lsa standartga qaytadi
// qahramon id yoki 'id:shapka' (shapka — hats.js dagi id yoki 'none')
export const cleanSkin = (s) => (isLook(s) ? s : DEFAULT_SKIN);

const int = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback;
};
const num = (v, lo, hi) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : 0;
};

export function cleanSettings(input, prev, languages) {
  const s = { ...prev };
  if (!input || typeof input !== 'object') return s;
  if ('time' in input) s.time = int(input.time, MIN_TIME, MAX_TIME, prev.time);
  if (input.lang && languages.includes(input.lang)) s.lang = input.lang;
  if (['words', 'quote'].includes(input.textType)) s.textType = input.textType;
  if ('punctuation' in input) s.punctuation = !!input.punctuation;
  if ('numbers' in input) s.numbers = !!input.numbers;
  if (RULES.includes(input.rule)) s.rule = input.rule;
  if ('minAcc' in input) s.minAcc = int(input.minAcc, 0, 100, prev.minAcc);
  return s;
}

// Poyga oxirida mijoz yuborgan natija.
export function cleanResult(r, snaps) {
  r = r && typeof r === 'object' ? r : {};
  return {
    wpm: num(r.wpm, 0, 1000),
    raw: num(r.raw, 0, 1000),
    acc: num(r.acc, 0, 100),
    correctChars: int(r.correctChars, 0, 100000, 0),
    correct: int(r.correct, 0, 100000, 0),
    incorrect: int(r.incorrect, 0, 100000, 0),
    extra: int(r.extra, 0, 100000, 0),
    missed: int(r.missed, 0, 100000, 0),
    keys: int(r.keys, 0, 100000, 0),
    wrongKeys: int(r.wrongKeys, 0, 100000, 0),
    snaps: Array.isArray(snaps) ? snaps.slice(0, MAX_TIME + 2).map((n) => int(n, 0, 100000, 0)) : [],
  };
}
