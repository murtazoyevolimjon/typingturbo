import { drawChart, attachHover } from './chart.js';
import { esc } from './esc.js';
import { icon } from './icons.js';
import { t } from '../i18n/index.js';

let current = null;
window.addEventListener('resize', () => {
  if (current && current.canvas.isConnected && current.canvas.clientWidth) drawChart(current.canvas, current.series);
});

const headline = (res, level) => (res.acc < 80 ? t('rs.head.low') : t(`rs.head.${level.id}`));

const tile = (label, value, unit = '', bar = null) => `
  <div class="tile">
    <span class="tile-label">${label}</span>
    <b class="tile-val">${value}<small>${unit}</small></b>
    ${bar === null ? '' : `<div class="meter"><i style="width:${Math.max(0, Math.min(100, bar))}%"></i></div>`}
  </div>`;

// info: { res, level, label, record: { isRecord, prev } }
export function showResult(root, { res, level, label, record }, { onNext, onRepeat, onWeak, onCard }) {
  const c = res.counts;
  const wpm = t('unit.wpm');
  const extra = (res.errList.length && onWeak ? `<button type="button" data-r="weak" class="btn">${icon('target', 18)} ${t('weak.btn')}</button>` : '')
    + (res.wpm > 0 && onCard ? `<button type="button" data-r="card" class="btn">${icon('image', 18)} ${t('card.btn')}</button>` : '');
  const errs = res.errList.length
    ? res.errList.map((e) => `<span class="errchip"><b>${esc(e.ch)}</b><i>×${e.count}</i></span>`).join('')
    : `<span class="muted">${t('rs.errs.none')}</span>`;
  const recordHtml = record.isRecord
    ? `<div class="record new">${icon('trophy', 18)} ${t('rs.record.new')}${record.prev ? ` <span>${t('rs.record.prev', { n: Math.round(record.prev.wpm) })}</span>` : ''}</div>`
    : record.prev ? `<div class="record">${icon('trophy', 18)} ${t('rs.record.best', { n: Math.round(record.prev.wpm) })}</div>` : '';

  root.innerHTML = `
    <div class="rs">
      <section class="rs-hero card">
        <div class="ring big" style="--p:${Math.min(1, res.wpm / 100)}" title="${res.wpm} ${wpm}">
          <div><b>${Math.round(res.wpm)}</b><span>${wpm}</span></div>
        </div>
        <div class="rs-info">
          <span class="level ${level.id}">${icon('star', 16)} ${t(`level.${level.id}`)}</span>
          <h2>${headline(res, level)}</h2>
          <p class="muted">${esc(label)}</p>
          ${recordHtml}
        </div>
        <div class="rs-actions${extra ? ' grid' : ''}">
          <button type="button" data-r="next" class="btn primary">${icon('refresh', 18)} ${t('rs.next')} <kbd>Enter</kbd></button>
          <button type="button" data-r="repeat" class="btn">${t('rs.repeat')} <kbd>Tab</kbd></button>
          ${extra}
        </div>
      </section>

      <section class="rs-tiles">
        ${tile(t('rs.t.words'), res.words.correct, ` / ${res.words.typed}`)}
        ${tile(t('rs.t.acc'), Math.round(res.acc), '%', res.acc)}
        ${tile(t('rs.t.raw'), Math.round(res.raw), ` ${wpm}`)}
        ${tile(t('rs.t.cons'), Math.round(res.consistency), '%', res.consistency)}
        ${tile(t('rs.t.time'), Math.round(res.elapsed), ` ${t('unit.s')}`)}
        <div class="tile wide">
          <span class="tile-label">${t('rs.t.chars')}</span>
          <div class="cnt">
            <span class="ok"><b>${c.correct}</b> ${t('rs.c.ok')}</span>
            <span class="bad"><b>${c.incorrect}</b> ${t('rs.c.bad')}</span>
            <span><b>${c.extra}</b> ${t('rs.c.extra')}</span>
            <span><b>${c.missed}</b> ${t('rs.c.missed')}</span>
          </div>
        </div>
      </section>

      <section class="card pad">
        <div class="card-head">
          <h3>${t('rs.chart.title')}</h3>
          <div class="legend"><span><i class="lg wpm"></i>${wpm}</span><span><i class="lg raw"></i>raw</span><span><i class="lg err"></i>${t('rs.legend.err')}</span></div>
        </div>
        <div class="chart-wrap">
          <canvas id="chart"></canvas>
          <div class="chart-guide" hidden></div>
          <div class="chart-tip" hidden></div>
        </div>
        <p class="chart-hint muted small">${t('rs.chart.hint')}</p>
      </section>

      <section class="card pad">
        <h3>${t('rs.errs.title')}</h3>
        <div class="errs">${errs}</div>
      </section>
    </div>`;

  root.querySelector('[data-r=next]').addEventListener('click', onNext);
  root.querySelector('[data-r=repeat]').addEventListener('click', onRepeat);
  root.querySelector('[data-r=weak]')?.addEventListener('click', onWeak);
  root.querySelector('[data-r=card]')?.addEventListener('click', onCard);
  root.hidden = false;
  const canvas = root.querySelector('#chart');
  current = { canvas, series: res.series };
  drawChart(canvas, res.series);
  attachHover(canvas, res.series, root.querySelector('.chart-wrap'));
}

export function hideResult(root) {
  root.hidden = true;
  root.innerHTML = '';
  current = null;
}
