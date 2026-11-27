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
