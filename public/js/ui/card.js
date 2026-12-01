// Natija rasmi (1080×1080): o'quvchi yuklab olib yoki nusxalab, Telegram'da ulashadi.
// Tashqi kutubxonasiz: canvas'ga chiziladi, qurt SVG'dan rasm qilib qo'yiladi.
import { characterSvg } from '../worm/skins.js';
import { t } from '../i18n/index.js';
import { CENTER_NAME, SITE_ADDRESS } from '../config.js';
import { setModalOpen } from './modal.js';
import { icon } from './icons.js';
import { esc } from './esc.js';

export const CARD_SIZE = 1080;
const FONT = '"Segoe UI Variable Display", "Segoe UI", "SF Pro Display", system-ui, -apple-system, Roboto, Arial, sans-serif';
const INK = '#15261b';
const MUTED = '#5d7064';
const SOFT = '#f1f5ea';
const ACCENT = '#2e9e4f';
const MEDALS = { 1: ['#f5b82e', '#4a3200'], 2: ['#c9d1d9', '#2c333a'], 3: ['#d99663', '#3d2208'] };

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('rasm yuklanmadi'));
  img.src = src;
});

const wormImage = (skin, width) => {
  const svg = characterSvg(skin, width).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
};

// Markazlangan matn: sig'maguncha shrift kichrayadi, shunda ham sig'masa "…" bilan qisqaradi
function write(g, text, x, y, { size, weight = 800, color = INK, max = 880, min = 22 } = {}) {
  let s = size;
  let out = String(text);
  const font = () => { g.font = `${weight} ${s}px ${FONT}`; };
  font();
  while (s > min && g.measureText(out).width > max) { s -= 2; font(); }
  while (out.length > 2 && g.measureText(out).width > max) out = `${out.slice(0, -2)}…`;
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(out, x, y);
}

function box(g, x, y, w, h, r, color) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = color;
  g.fill();
}

const today = (d = new Date()) => `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;

// d: { name, skin, wpm, kind, detail, stats: [[qiymat, izoh] x3], place?, total?, record? }
export async function drawCard(d) {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_SIZE;
  canvas.height = CARD_SIZE;
  const g = canvas.getContext('2d');
  const worm = await wormImage(d.skin, 600);

  // yashil fon va bezak doiralar
  const bg = g.createLinearGradient(0, 0, CARD_SIZE, CARD_SIZE);
  bg.addColorStop(0, '#37b25a');
  bg.addColorStop(1, '#1d6e37');
  g.fillStyle = bg;
  g.fillRect(0, 0, CARD_SIZE, CARD_SIZE);
  g.fillStyle = 'rgba(255, 255, 255, .09)';
  for (const [x, y, r] of [[40, 1050, 130], [215, 1095, 90], [1040, 20, 150], [880, -30, 80]]) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }

  // sarlavha: markaz nomi (bo'lsa) yoki Turbo Qurt
  write(g, CENTER_NAME || 'Turbo Qurt', 540, 66, { size: 58, color: '#fff', max: 960 });
  write(g, CENTER_NAME ? `Turbo Qurt · ${d.kind}` : d.kind, 540, 128, { size: 32, weight: 600, color: 'rgba(255, 255, 255, .88)', max: 960 });

  // oq karta
  g.save();
  g.shadowColor = 'rgba(0, 0, 0, .25)';
  g.shadowBlur = 40;
  g.shadowOffsetY = 14;
  box(g, 60, 172, 960, 800, 44, '#fff');
  g.restore();

  // yuqorida: o'rin yoki yangi rekord yorlig'i
  const badge = d.place ? t('card.place', { n: d.place, total: d.total }) : d.record ? t('rs.record.new') : '';
  if (badge) {
    const [fill, ink] = d.place ? MEDALS[d.place] || [SOFT, INK] : ['#ffe7d3', '#8a3d00'];
    g.font = `800 34px ${FONT}`;
    const bw = Math.min(860, g.measureText(badge).width + 70);
    box(g, 540 - bw / 2, 200, bw, 66, 33, fill);
    write(g, badge, 540, 234, { size: 34, color: ink, max: bw - 40 });
  }

  // qurt ism ustida; eng baland shapka bilan ham yuqoridagi yorliqqa tegmaydi
  const wormW = 278;
  const wormH = (worm.height / worm.width) * wormW;
  g.drawImage(worm, 540 - wormW / 2, 524 - wormH, wormW, wormH);

  write(g, d.name || t('card.player'), 540, 566, { size: 62 });
  write(g, d.detail, 540, 622, { size: 28, weight: 600, color: MUTED });
  write(g, Math.round(d.wpm), 540, 722, { size: 168, color: ACCENT });
  write(g, t('card.wpm'), 540, 815, { size: 30, weight: 700, color: MUTED });

  // uchta ko'rsatkich
  d.stats.slice(0, 3).forEach(([value, label], i) => {
    const x = 96 + i * 304;
    box(g, x, 850, 280, 96, 20, SOFT);
    write(g, value, x + 140, 884, { size: 40, max: 256 });
    write(g, label, x + 140, 922, { size: 22, weight: 600, color: MUTED, max: 256 });
  });

  write(g, `${t('card.cta')} ${SITE_ADDRESS}`, 540, 1012, { size: 34, weight: 700, color: '#fff', max: 980 });
  write(g, today(), 540, 1052, { size: 22, weight: 600, color: 'rgba(255, 255, 255, .75)' });
  return canvas;
}

export const cardBlob = (canvas) => new Promise((resolve, reject) => {
  canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png');
});

// Rasm oynasi: ko'rib chiqish, yuklab olish, nusxalash (Telegram'da Ctrl+V) va qurilma qo'llasa "Ulashish"
export async function openCard(data) {
  const root = document.getElementById('modal-root');
  let url = '';
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    setModalOpen(false);
    root.innerHTML = '';
    if (url) URL.revokeObjectURL(url);
  };
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  }
  setModalOpen(true, close);
  root.innerHTML = `
    <div class="overlay">
      <div class="modal share" role="dialog" aria-modal="true" aria-label="${esc(t('card.title'))}">
        <h2>${t('card.title')}</h2>
        <p class="modal-hint" aria-live="polite">${t('card.hint')}</p>
        <div class="share-preview"><span class="muted">…</span></div>
        <div class="modal-actions"><button type="button" data-c="close">${t('card.close')}</button></div>
      </div>
    </div>`;
  const overlay = root.firstElementChild;
  document.addEventListener('keydown', onKey, true);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  overlay.addEventListener('click', (e) => { if (e.target.closest('[data-c=close]')) close(); });

  const preview = overlay.querySelector('.share-preview');
  const hint = overlay.querySelector('.modal-hint');
  const actions = overlay.querySelector('.modal-actions');
  try {
    const blob = await cardBlob(await drawCard(data));
    if (closed) return;
    url = URL.createObjectURL(blob);
    const name = `turbo-qurt-${Math.round(data.wpm)}wpm.png`;
    const file = new File([blob], name, { type: 'image/png' });
    const canCopy = !!(navigator.clipboard?.write && window.ClipboardItem); // faqat https yoki localhost'da
    const canShare = !!navigator.canShare?.({ files: [file] });
    preview.innerHTML = `<img src="${url}" alt="${esc(`${data.name || t('card.player')}: ${Math.round(data.wpm)} ${t('unit.wpm')}`)}">`;
    actions.insertAdjacentHTML('beforeend', `
      ${canShare ? `<button type="button" data-c="share">${icon('share', 16)} ${t('card.share')}</button>` : ''}
      ${canCopy ? `<button type="button" data-c="copy">${icon('copy', 16)} ${t('card.copy')}</button>` : ''}
      <a class="primary" download="${name}" href="${url}">${icon('download', 16)} ${t('card.download')}</a>`);
    actions.querySelector('[data-c=share]')?.addEventListener('click', () => {
      navigator.share({ files: [file], text: `Turbo Qurt: ${Math.round(data.wpm)} wpm` }).catch(() => {});
    });
    actions.querySelector('[data-c=copy]')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        hint.textContent = t('card.copied');
      } catch { hint.textContent = t('card.copyfail'); }
    });
  } catch (err) {
    console.error('Natija rasmi tayyorlanmadi', err);
    if (!closed) preview.textContent = t('card.fail');
  }
}
