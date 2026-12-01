// "Chiniqmoq": qaysi barmoq qaysi tugmani bosishini o'rganish.
// Uch qism: Xarita (bosib ko'rish), Darslar (barmoq-barmoq, qurt xodalardan sakraydi) va Sinov (barmoqni topish).
import { Drill } from '../engine/drill.js';
import { keyAction } from '../engine/keys.js';
import { fingerOf, fingerOfKey, groupByFinger, FINGER_KEYS } from '../engine/fingers.js';
import { levels, lessonById, nextLesson, hasIntro, drillSequence, weakSequence, PASS_ACC } from '../engine/lessons.js';
import { getTrain, saveLesson } from '../storage.js';
import { t } from '../i18n/index.js';
import { icon } from './icons.js';
import { esc } from './esc.js';
import { isModalOpen } from './modal.js';
import { keyboardHtml, KeyHints } from './keyboard.js';
import { LogScene } from './logscene.js';
import * as sound from './sound.js';

const TABS = ['map', 'lessons', 'quiz'];
const QUIZ_FINGERS = [0, 1, 2, 3, 6, 7, 8, 9];
const QUIZ_LEN = 12;
const REVEAL_MS = 1500;

const stars = (n) => `<span class="stars" aria-label="${n}/3">${'<i class="on">★</i>'.repeat(n)}${'<i>★</i>'.repeat(3 - n)}</span>`;
const capText = (c) => (c === ' ' ? '␣' : c.length > 1 || c.toUpperCase() === c.toLowerCase() ? c : c.toUpperCase());
const caps = (chars) => chars.map((c) => `<b class="kcap sm">${esc(capText(c))}</b>`).join('');
const fname = (f) => t(f === 4 || f === 5 ? 'finger.thumbs' : `finger.${f}`);

// ko'rsatma darajasi: full → dim → ghost → blind (klaviatura xiralashadi va yo'qoladi)
const modeFor = (assist) => (assist >= 0.6 ? 'full' : assist >= 0.3 ? 'dim' : assist > 0 ? 'ghost' : 'blind');

// HTML ichida ishlatiladi: zaif harflar foydalanuvchi matnidan kelishi mumkin, shuning uchun ekranlanadi
function lessonLabel(l) {
  if (l.kind === 'letters' || l.kind === 'numbers') return l.keys.join(' ').toUpperCase();
  if (l.kind === 'weak') return esc(l.keys.map(capText).join(' '));
  return t(`lesson.${l.kind}`);
}

const eyebrow = (l) => (l.kind === 'weak' ? t('weak.title') : `${t(`group.${l.level}.name`)} · ${t('train.lesson', { n: l.n })}`);
// zaif harflar mashqidan "ortga" — natijaga, darsdan — darslar ro'yxatiga
const backLink = (l) => `<button type="button" tabindex="-1" class="link" data-act="${l.kind === 'weak' ? 'weak-back' : 'home'}">${icon('back', 16)} ${t(l.kind === 'weak' ? 'weak.back' : 'train.back')}</button>`;
// hamma belgisi ekrandagi (lotin) klaviaturada bormi
const onKeyboard = (seq) => [...seq].every((c) => c === ' ' || fingerOf(c) !== null);
const hardKeys = (misses) => Object.entries(misses).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c]) => c);

export function initTrain({ root, getWords, getLook, onBack }) {
  let tab = 'lessons';
  let screen = 'home'; // home | intro | lesson | done | quizrun | quizdone
  let active = false;
  let lesson = null;
  let drill = null;
  let scene = null;
  let hints = null;
  let result = null;
  let wrapEl = null;
  let revealTimer = 0;
  let quiz = null;

  // dars, tanishtiruv va sinov paytida sahifa "diqqat rejimi"ga o'tadi: klaviatura bilan birga bitta ekranga sig'adi
  const focusMode = (kind) => {
    if (kind) document.body.dataset.focus = kind;
    else delete document.body.dataset.focus;
    window.scrollTo(0, 0);
  };

  const teardown = () => {
    focusMode('');
    scene?.destroy();
    scene = null;
    drill = null;
    hints = null;
    clearTimeout(revealTimer);
  };

  // ---------- bosh ekran: uchta qism ----------
  function home() {
    teardown();
    lesson = null;
    screen = 'home';
    const tabs = `<div class="seg train-tabs" role="tablist" aria-label="${t('train.tabs.aria')}">${TABS.map((id) =>
      `<button type="button" tabindex="-1" role="tab" aria-selected="${id === tab}" data-tab="${id}" class="${id === tab ? 'on' : ''}">${t(`train.tab.${id}`)}</button>`).join('')}</div>`;
    root.innerHTML = `${tabs}<div class="train-body" id="tr-body"></div>`;
    if (tab === 'map') renderMap();
    else if (tab === 'quiz') renderQuizHome();
    else renderLessons();
  }

  // ---------- Xarita ----------
  function renderMap() {
    const body = root.querySelector('#tr-body');
    const legend = [0, 1, 2, 3, 4, 6, 7, 8, 9].map((f) => `<button type="button" tabindex="-1" class="lg-f f${f}" data-f="${f}"><i></i>${fname(f)}</button>`).join('');
    body.innerHTML = `
      <div class="card train-intro">
        <div class="train-intro-text">
          <h2>${t('train.intro.title')}</h2>
          <p>${t('train.intro.text')}</p>
          <p class="muted small">${t('train.latin')}</p>
        </div>
        <div class="map-info" id="map-info" aria-live="polite">${t('map.text')}</div>
        <div class="kbwrap" id="map-kb">${keyboardHtml()}</div>
        <div class="finger-legend" aria-label="${t('train.legend')}">${legend}</div>
      </div>`;
    hints = new KeyHints(body.querySelector('#map-kb'));
  }

  function mapFinger(f, key) {
    if (f === null || f === undefined) return;
    hints.showFinger(f);
    hints.select(key || null);
    const list = FINGER_KEYS[f].filter((c) => c !== ' ');
    const keys = f === 4 || f === 5 ? `<b class="kcap wide">␣</b>` : caps(list);
    root.querySelector('#map-info').innerHTML = key
      ? `<span class="kcap">${esc(key.length === 1 ? key.toUpperCase() : key)}</span> <em>${fname(f)}</em> <span class="map-sep">·</span> ${keys}`
      : `<b>${fname(f)}</b> <span class="map-sep">·</span> ${keys}`;
  }

  // ---------- Darslar ro'yxati ----------
  function renderLessons() {
    const prog = getTrain();
    const all = levels().flatMap((g) => g.lessons);
    const next = all.find((l) => !prog[l.id]?.stars) || all[all.length - 1];
    const finished = all.every((l) => prog[l.id]?.stars);
    const cards = levels().map((g, gi) => {
      const done = g.lessons.filter((l) => prog[l.id]?.stars).length;
      const btns = g.lessons.map((l) => {
        const s = prog[l.id]?.stars || 0;
        return `<button type="button" tabindex="-1" class="lesson${s ? ' done' : ''}${l.id === next.id ? ' next' : ''}" data-lesson="${l.id}">
          <span class="ls-n">${l.n}</span><b>${lessonLabel(l)}</b>${stars(s)}</button>`;
      }).join('');
      return `<section class="tlevel">
        <header>
          <span class="tlevel-n">${gi + 1}</span>
          <div class="tlevel-text"><h3>${t(`group.${g.id}.name`)}</h3><p class="muted small">${t(`group.${g.id}.desc`)}</p></div>
          <span class="pill">${t('train.progress', { done, total: g.lessons.length })}</span>
        </header>
        <div class="lessons">${btns}</div>
      </section>`;
    }).join('');
    root.querySelector('#tr-body').innerHTML = `
      <div class="train-cta">
        <p class="muted">${t('train.lessons.text')}</p>
        <button type="button" tabindex="-1" class="btn primary big" data-lesson="${next.id}">${icon('play', 18)} ${t(finished ? 'train.again.all' : 'train.cta', { n: next.n })}</button>
      </div>
      <div class="levels">${cards}</div>`;
  }

  // ---------- Dars: yangi barmoqlarni ko'rsatish ----------
  async function startLesson(id, { again = false, skipIntro = false } = {}) {
    const l = lessonById(id);
    if (!l) return;
    lesson = l;
    if (!again || !l.seq) {
      const real = (await getWords()).filter((w) => [...w].every((c) => fingerOf(c) !== null));
      const chars = l.assist >= 0.6 ? 36 : l.assist >= 0.3 ? 44 : 52; // o'rganilgan sari uzunroq
      lesson.seq = drillSequence(l, { chars, realWords: real });
    }
    if (!active) return;
    if (hasIntro(l) && !skipIntro) renderIntro();
    else renderLesson();
  }

  function renderIntro() {
    teardown();
    focusMode('intro');
    screen = 'intro';
    const l = lesson;
    let rows;
    let note = '';
    if (l.kind === 'caps') {
      rows = `<div class="intro-row f0"><i class="dot"></i><b>${fname(0)}</b><span>${caps(['Shift'])}</span></div>
              <div class="intro-row f9"><i class="dot"></i><b>${fname(9)}</b><span>${caps(['Shift'])}</span></div>`;
      note = t('lesson.intro.caps');
    } else {
      rows = groupByFinger(l.keys).map(({ finger, keys }) => `<div class="intro-row f${finger}"><i class="dot"></i><b>${fname(finger)}</b><span>${caps(keys)}</span></div>`).join('');
      if (l.keys.some((k) => /[A-Z!?:"()]/.test(k))) note = t('lesson.intro.shift');
    }
    root.innerHTML = `
      <div class="lesson-top">
        ${backLink(l)}
        <div class="lesson-title">
          <span class="eyebrow">${eyebrow(l)}</span>
          <h2>${lessonLabel(l)}</h2>
        </div>
      </div>
      <div class="card train-intro">
        <h2>${t(l.kind === 'weak' ? 'weak.intro.title' : 'lesson.intro.title')}</h2>
        <div class="intro-rows">${rows}</div>
        ${note ? `<p class="muted small">${note}</p>` : ''}
        <div class="kbwrap" id="intro-kb">${keyboardHtml()}</div>
        <div class="done-actions"><button type="button" tabindex="-1" class="btn primary big" data-act="go">${icon('play', 18)} ${t('lesson.intro.go')} <kbd>Enter</kbd></button></div>
      </div>`;
    hints = new KeyHints(root.querySelector('#intro-kb'));
    hints.showMany(l.kind === 'caps' ? ['A', 'J'] : l.keys);
  }

  // ---------- Dars: xodalardan sakrash ----------
  function renderLesson() {
    teardown();
    focusMode('lesson');
    screen = 'lesson';
    const l = lesson;
    const mode = modeFor(l.assist);
    const keyboard = onKeyboard(l.seq); // ruscha kabi harflar uchun lotin klaviaturasi ko'rsatilmaydi
    root.innerHTML = `
      <div class="lesson-top">
        ${backLink(l)}
        <div class="lesson-title">
          <span class="eyebrow">${eyebrow(l)}</span>
          <h2>${lessonLabel(l)}</h2>
        </div>
        <div class="lesson-stats">
          <span class="chip"><span class="muted">${t('train.acc')}</span> <b id="tr-acc">100%</b></span>
          <span class="chip"><span class="muted">${t('train.left')}</span> <b id="tr-left"></b></span>
        </div>
      </div>
      <div class="lesson-wrap" data-assist="${mode}" id="tr-wrap">
        <div class="finger-hint" id="tr-hint" data-blind="${esc(t('train.blind'))}"></div>
        <div class="logscene" id="tr-scene"></div>
        ${keyboard ? `<div class="kbwrap" id="tr-kb">${keyboardHtml()}</div>` : ''}
      </div>
      <p class="hintbar"><span><kbd>Tab</kbd> ${t('hint.restart')}</span><span><kbd>Esc</kbd> ${t(l.kind === 'weak' ? 'weak.back' : 'train.hint.exit')}</span></p>`;
    wrapEl = root.querySelector('#tr-wrap');
    scene = new LogScene(root.querySelector('#tr-scene'));
    scene.load(l.seq, getLook());
    drill = new Drill(l.seq);
    hints = keyboard ? new KeyHints(root.querySelector('#tr-kb')) : null;
    refresh();
  }

  function hintText(tg, ch) {
    if (ch === undefined) return '';
    if (ch === ' ') return `<b class="kcap wide">␣</b> <em>${t('train.space')}</em>`;
    if (!tg) return `<b class="kcap">${esc(ch)}</b>`; // klaviaturada yo'q harf: faqat belgining o'zi
    const cap = `<b class="kcap">${esc(ch.length === 1 && ch.toLowerCase() !== ch.toUpperCase() ? ch : ch.toUpperCase())}</b>`;
    const finger = fname(tg.finger);
    if (tg.shift) {
      const sf = tg.finger <= 4 ? 9 : 0;
      return `<span class="kcap-shift"><b class="kcap">Shift</b> <em>${fname(sf)}</em></span> + ${cap} <em>${finger}</em>`;
    }
    return `${cap} <em>${finger}</em>`;
  }

  // Joriy belgiga qarab klaviatura, qo'llar va hisoblagichlar yangilanadi
  function refresh() {
    const ch = drill.done ? undefined : drill.target;
    const tg = ch === undefined || !hints ? null : hints.show(ch);
    root.querySelector('#tr-hint').innerHTML = hintText(tg, ch);
    root.querySelector('#tr-left').textContent = String(drill.seq.length - drill.i);
    root.querySelector('#tr-acc').textContent = `${Math.round(drill.accuracy())}%`;
  }

  // Yashirin rejimda xato bosilsa, to'g'ri tugma qisqa vaqt ko'rsatiladi
  function reveal() {
    if (!wrapEl || !['blind', 'ghost'].includes(wrapEl.dataset.assist)) return;
    wrapEl.classList.add('reveal');
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => wrapEl?.classList.remove('reveal'), REVEAL_MS);
  }

  function lessonKey(e) {
    const a = keyAction(e);
    if (!a || a.kind === 'back' || a.kind === 'word') return;
    e.preventDefault();
    const ch = a.kind === 'space' ? ' ' : a.ch;
    const r = drill.press(ch, performance.now());
    if (!r) return;
    hints?.press(ch, r.ok);
    sound.key(r.ok);
    if (r.ok) {
      scene.advance(drill.i);
      // shu orada dars qayta boshlangan bo'lsa (Tab), eski taymer yangi darsga natija yozmaydi
      const finished = drill;
      if (r.done) { setTimeout(() => { if (screen === 'lesson' && drill === finished) finish(); }, 420); return; }
    } else {
      scene.shake();
      reveal();
    }
    refresh();
  }

  // ---------- natija ----------
  function finish() {
    const acc = drill.accuracy();
    const wpm = drill.wpm(performance.now());
    if (lesson.kind === 'weak') { // shaxsiy mashq darslar ro'yxatiga yozilmaydi
      result = { acc, wpm, weak: true, misses: drill.misses };
      sound.done(acc >= 99);
      renderDone();
      return;
    }
    const pass = acc >= PASS_ACC;
    const saved = saveLesson(lesson.id, { acc, wpm });
    result = { acc, wpm, pass, saved, misses: drill.misses };
    sound.done(pass && saved.stars === 3);
    renderDone();
  }

  // ---------- zaif harflar mashqi ----------
  function startWeak(keys, words) {
    active = true;
    lesson = { id: 'weak', kind: 'weak', keys, assist: 1, words, seq: weakSequence(keys, { realWords: words }) };
    if (onKeyboard(lesson.seq)) renderIntro();
    else renderLesson();
  }

  function newWeak() {
    lesson.seq = weakSequence(lesson.keys, { realWords: lesson.words });
    renderLesson();
  }

  function renderWeakDone() {
    teardown();
    screen = 'done';
    const { acc, wpm, misses } = result;
    const hard = hardKeys(misses);
    root.innerHTML = `
      <div class="card train-done pass">
        <span class="eyebrow">${t('weak.title')} · ${lessonLabel(lesson)}</span>
        <h2>${t('weak.done')}</h2>
        <p class="muted">${t(hard.length ? 'weak.done.sub' : 'weak.done.clean')}</p>
        <div class="train-tiles two">
          <div class="tile"><span class="tile-label">${t('train.acc')}</span><b class="tile-val">${Math.round(acc)}%</b></div>
          <div class="tile"><span class="tile-label">${t('train.speed')}</span><b class="tile-val">${Math.round(wpm)}<small> wpm</small></b></div>
        </div>
        ${hard.length ? `<p class="muted small">${t('train.hard')} ${caps(hard)}</p>` : ''}
        <div class="done-actions">
          <button type="button" tabindex="-1" class="btn" data-act="weak-back">${icon('back', 16)} ${t('weak.back')}</button>
          <button type="button" tabindex="-1" class="btn" data-act="weak-again">${icon('refresh', 16)} ${t('train.again')} <kbd>Tab</kbd></button>
          <button type="button" tabindex="-1" class="btn primary" data-act="weak-new">${t('weak.new')} <kbd>Enter</kbd></button>
        </div>
      </div>`;
  }

  // dars (yoki zaif harflar mashqi) o'sha matn bilan qaytadan
  const restart = () => (lesson.kind === 'weak' ? renderLesson() : startLesson(lesson.id, { again: true, skipIntro: true }));

  function renderDone() {
    if (result.weak) { renderWeakDone(); return; }
    teardown();
    const { acc, wpm, pass, saved, misses } = result;
    screen = 'done';
    const nxt = pass ? nextLesson(lesson.id) : null;
    const hard = hardKeys(misses);
    root.innerHTML = `
      <div class="card train-done${pass ? ' pass' : ''}">
        <span class="eyebrow">${t(`group.${lesson.level}.name`)} · ${t('train.lesson', { n: lesson.n })} · ${lessonLabel(lesson)}</span>
        ${stars(saved.stars)}
        <h2>${t(pass ? 'train.done.pass' : 'train.done.fail')}</h2>
        <p class="muted">${pass ? t('train.done.pass.sub') : t('train.done.fail.sub', { min: PASS_ACC })}</p>
        <div class="train-tiles">
          <div class="tile"><span class="tile-label">${t('train.acc')}</span><b class="tile-val">${Math.round(acc)}%</b></div>
          <div class="tile"><span class="tile-label">${t('train.speed')}</span><b class="tile-val">${Math.round(wpm)}<small> wpm</small></b></div>
          <div class="tile"><span class="tile-label">${t('train.best')}</span><b class="tile-val">${Math.round(saved.best.acc)}%</b></div>
        </div>
        ${hard.length ? `<p class="muted small">${t('train.hard')} ${caps(hard)}</p>` : ''}
        <div class="done-actions">
          <button type="button" tabindex="-1" class="btn" data-act="home">${icon('back', 16)} ${t('train.back')}</button>
          <button type="button" tabindex="-1" class="btn${nxt ? '' : ' primary'}" data-lesson="${lesson.id}" data-again="1">${icon('refresh', 16)} ${t('train.again')} <kbd>Tab</kbd></button>
          ${nxt ? `<button type="button" tabindex="-1" class="btn primary" data-lesson="${nxt.id}">${t('train.next')} <kbd>Enter</kbd></button>` : ''}
        </div>
      </div>`;
  }

  // ---------- Sinov: barmoqni topish ----------
  function renderQuizHome() {
    const best = getTrain().quiz;
    root.querySelector('#tr-body').innerHTML = `
      <div class="card train-intro">
        <h2>${t('quiz.title')}</h2>
        <p>${t('quiz.text', { n: QUIZ_LEN })}</p>
        ${best ? `<p class="muted">${t('quiz.best', { n: Math.round(best.acc) })} ${stars(best.stars)}</p>` : ''}
        <div class="done-actions"><button type="button" tabindex="-1" class="btn primary big" data-act="quiz-go">${icon('play', 18)} ${t('quiz.start')} <kbd>Enter</kbd></button></div>
      </div>`;
  }

  function startQuiz() {
    teardown();
    const order = [];
    while (order.length < QUIZ_LEN) {
      const f = QUIZ_FINGERS[Math.floor(Math.random() * QUIZ_FINGERS.length)];
      if (f !== order[order.length - 1]) order.push(f);
    }
    quiz = { order, i: 0, ok: 0, wrong: 0, missed: {}, lock: false };
    renderQuizQ();
  }

  function renderQuizQ() {
    focusMode('quiz');
    screen = 'quizrun';
    const f = quiz.order[quiz.i];
    root.innerHTML = `
      <div class="lesson-top">
        <button type="button" tabindex="-1" class="link" data-act="home">${icon('back', 16)} ${t('train.back')}</button>
        <div class="lesson-title"><span class="eyebrow">${t('quiz.title')}</span><h2>${t('quiz.q', { n: quiz.i + 1, total: QUIZ_LEN })}</h2></div>
        <div class="lesson-stats"><span class="chip"><span class="muted">${t('train.acc')}</span> <b>${quiz.i ? Math.round((quiz.ok / (quiz.ok + quiz.wrong)) * 100) : 100}%</b></span></div>
      </div>
      <div class="card quiz-card">
        <p class="quiz-ask">${t('quiz.ask')}</p>
        <div class="quiz-finger f${f}"><i class="dot"></i><b>${fname(f)}</b></div>
        <div class="kbwrap" id="quiz-kb">${keyboardHtml()}</div>
      </div>`;
    hints = new KeyHints(root.querySelector('#quiz-kb'));
    hints.showFinger(f, false);
    quiz.lock = false;
  }

  function quizKey(e) {
    const a = keyAction(e);
    if (!a || quiz.lock) return;
    e.preventDefault();
    const ch = a.kind === 'space' ? ' ' : a.kind === 'char' ? a.ch : null;
    if (ch === null) return;
    const want = quiz.order[quiz.i];
    const got = fingerOf(ch);
    const ok = got === want || (want === 4 && got === 5);
    hints.press(ch, ok);
    sound.key(ok);
    quiz.lock = true;
    if (ok) quiz.ok++;
    else {
      quiz.wrong++;
      quiz.missed[want] = (quiz.missed[want] || 0) + 1;
      hints.showFinger(want, true); // to'g'ri tugmalar ko'rsatiladi
    }
    const asked = quiz;
    setTimeout(() => {
      if (screen !== 'quizrun' || quiz !== asked) return;
      quiz.i++;
      if (quiz.i >= QUIZ_LEN) finishQuiz();
      else renderQuizQ();
    }, ok ? 260 : 1300);
  }

  function finishQuiz() {
    const acc = Math.round((quiz.ok / QUIZ_LEN) * 1000) / 10;
    const saved = saveLesson('quiz', { acc, wpm: 0 });
    sound.done(saved.stars === 3);
    focusMode('');
    screen = 'quizdone';
    const missed = Object.keys(quiz.missed).map(Number).sort((a, b) => quiz.missed[b] - quiz.missed[a]);
    root.innerHTML = `
      <div class="card train-done${acc >= PASS_ACC ? ' pass' : ''}">
        <span class="eyebrow">${t('quiz.title')}</span>
        ${stars(saved.stars)}
        <h2>${t('quiz.done', { ok: quiz.ok, total: QUIZ_LEN })}</h2>
        ${missed.length ? `<p class="muted">${t('quiz.missed')}</p><div class="finger-legend center">${missed.map((f) => `<span class="lg-f f${f}"><i></i>${fname(f)}</span>`).join('')}</div>` : `<p class="muted">${t('quiz.perfect')}</p>`}
        <div class="done-actions">
          <button type="button" tabindex="-1" class="btn" data-act="home">${icon('back', 16)} ${t('train.back')}</button>
          <button type="button" tabindex="-1" class="btn primary" data-act="quiz-go">${icon('refresh', 16)} ${t('train.again')} <kbd>Enter</kbd></button>
        </div>
      </div>`;
  }

  // ---------- hodisalar ----------
  root.addEventListener('click', (e) => {
    const f = e.target.closest('[data-f]');
    const key = e.target.closest('.key[data-k]');
    if (screen === 'home' && tab === 'map' && (f || key)) {
      if (key) mapFinger(fingerOfKey(key.dataset.k), key.dataset.k);
      else mapFinger(Number(f.dataset.f));
      return;
    }
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; home(); }
    else if (b.dataset.act === 'home') home();
    else if (b.dataset.act === 'go') renderLesson();
    else if (b.dataset.act === 'quiz-go') startQuiz();
    else if (b.dataset.act === 'weak-back') onBack();
    else if (b.dataset.act === 'weak-again') renderLesson();
    else if (b.dataset.act === 'weak-new') newWeak();
    else if (b.dataset.lesson) startLesson(b.dataset.lesson, { again: !!b.dataset.again, skipIntro: !!b.dataset.again });
  });

  function onKey(e) {
    if (!active || isModalOpen()) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'Escape') {
      if (screen !== 'home') { e.preventDefault(); if (lesson?.kind === 'weak') onBack(); else home(); }
      return;
    }
    switch (screen) {
      case 'intro': if (e.key === 'Enter') { e.preventDefault(); renderLesson(); } break;
      case 'lesson':
        if (e.key === 'Tab') { e.preventDefault(); if (!e.repeat) restart(); } else if (e.key !== 'Enter') lessonKey(e);
        break;
      case 'done':
        if (e.key === 'Enter') {
          e.preventDefault();
          if (result?.weak) newWeak();
          else { const n = result?.pass && nextLesson(lesson.id); startLesson(n ? n.id : lesson.id); }
        } else if (e.key === 'Tab') { e.preventDefault(); restart(); }
        break;
      case 'quizrun': quizKey(e); break;
      case 'quizdone': if (e.key === 'Enter') { e.preventDefault(); startQuiz(); } break;
      default: if (tab === 'quiz' && e.key === 'Enter') { e.preventDefault(); startQuiz(); }
    }
  }
  document.addEventListener('keydown', onKey);

  return {
    open() { active = true; tab = tab || 'lessons'; home(); },
    startWeak,
    close() { active = false; teardown(); lesson = null; root.innerHTML = ''; },
    isOpen: () => active,
    // til almashganda xavfsiz ekranlar qayta chiziladi; dars va sinov ketayotgan bo'lsa tegilmaydi
    relang() {
      if (!active) return;
      if (screen === 'home') home();
      else if (screen === 'done') renderDone();
      else if (screen === 'intro') renderIntro();
    },
    relayout() {},
  };
}
