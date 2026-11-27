// Mashq sozlamalari kartasi (rejim, uzunlik, qo'shimcha). Shaxsiy sozlamalar — ui/settings.js da.
import { icon } from './icons.js';
import { t } from '../i18n/index.js';
import { shortDuration } from '../engine/timeparse.js';

const EST_WPM = 40; // so'zlar rejimida taxminiy davomiylikni hisoblash uchun o'rtacha tezlik

const MODES = [['time', 'clock'], ['words', 'words'], ['quote', 'quote'], ['zen', 'zen'], ['custom', 'edit']];
const TIME_PRESETS = [15, 30, 60, 120];
const WORD_PRESETS = [10, 25, 50, 100];
const QUOTE_LENS = ['all', 'short', 'medium', 'long'];

const btn = (act, val, html, on = false, extra = '') =>
  `<button type="button" tabindex="-1" data-act="${act}"${val !== undefined ? ` data-val="${val}"` : ''} class="${on ? 'on' : ''} ${extra}">${html}</button>`;

const group = (label, inner, cls = '') => `<div class="sg ${cls}"><span class="sg-label">${label}</span>${inner}</div>`;

const toggle = (act, on, label, hint) =>
  `<button type="button" tabindex="-1" data-act="${act}" class="switch${on ? ' on' : ''}" role="switch" aria-checked="${on}">
     <span class="knob"></span><span class="sw-text">${label} <em>${hint}</em></span>
   </button>`;

export class Panels {
  // on: { change(patch, opts), mode(m), timeModal(), wordsModal(), textModal() }
  constructor({ bar, on }) {
    this.bar = bar;
    this.on = on;
    this.S = null;
    bar.addEventListener('click', (e) => this._barClick(e));
  }

  _barClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const { act, val } = b.dataset;
    const { S, on } = this;
    switch (act) {
      case 'punctuation':
      case 'numbers': on.change({ [act]: !S[act] }); break;
      case 'mode': on.mode(val); break;
      case 'time': on.change({ time: Number(val) }); break;
      case 'words': on.change({ words: Number(val) }); break;
      case 'quotelen': on.change({ quoteLen: val }); break;
      case 'time-custom': on.timeModal(); break;
      case 'words-custom': on.wordsModal(); break;
      case 'custom-text': on.textModal(); break;
    }
  }

  render(S) {
    this.S = S;
    const showFlags = S.mode === 'time' || S.mode === 'words';
    const other = t('len.other');

    const modes = `<div class="seg">${MODES.map(([id, ico]) => (id === 'zen'
      ? `<button type="button" tabindex="-1" disabled class="soon" title="${t('soon')}">${icon(ico, 16)}${t('mode.zen')}</button>`
      : btn('mode', id, `${icon(ico, 16)}${t(`mode.${id}`)}`, S.mode === id))).join('')}</div>`;

    let lenLabel = '';
    let len = '';
    if (S.mode === 'time') {
      lenLabel = t('len.time');
      const custom = !TIME_PRESETS.includes(S.time);
      // tugmalarda birlik ko'rinadi: 15s, 30s, 1m, 2m — raqam nimani anglatishi aniq
      len = `<div class="seg">${TIME_PRESETS.map((v) => btn('time', v, shortDuration(v), S.time === v)).join('')}${btn('time-custom', undefined, `${icon('sliders', 16)}${custom ? shortDuration(S.time) : other}`, custom)}</div>`;
    } else if (S.mode === 'words') {
      lenLabel = t('len.words');
      const custom = !WORD_PRESETS.includes(S.words);
      const est = shortDuration(Math.max(1, Math.round((S.words / EST_WPM) * 60)));
      len = `<div class="seg">${WORD_PRESETS.map((v) => btn('words', v, v, S.words === v)).join('')}${btn('words-custom', undefined, `${icon('sliders', 16)}${custom ? S.words : other}`, custom)}</div>
        <span class="sg-note">${t('len.est', { d: est, wpm: EST_WPM })}</span>`;
    } else if (S.mode === 'quote') {
      lenLabel = t('len.quote');
      len = `<div class="seg">${QUOTE_LENS.map((id) => btn('quotelen', id, t(`qlen.${id}`), S.quoteLen === id)).join('')}</div>`;
    } else if (S.mode === 'custom') {
      lenLabel = t('len.custom');
      len = `<div class="seg">${btn('custom-text', undefined, `${icon('edit', 16)}${t('len.edit')}`)}</div>`;
    }

    const extras = `<div class="switches">${toggle('punctuation', S.punctuation, t('sw.punct'), '@')}${toggle('numbers', S.numbers, t('sw.numbers'), '#')}</div>`;

    this.bar.innerHTML = group(t('grp.mode'), modes)
      + (len ? group(lenLabel, len) : '')
      + group(t('grp.extra'), extras, showFlags ? '' : 'ghost');
  }
}
