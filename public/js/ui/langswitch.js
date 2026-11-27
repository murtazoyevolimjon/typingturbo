// UZ / EN / RU almashtirgich. Tanlov saqlanadi va butun sahifa tilini o'zgartiradi.
import { LANGS, getLang, setLang, t, onLangChange } from '../i18n/index.js';

export function mountLangSwitch(container) {
  const render = () => {
    container.innerHTML = `<div class="seg sm" role="group" aria-label="${t('lang.switch')}">${LANGS.map((l) =>
      `<button type="button" tabindex="-1" data-lang="${l.id}" title="${l.label}" class="${l.id === getLang() ? 'on' : ''}">${l.short}</button>`).join('')}</div>`;
  };
  container.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (b) setLang(b.dataset.lang);
  });
  onLangChange(render);
  render();
}
