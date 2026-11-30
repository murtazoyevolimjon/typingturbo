// Profil oynasi: ism va qurtni tanlash (birinchi kirishda avtomatik ochiladi).
import { SKINS, skinById, DEFAULT_SKIN, characterSvg } from '../worm/skins.js';
import { HAT_IDS, hatSvg } from '../worm/hats.js';
import { normalizeText } from '../engine/normalize.js';
import { t } from '../i18n/index.js';
import { setModalOpen } from './modal.js';
import { esc } from './esc.js';

// Natija: { name, skin, hat } yoki bekor qilinsa null. hat: '' — asl shapka, 'none' — shapkasiz
export function openProfile({ name = '', skin = DEFAULT_SKIN, hat = '', first = false, editName = true } = {}) {
  return new Promise((resolve) => {
    setModalOpen(true, () => close(null));
    const root = document.getElementById('modal-root');
    let chosen = skinById(skin).id;
    let chosenHat = hat;

    const title = t(first ? 'profile.title.first' : editName ? 'profile.title.edit' : 'profile.title.skin');
    const hint = t(first ? 'profile.hint.first' : 'profile.hint.edit');
    const chip = (id, inner, label) => `<button type="button" class="hat-chip${id === chosenHat ? ' on' : ''}" data-hat="${id}" role="radio" aria-checked="${id === chosenHat}" title="${esc(label)}">${inner}<small>${esc(label)}</small></button>`;
    const hatChips = chip('', '<span class="hat-ico">↺</span>', t('hat.auto')) + chip('none', '<span class="hat-ico">∅</span>', t('hat.none'))
      + HAT_IDS.map((id) => chip(id, hatSvg(id, 40), t(`hat.${id}`))).join('');
    const cards = SKINS.map((s) => `
      <button type="button" class="skin-card${s.id === chosen ? ' on' : ''}" data-skin="${s.id}" role="radio" aria-checked="${s.id === chosen}">
        <span class="skin-art">${characterSvg(s, 118, chosenHat)}</span>
        <b>${esc(t(`skin.${s.id}.name`))}</b><small>${esc(t(`skin.${s.id}.tag`))}</small>
      </button>`).join('');

    root.innerHTML = `
      <div class="overlay">
        <div class="modal profile" role="dialog" aria-modal="true" aria-label="${esc(title)}">
          <h2>${esc(title)}</h2>
          <p class="modal-hint">${esc(hint)}</p>
          ${editName ? `<label class="field"><span>${t('profile.name')}</span><input id="pf-name" maxlength="16" autocomplete="off" placeholder="${esc(t('you'))}" value="${esc(name)}"></label>` : ''}
          <div class="skin-grid" role="radiogroup" aria-label="${t('profile.aria')}">${cards}</div>
          <div class="field-label">${t('profile.hat')}</div>
          <div class="hat-row" role="radiogroup" aria-label="${t('profile.hat')}">${hatChips}</div>
          <div class="modal-actions">
            <button type="button" data-p="cancel">${t(first ? 'profile.later' : 'profile.cancel')}</button>
            <button type="button" class="primary" data-p="ok">${t('profile.done')}</button>
          </div>
        </div>
      </div>`;

    const overlay = root.firstElementChild;
    const input = overlay.querySelector('#pf-name');
    const cardEls = [...overlay.querySelectorAll('.skin-card')];
    const hatEls = [...overlay.querySelectorAll('.hat-chip')];

    const select = (id) => {
      chosen = id;
      for (const c of cardEls) {
        const on = c.dataset.skin === id;
        c.classList.toggle('on', on);
        c.setAttribute('aria-checked', String(on));
      }
    };
    const selectHat = (id) => {
      chosenHat = id;
      for (const h of hatEls) {
        const on = h.dataset.hat === id;
        h.classList.toggle('on', on);
        h.setAttribute('aria-checked', String(on));
      }
      for (const c of cardEls) c.querySelector('.skin-art').innerHTML = characterSvg(skinById(c.dataset.skin), 118, chosenHat);
    };
    const close = (value) => {
      document.removeEventListener('keydown', onKey, true);
      setModalOpen(false);
      root.innerHTML = '';
      resolve(value);
    };
    const confirm = () => close({ name: input ? normalizeText(input.value).slice(0, 16) : name, skin: chosen, hat: chosenHat });

    overlay.addEventListener('click', (e) => {
      const hatBtn = e.target.closest('.hat-chip');
      if (hatBtn) { selectHat(hatBtn.dataset.hat); return; }
      const card = e.target.closest('.skin-card');
      if (card) { select(card.dataset.skin); return; }
      const b = e.target.closest('[data-p]');
      if (b?.dataset.p === 'ok') confirm();
      else if (b?.dataset.p === 'cancel' || e.target === overlay) close(null);
    });
    // fokus tugmadan ketib qolsa ham klaviatura ishlashi uchun hujjat darajasida tinglanadi
    function onKey(e) {
      // boshqa tugmalar (ism yozish) to'xtatilmaydi; o'yin tugmalari esa modal ochiq paytida o'zi o'tkazib yuboriladi
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(null); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); confirm(); }
      else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target !== input) {
        e.preventDefault();
        e.stopPropagation();
        const i = cardEls.findIndex((c) => c.dataset.skin === chosen);
        const next = cardEls[(i + (e.key === 'ArrowRight' ? 1 : -1) + cardEls.length) % cardEls.length];
        select(next.dataset.skin);
        next.focus();
      }
    }
    document.addEventListener('keydown', onKey, true);

    (input || cardEls.find((c) => c.classList.contains('on'))).focus();
  });
}
