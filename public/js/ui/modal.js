import { t } from '../i18n/index.js';

// Umumiy modal: vaqt, so'z soni va o'z matnini kiritish uchun.
// parse(value) -> { ok, value?, text }  — "text" foydalanuvchiga tushuntirish sifatida ko'rsatiladi.
let open = false;
let closer = null; // ochiq oynani tashqaridan yopish (masalan, poyga boshlanganda)
export const isModalOpen = () => open;
// boshqa modal oynalar (profil, sozlamalar) ham o'yin tugmalarini to'xtatadi; onClose — "bekor qilib yopish"
export const setModalOpen = (v, onClose = null) => { open = v; closer = v ? onClose : null; };
export const closeModal = () => closer?.();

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
