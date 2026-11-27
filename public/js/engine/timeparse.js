// Vaqt kiritishni tahlil qilish: "90", "2m", "1m30s", "1:30".
// Foydalanuvchiga ko'rsatiladigan matnlar (tilga bog'liq) i18n/format.js da.
export const MIN_SEC = 5;
export const MAX_SEC = 600;

export function parseDuration(input) {
  const s = String(input ?? '').trim().toLowerCase().replace(/\s+/g, '');
  if (!s) return { ok: false, error: 'empty' };

  let sec;
  let m;
  if (/^\d+$/.test(s)) {
    sec = Number(s);
  } else if ((m = /^(?:(\d+)m(?:in)?)?(?:(\d+)s(?:ec)?)?$/.exec(s)) && (m[1] || m[2])) {
    sec = Number(m[1] || 0) * 60 + Number(m[2] || 0);
  } else if ((m = /^(\d+):([0-5]?\d)$/.exec(s))) {
    sec = Number(m[1]) * 60 + Number(m[2]);
  } else {
    return { ok: false, error: 'format' };
  }

  if (sec < MIN_SEC) return { ok: false, error: 'min' };
  if (sec > MAX_SEC) return { ok: false, error: 'max' };
  return { ok: true, seconds: sec };
}

// 90 -> "1m30s" (tugma va kiritish maydoni uchun)
export function shortDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return (m ? `${m}m` : '') + (s || !m ? `${s}s` : '');
}

// Taymer ko'rinishi: 45 -> "45", 90 -> "1:30"
export function formatClock(sec) {
  sec = Math.max(0, Math.ceil(sec));
  if (sec < 60) return String(sec);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
