// Xonadan chiqish nimaga olib keladi? null — hech kimga zarari yo'q, so'ramasdan chiqiladi. DOM'ga bog'liq emas.
// inRoom — xonadamiz; host — xona boshlig'imiz; hosting — xona shu sahifada ishlaydi (Vercel rejimi);
// others — xonadagi boshqa ulangan odamlar soni; racing — o'zimiz hali tugatmagan poygadamiz.
// Qaytadi: { key, n? } — oynadagi tushuntirish kaliti.
export function leaveRisk({ inRoom, host, hosting, others, racing }) {
  if (!inRoom) return null;
  if (host) {
    if (!others) return { key: 'leave.empty' };
    return hosting ? { key: 'leave.closes', n: others } : { key: 'leave.transfer' };
  }
  return racing ? { key: 'leave.race' } : null;
}
