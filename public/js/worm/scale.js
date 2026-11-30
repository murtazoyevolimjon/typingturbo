// Trassa masshtabi: belgilar sonini trassadagi o'ringa (0..1) o'giradi.
export const TARGET_WPM = 40;   // hamma uchun bir xil maqsad chizig'i
export const TIME_SCALE = 2.5;  // trassa oxiri = maqsad tezligining 2.5 baravari (100 WPM)

// time rejimi: marra yo'q (vaqt tugashi marra). target — maqsad chizig'idagi belgilar soni.
export function timeTrack(seconds, targetWpm = TARGET_WPM) {
  const target = (targetWpm * 5 * seconds) / 60;
  return { target, max: target * TIME_SCALE };
}

// words/quote/custom: marra — matnning oxiri.
export function textLength(words) {
  return words.length ? words.reduce((n, w) => n + w.length, 0) + words.length - 1 : 0;
}

export function fracOf(chars, max) {
  return max > 0 ? Math.min(1, Math.max(0, chars / max)) : 0;
}

const COL_GAP = 24;       // ikki ustun orasi
const LABEL_ROOM = 22;    // pastdagi "40 wpm" yorlig'i uchun joy
const MIN_NORMAL_U = 0.6; // bundan maydaroq bo'lsa zich ko'rinishga o'tiladi

// Proyektorda n ta qurtning HAMMASI bitta ekranga sig'ishi uchun joylashuv.
// width, height — trassa uchun bo'sh joy (px); laneH, compactH — qator balandligi (u = 1 da).
// Qurt kam bo'lsa oddiy katta qatorlar; ko'p bo'lsa ism chapga o'tadi, 10 tadan oshsa ikki ustun.
export function planLanes(n, width, height, laneH, compactH) {
  const count = Math.max(1, n);
  const normal = Math.min(1.1, height / (count * laneH));
  if (normal >= MIN_NORMAL_U) return { compact: false, cols: 1, rows: count, u: normal, colW: width, gap: 0, gutter: 0 };
  const cols = count > 10 && width >= 760 ? 2 : 1;
  const rows = Math.ceil(count / cols);
  const lanePx = Math.min(80, (height - LABEL_ROOM) / rows);
  const u = Math.max(0.34, lanePx / compactH); // bundan maydasi o'qilmaydi: u holda sahifa aylantiriladi
  const colW = (width - COL_GAP * (cols - 1)) / cols;
  const gutter = Math.round(Math.min(150, Math.max(92, colW * 0.27)));
  return { compact: true, cols, rows, u, colW, gap: COL_GAP, gutter };
}
