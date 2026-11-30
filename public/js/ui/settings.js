// Sozlamalar oynasi: matn tili, mavzu, matn o'lchami va tovush. Har bir o'zgarish darhol qo'llanadi,
// oyna istalgan bo'limdan (hatto xona kutish zalidan) chiqmasdan ochiladi.
import { icon } from './icons.js';
import { t } from '../i18n/index.js';
import { setModalOpen } from './modal.js';

export const THEMES = [
  { id: 'yaproq', bg: '#ecf1e2', accent: '#2e9e4f' },
  { id: 'tun', bg: '#0c1512', accent: '#6fe08a' },
  { id: 'quyosh', bg: '#fbf0d9', accent: '#e08600' },
  { id: 'okean', bg: '#0a1626', accent: '#3dc6ff' },
];

let current = null; // ochiq oynani til almashganda qayta chizish uchun

export const refreshSettings = () => current?.();

// getS() — joriy sozlamalar; on.change(patch, { restart }) — o'zgartirish
export function openSettings({ getS, languages, on }) {
  if (current) return;
  setModalOpen(true, () => close());
  const root = document.getElementById('modal-root');

  const seg = (act, items, isOn) => `<div class="seg sm">${items.map(([val, label, extra]) => `<button type="button" tabindex="-1" data-act="${act}" data-val="${val}" class="${isOn(val) ? 'on' : ''} ${extra || ''}">${label}</button>`).join('')}</div>`;

  function render() {
    const S = getS();
    const langs = seg('lang', languages.map((l) => [l.id, l.label.charAt(0).toUpperCase() + l.label.slice(1)]), (v) => S.lang === v);
    const swatches = THEMES.map((th) => {
      const name = t(`theme.${th.id}`);
      return `<button type="button" tabindex="-1" data-act="theme" data-val="${th.id}" title="${name}" aria-label="${name}" class="swatch${S.theme === th.id ? ' on' : ''}" style="--a:${th.accent};--b:${th.bg}"></button>`;
    }).join('');
    root.innerHTML = `
      <div class="overlay">
        <div class="modal settings" role="dialog" aria-modal="true" aria-label="${t('pref.title')}">
          <div class="settings-head">
            <span class="card-icon">${icon('sliders', 22)}</span>
            <div><h2>${t('pref.title')}</h2><p class="modal-hint">${t('settings.hint')}</p></div>
          </div>
          <div class="settings-list">
            <div class="srow"><div><b>${t('pref.textLang')}</b><small>${t('settings.textLang.hint')}</small></div>${langs}</div>
            <div class="srow"><div><b>${t('pref.theme')}</b><small>${t(`theme.${S.theme}`)}</small></div><div class="swatches">${swatches}</div></div>
            <div class="srow"><div><b>${t('pref.font')}</b><small>${t('settings.font.hint')}</small></div>
              <div class="seg sm"><button type="button" tabindex="-1" data-act="font-" class="fs-s">A−</button><button type="button" tabindex="-1" data-act="font+" class="fs-l">A+</button></div></div>
            <div class="srow"><div><b>${t('pref.sound')}</b><small>${t('settings.sound.hint')}</small></div>
              <button type="button" tabindex="-1" data-act="sound" class="switch${S.sound ? ' on' : ''}" role="switch" aria-checked="${S.sound}" aria-label="${t('pref.sound')}"><span class="knob"></span></button></div>
          </div>
          <div class="modal-actions"><button type="button" class="primary" data-act="close">${t('settings.close')}</button></div>
        </div>
      </div>`;
  }

  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    setModalOpen(false);
    current = null;
    root.onclick = null;
    root.innerHTML = '';
  };

  function onKey(e) {
    if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); close(); }
  }

  root.onclick = async (e) => {
    if (!current) return;
    if (e.target.classList?.contains('overlay')) { close(); return; }
    const b = e.target.closest('button');
    if (!b) return;
    const { act, val } = b.dataset;
    const S = getS();
    if (act === 'close') close();
    else if (act === 'lang') await on.change({ lang: val }, { restart: true });
    else if (act === 'theme') await on.change({ theme: val }, { restart: false });
    else if (act === 'font-') await on.change({ fontSize: Math.max(0, S.fontSize - 1) }, { restart: false });
    else if (act === 'font+') await on.change({ fontSize: Math.min(3, S.fontSize + 1) }, { restart: false });
    else if (act === 'sound') await on.change({ sound: !S.sound }, { restart: false });
    if (current && act !== 'close') render();
  };

  current = render;
  document.addEventListener('keydown', onKey, true);
  render();
}
