import { t } from '../i18n/index.js';

// Umumiy modal: vaqt, so'z soni va o'z matnini kiritish uchun.
// parse(value) -> { ok, value?, text }  — "text" foydalanuvchiga tushuntirish sifatida ko'rsatiladi.
let open = false;
let closer = null; // ochiq oynani tashqaridan yopish (masalan, poyga boshlanganda)
export const isModalOpen = () => open;
// boshqa modal oynalar (profil, sozlamalar) ham o'yin tugmalarini to'xtatadi; onClose — "bekor qilib yopish"
export const setModalOpen = (v, onClose = null) => { open = v; closer = v ? onClose : null; };
export const closeModal = () => closer?.();

// "Rostdan chiqasizmi?" oynasi: true faqat tasdiqlash tugmasi bosilsa. Fokus "qolish" tugmasida, Esc va fonni bosish ham
// "qolish": yozayotib tasodifan bosilgan probel yoki Enter hech narsani yopmaydi.
export function openConfirm({ title, text, yes, no }) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    const close = (value) => {
      document.removeEventListener('keydown', onKey, true);
      setModalOpen(false);
      root.innerHTML = '';
      resolve(value);
    };
    setModalOpen(true, () => close(false));
    root.innerHTML = `
      <div class="overlay">
        <div class="modal confirm" role="alertdialog" aria-modal="true" aria-labelledby="cf-title" aria-describedby="cf-text">
          <h2 id="cf-title"></h2>
          <p id="cf-text" class="modal-hint"></p>
          <div class="modal-actions">
            <button type="button" data-m="yes" class="danger"></button>
            <button type="button" data-m="no" class="primary"></button>
          </div>
        </div>
      </div>`;
    const overlay = root.firstElementChild;
    const yesBtn = overlay.querySelector('[data-m=yes]');
    const noBtn = overlay.querySelector('[data-m=no]');
    overlay.querySelector('h2').textContent = title;
    overlay.querySelector('.modal-hint').textContent = text;
    yesBtn.textContent = yes;
    noBtn.textContent = no;
    // hujjat darajasida (capture): fokus tugmadan ketsa ham ishlaydi va bosilgan tugmalar o'yinga o'tib ketmaydi
    function onKey(e) {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); close(false); }
      else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === noBtn ? yesBtn : noBtn).focus(); }
    }
    document.addEventListener('keydown', onKey, true);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(false); });
    yesBtn.addEventListener('click', () => close(true));
    noBtn.addEventListener('click', () => close(false));
    noBtn.focus();
  });
}

export function openModal({ title, hint = '', placeholder = '', initial = '', multiline = false, parse }) {
  return new Promise((resolve) => {
    setModalOpen(true, () => close(null));
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="overlay">
        <div class="modal" role="dialog" aria-modal="true">
          <h2></h2>
          <p class="modal-hint"></p>
          ${multiline ? '<textarea rows="7"></textarea>' : '<input type="text" autocomplete="off" spellcheck="false">'}
          <div class="modal-feedback"></div>
          <div class="modal-actions">
            <button type="button" data-m="cancel">${t('modal.cancel')}</button>
            <button type="button" data-m="ok" class="primary">${multiline ? t('modal.save') : t('modal.ok')}</button>
          </div>
        </div>
      </div>`;
    const overlay = root.firstElementChild;
    const field = overlay.querySelector('input, textarea');
    const feedback = overlay.querySelector('.modal-feedback');
    const okBtn = overlay.querySelector('[data-m=ok]');
    overlay.querySelector('h2').textContent = title;
    overlay.querySelector('.modal-hint').textContent = hint;
    field.placeholder = placeholder;
    field.value = initial;

    let current = { ok: false };
    const update = () => {
      current = parse(field.value);
      feedback.textContent = current.text || '';
      feedback.classList.toggle('bad', !current.ok && !!current.text);
      okBtn.disabled = !current.ok;
    };
    const close = (value) => {
      setModalOpen(false);
      root.innerHTML = '';
      resolve(value);
    };

    field.addEventListener('input', update);
    overlay.addEventListener('keydown', (e) => {
      e.stopPropagation(); // modal ochiq paytida Tab/Enter/Esc o'yinga ta'sir qilmasin
      if (e.key === 'Escape') { e.preventDefault(); close(null); }
      else if (e.key === 'Enter' && (!multiline || e.ctrlKey)) {
        e.preventDefault();
        if (current.ok) close(current.value);
      }
    });
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(null); });
    overlay.querySelector('[data-m=cancel]').addEventListener('click', () => close(null));
    okBtn.addEventListener('click', () => { if (current.ok) close(current.value); });

    update();
    field.focus();
    field.select?.();
  });
}
