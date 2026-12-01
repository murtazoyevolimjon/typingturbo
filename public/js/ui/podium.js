// G'oliblar shohsupasi (musobaqa natijalari tepasida, proyektor uchun): 1-o'rin o'rtada va balandroq,
// 2-o'rin chapda, 3-o'rin o'ngda. Birinchi ko'rsatilganda 3 → 2 → 1 tartibida chiqadi, keyin toj va konfetti.
import { characterSvg } from '../worm/skins.js';
import { hatSvg } from '../worm/hats.js';
import { t } from '../i18n/index.js';
import { esc } from './esc.js';
import { icon } from './icons.js';
import { confetti } from './confetti.js';
import * as sound from './sound.js';

export const REVEAL_MS = 1900; // 1-o'rin chiqadigan payt (CSS dagi kechikishlar bilan mos)

// results — rank() natijasi: o'rin olganlar boshida, tartib bilan. Qaytadi: ekrandagi tartibda
// [{ r, seat }] (2-o'rindiq chapda, 1-o'rtada, 3-o'ngda); yetishmagan o'rindiqlar bo'lmaydi.
// Teng o'rinlarda (1, 1, 3) har kim o'z raqamini ko'rsatadi.
export function podiumSeats(results) {
  const [a, b, c] = results.filter((r) => r.rank);
  return [b && { r: b, seat: 2 }, a && { r: a, seat: 1 }, c && { r: c, seat: 3 }].filter(Boolean);
}

export function podiumHtml(results, { meId, animate = false } = {}) {
  const seats = podiumSeats(results);
  if (!seats.length) return '';
  const column = ({ r, seat }) => `
    <div class="pod seat${seat} rank${r.rank}${r.id === meId ? ' me' : ''}">
      <div class="pod-hero">
        ${r.rank === 1 ? `<span class="pod-crown">${hatSvg('crown', 72)}</span>` : ''}
        ${characterSvg(r.skin, 190)}
      </div>
      <b class="pod-name">${esc(r.name)}</b>
      <span class="pod-score">${Math.round(r.wpm)} ${t('unit.wpm')} · ${Math.round(r.acc)}%</span>
      <div class="pod-block"><span>${r.rank}</span></div>
    </div>`;
  return `
    <section class="podium card${animate ? ' play' : ''}">
      <h3>${icon('trophy', 20)} ${t('pod.title')}</h3>
      <div class="pod-row">${seats.map(column).join('')}</div>
    </section>`;
}

// 1-o'rin chiqqan paytda konfetti va (tovush yoqilgan bo'lsa) g'alaba ohangi. Qaytgan funksiya to'xtatadi.
export function celebrate() {
  let stopConfetti = null;
  const timer = setTimeout(() => { stopConfetti = confetti(); sound.done(true); }, REVEAL_MS);
  return () => { clearTimeout(timer); stopConfetti?.(); };
}
