// Ko'p tillilik: o'zbek (uz), inglizcha (en), ruscha (ru). Kutubxonasiz, offlayn.
import uz from './uz.js';
import en from './en.js';
import ru from './ru.js';

const DICTS = { uz, en, ru };
export const LANGS = [
  { id: 'uz', short: 'UZ', label: "O'zbek" },
  { id: 'en', short: 'EN', label: 'English' },
  { id: 'ru', short: 'RU', label: 'Русский' },
];
export const isUiLang = (id) => id in DICTS;

const STORE = 'tq.lang';
let lang = 'uz';
const listeners = new Set();

export const getLang = () => lang;

// Brauzer tilidan boshlang'ich tilni aniqlaydi (saqlangan tanlov birinchi o'rinda)
export function detectLang(saved, navLang) {
  if (isUiLang(saved)) return saved;
  const code = String(navLang ?? (typeof navigator !== 'undefined' ? navigator.language : '') ?? '').slice(0, 2).toLowerCase();
  return isUiLang(code) ? code : 'uz';
}

function readSaved() {
  try { return localStorage.getItem(STORE); } catch { return null; }
}

// Sahifa yuklanganda bir marta chaqiriladi
export function initLang() {
  lang = detectLang(readSaved());
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  return lang;
}

export function setLang(id, { persist = true } = {}) {
  if (!isUiLang(id)) return;
  lang = id;
  if (typeof document !== 'undefined') document.documentElement.lang = id;
  if (persist) { try { localStorage.setItem(STORE, id); } catch { /* ignore */ } }
  for (const fn of listeners) fn(id);
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Kalit bo'yicha tarjima. Qiymat satr ({n} o'rinbosarlari bilan) yoki funksiya bo'lishi mumkin.
export function t(key, params = {}) {
  const v = DICTS[lang][key] ?? DICTS.uz[key];
  if (v === undefined) return key;
  if (typeof v === 'function') return v(params);
  return v.replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m));
}

// HTML'dagi data-i18n atributlari bo'yicha statik matnlarni almashtiradi
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
}

export const dictionaries = DICTS;
