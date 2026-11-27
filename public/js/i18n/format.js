// Til bo'yicha formatlash: davomiylik tavsifi va modal oynadagi tushuntirishlar.
import { t } from './index.js';
import { parseDuration, MIN_SEC } from '../engine/timeparse.js';

// 90 -> "1 daqiqa 30 soniya" / "1 minute 30 seconds" / "1 минута 30 секунд"
export function describeDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  const parts = [];
  if (m) parts.push(t('dur.min', { n: m }));
  if (s) parts.push(t('dur.sec', { n: s }));
  return parts.join(' ') || t('dur.sec', { n: 0 });
}

// Modal oyna uchun: { ok, value?, text }
export function durationFeedback(input) {
  const r = parseDuration(input);
  if (r.ok) return { ok: true, value: r.seconds, text: describeDuration(r.seconds) };
  const text = { empty: '', format: t('fb.format'), min: t('fb.min', { n: MIN_SEC }), max: t('fb.max') }[r.error];
  return { ok: false, text };
}

export function countFeedback(input, min = 1, max = 1000) {
  const s = String(input ?? '').trim();
  if (!s) return { ok: false, text: '' };
  if (!/^\d+$/.test(s)) return { ok: false, text: t('fb.digits') };
  const n = Number(s);
  if (n < min) return { ok: false, text: t('fb.cmin', { n: min }) };
  if (n > max) return { ok: false, text: t('fb.cmax', { n: max }) };
  return { ok: true, value: n, text: t('unit.nwords', { n }) };
}
