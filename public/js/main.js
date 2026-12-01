import { loadSettings, saveSettings, recordKey, submitResult, getRecord } from './storage.js';
import { Session } from './engine/typing.js';
import { summarize, levelFor } from './engine/stats.js';
import { createGenerator, pickQuote, wordsFromText } from './engine/textgen.js';
import { normalizeText } from './engine/normalize.js';
import { keyAction, applyAction } from './engine/keys.js';
import { shortDuration, formatClock } from './engine/timeparse.js';
import { t, initLang, applyI18n, onLangChange } from './i18n/index.js';
import { durationFeedback, countFeedback } from './i18n/format.js';
import { mountLangSwitch } from './ui/langswitch.js';
import { hydrateIcons, icon } from './ui/icons.js';
import { characterSvg, makeLook, DEFAULT_SKIN } from './worm/skins.js';
import { openProfile } from './ui/profile.js';
import { TextView } from './ui/text-view.js';
import { Panels } from './ui/panels.js';
import { openSettings, refreshSettings } from './ui/settings.js';
import { initTrain } from './ui/train.js';
import { openModal, isModalOpen } from './ui/modal.js';
import { showResult, hideResult } from './ui/result.js';
import { applyFontTo } from './ui/font.js';
import { initRooms } from './rooms/rooms.js';
import { openCard } from './ui/card.js';
import { weakKeys } from './engine/lessons.js';
import { Track } from './worm/track.js';
import { TARGET_WPM, timeTrack, textLength, fracOf } from './worm/scale.js';
import * as sound from './ui/sound.js';

const $ = (id) => document.getElementById(id);
initLang(); // interfeys tili: saqlangan tanlov yoki brauzer tili
const S = loadSettings();

const TIME_CHUNK = 100;   // time rejimida boshlang'ich so'zlar
const TIME_REFILL = 40;   // shuncha so'z qolganda yangilari qo'shiladi

let meta;
const data = {};          // data[lang] = { words, quotes }
let view, panels, track, me, session, gen, ticker, train, rooms;
let trackMax = 1;         // trassa oxiriga to'g'ri keladigan belgilar soni
let baseWords = [];
let quote = null;
let lastQuoteText = '';
let sampled = 0;
let state = 'loading';    // loading | idle | running | result

// ---------- ma'lumot ----------
async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

async function ensureLang(lang) {
  if (data[lang]) return data[lang];
  const info = meta.languages.find((l) => l.id === lang);
  const [w, q] = await Promise.all([getJSON(`data/${info.words}`), getJSON(`data/${info.quotes}`)]);
  data[lang] = {
    words: w.words.map(normalizeText).filter((x) => x && !x.includes(' ')),
    quotes: q.quotes.map((x) => ({ ...x, text: normalizeText(x.text) })),
  };
  return data[lang];
}

function notice(text) {
  const el = $('notice');
  el.textContent = text || '';
  el.hidden = !text;
}

// ---------- ko'rinish sozlamalari ----------
function applyTheme() { document.documentElement.dataset.theme = S.theme; }

function applyFont() { applyFontTo($('viewport'), S.fontSize); }

function relayout() {
  applyFont();
  if (session && state !== 'result') view.relayout(session.idx, session.typed[session.idx].length);
  track?.resize();
  train?.relayout();
}

const displayName = () => S.name || t('you');
const skinId = () => makeLook(S.skin || DEFAULT_SKIN, S.hat); // qahramon + shapka

// Yuqori o'ngdagi chip: tanlangan qurt va ism
function renderUser() {
  $('user-name').textContent = displayName();
  $('user-avatar').innerHTML = characterSvg(skinId(), 46);
}

// Rejim qiymati qisqa ko'rinishda: "30s", "25 ta so'z", "Qisqa"
function modeValue() {
  if (S.mode === 'time') return shortDuration(S.time);
  if (S.mode === 'words') return t('unit.nwords', { n: S.words });
  if (S.mode === 'quote') return t(`qlen.${S.quoteLen}`);
  return '';
}

// Arena tepasidagi qisqa yorliqlar va shaxsiy rekord
function renderMeta() {
  const lang = meta.languages.find((l) => l.id === S.lang)?.label || S.lang;
  const v = modeValue();
  const flags = (S.mode === 'time' || S.mode === 'words')
    ? `${S.punctuation ? `<span class="chip">@ ${t('meta.punct')}</span>` : ''}${S.numbers ? `<span class="chip">${t('meta.numbers')}</span>` : ''}` : '';
  $('arena-meta').innerHTML = `<span class="chip strong">${t(`mode.${S.mode}`)}${v ? ` · ${v}` : ''}</span><span class="chip">${lang}</span>${flags}`;
  renderPb();
}

function renderPb() {
  const rec = getRecord(recordKey(S));
  const pb = $('pb');
  pb.hidden = !rec;
  if (rec) pb.innerHTML = `${icon('trophy', 15)} ${t('pb', { n: Math.round(rec.wpm) })}`;
}

// Trassa: time rejimida marra yo'q (vaqt tugashi marra), maqsad chizig'i bor;
// qolgan rejimlarda marra — matnning oxiri.
function setupTrack() {
  if (S.mode === 'time') {
    const { target, max } = timeTrack(S.time);
    trackMax = max;
    track.configure({ target: target / max, label: `${TARGET_WPM} wpm` });
  } else {
    trackMax = Math.max(1, textLength(baseWords));
    track.configure({ flag: true });
  }
  track.reset();
}

// ---------- test hayoti ----------
function makeText() {
  const d = data[S.lang];
  quote = null;
  if (S.mode === 'quote') {
    quote = pickQuote(d.quotes, S.quoteLen, Math.random, lastQuoteText);
    lastQuoteText = quote.text;
    return wordsFromText(quote.text);
  }
  if (S.mode === 'custom') return wordsFromText(S.customText);
  gen = createGenerator(d.words, S);
  return gen(S.mode === 'time' ? TIME_CHUNK : S.words);
}

function startTest(newText = true) {
  stopTicker();
  document.body.classList.remove('typing');
  if (newText || !baseWords.length) baseWords = makeText();
  session = new Session(baseWords.slice(), { endOnLast: S.mode !== 'time' });
  sampled = 0;
  hideResult($('result'));
  $('test').hidden = false;
  setupTrack();
  view.setWords(baseWords);
  view.moveCaret(0, 0);
  view.setIdle(true);
  renderMeta();
  state = 'idle';
  shownWords = -1;
  updateWords();
  updateLive();
}

function stopTicker() {
  if (ticker) { clearInterval(ticker); ticker = null; }
}

// Yozish paytida to'g'ri yozilgan so'zlar soni
let shownWords = -1;
function updateWords() {
  const n = session.correctWords;
  if (n === shownWords) return;
  shownWords = n;
  $('live-words').innerHTML = t('live.words', { n });
  $('live-words').title = t('live.words.title', { n, total: session.wordCounts().typed });
}

// Aylana taymer: time rejimida qolgan vaqt, boshqalarda so'zlar progressi
function updateLive() {
  let text;
  let p;
  if (S.mode === 'time') {
    const left = state === 'running' ? Math.max(0, S.time - elapsed()) : S.time;
    text = formatClock(left);
    p = left / S.time;
  } else {
    text = `${session.idx}/${session.words.length}`;
    p = session.idx / session.words.length;
  }
  $('live').textContent = text;
  $('timer').style.setProperty('--p', p.toFixed(3));
}

const elapsed = () => (performance.now() - session.startedAt) / 1000;

function onTick() {
  const t = elapsed();
  session.sampleTo(Math.min(Math.floor(t), S.mode === 'time' ? S.time : Infinity));
  if (S.mode === 'time') {
    updateLive();
    if (t >= S.time) finish(S.time);
  }
}

function finish(seconds) {
  if (state !== 'running') return;
  stopTicker();
  session.finished = true;
  seconds = Math.max(seconds, 0.1);
  session.sampleTo(Math.floor(seconds));
  const res = summarize(session.exportData(seconds));
  const level = levelFor(res.wpm);
  const record = submitResult(recordKey(S), res);

  state = 'result';
  document.body.classList.remove('typing');
  $('test').hidden = true;
  renderPb();
  lastResult = { res, level, record, label: testLabel() };
  window.scrollTo(0, 0); // yozish paytida surilgan bo'lsa, natija boshidan ko'rinsin
  renderResultScreen();
  sound.done(record.isRecord);
}

// Natija ekrani til almashganda ham qayta chiziladi
let lastResult = null;
let practiceWeak = () => {}; // init() ichida: xato qilingan harflardan mashq
function renderResultScreen() {
  if (!lastResult) return;
  showResult($('result'), { ...lastResult, label: lastResult.labelOf?.() ?? testLabel() }, {
    onNext: () => startTest(true),
    onRepeat: () => startTest(false),
    onWeak: () => practiceWeak(),
    onCard: () => openCard(soloCard()),
  });
}

// Natija rasmi uchun ma'lumot
function soloCard() {
  const { res, level, record } = lastResult;
  return {
    name: S.name,
    skin: skinId(),
    wpm: res.wpm,
    kind: t('card.practice'),
    detail: testLabel(),
    stats: [[`${Math.round(res.acc)}%`, t('card.acc')], [res.words.correct, t('card.words')], [t(`level.${level.id}`), t('card.level')]],
    record: record.isRecord,
  };
}

function testLabel() {
  const lang = meta.languages.find((l) => l.id === S.lang)?.label || S.lang;
  const flags = (S.mode === 'time' || S.mode === 'words')
    ? `${S.punctuation ? ` · ${t('meta.punct')}` : ''}${S.numbers ? ` · ${t('meta.numbers')}` : ''}` : '';
  const v = modeValue();
  return `${t(`mode.${S.mode}`)}${v ? ` ${v}` : ''} · ${lang}${flags}`;
}

// ---------- klaviatura ----------
function afterInput(r) {
  if (!r) return;
  if (r.started) {
    state = 'running';
    document.body.classList.add('typing');
    view.setIdle(false);
    ticker = setInterval(onTick, 50);
    // past ekranda (kichik noutbuk) yoziladigan matn pastda qolib ketmasin
    $('viewport').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  for (const i of r.paint) view.paint(i, session.words[i], session.typed[i], i < session.idx);
  view.moveCaret(session.idx, session.typed[session.idx].length);
  session.minIdx = view.minIdx;

  // qurt: xatoda titraydi, turbo yonadi/o'chadi, masofa yangilanadi
  if (r.wrong) me.hit();
  if (r.turbo) { me.setTurbo(r.turbo === 'on'); if (r.turbo === 'on') sound.turbo(); }
  me.setFrac(fracOf(session.progressChars(), trackMax));

  if (S.mode === 'time' && session.words.length - session.idx < TIME_REFILL) {
    const more = gen(60);
    session.addWords(more);
    view.appendWords(more);
  }
  updateWords();
  if (S.mode !== 'time') updateLive();
  if (r.done) finish(elapsed());
}

function onKeyDown(e) {
  if (isModalOpen() || document.body.dataset.screen === 'room' || document.body.dataset.view === 'train') return;
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (state === 'loading') return;

  if (e.key === 'Tab') { e.preventDefault(); if (!e.repeat) startTest(false); return; }
  if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) startTest(true); return; }
  if (e.key === 'Escape') { if (state === 'running') { e.preventDefault(); startTest(false); } return; }
  if (state !== 'idle' && state !== 'running') return;

  const a = keyAction(e);
  if (!a) return;
  e.preventDefault();
  const r = applyAction(session, a, performance.now());
  if (r && (a.kind === 'space' || a.kind === 'char')) sound.key(r.ok);
  afterInput(r);
}

// ---------- sozlamalar va modallar ----------
async function change(patch, { restart = true } = {}) {
  Object.assign(S, patch);
  saveSettings(S);
  if ('theme' in patch) {
    applyTheme();
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize'))); // grafik yangi ranglar bilan qayta chiziladi
  }
  if ('fontSize' in patch) relayout();
  if ('sound' in patch) sound.setEnabled(S.sound);
  if ('name' in patch) me.setName(displayName());
  if ('skin' in patch || 'hat' in patch) me.setSkin(skinId());
  if ('name' in patch || 'skin' in patch || 'hat' in patch) renderUser();
  if (patch.lang) await ensureLang(S.lang);
  panels.render(S);
  if (restart) startTest(true);
  else if (state === 'result') relayout();
}

async function timeModal() {
  const v = await openModal({
    title: t('m.time.title'),
    hint: t('m.time.hint'),
    placeholder: '1m30s',
    initial: shortDuration(S.time),
    parse: durationFeedback,
  });
  if (v !== null) change({ mode: 'time', time: v });
}

async function wordsModal() {
  const v = await openModal({
    title: t('m.words.title'),
    hint: t('m.words.hint'),
    placeholder: '40',
    initial: String(S.words),
    parse: (s) => countFeedback(s, 1, 1000),
  });
  if (v !== null) change({ mode: 'words', words: v });
}

async function textModal() {
  const v = await openModal({
    title: t('m.text.title'),
    hint: t('m.text.hint'),
    placeholder: t('m.text.ph'),
    initial: S.customText,
    multiline: true,
    parse: (s) => {
      const n = wordsFromText(s).length;
      return n ? { ok: true, value: normalizeText(s), text: t('unit.nwords', { n }) } : { ok: false, text: '' };
    },
  });
  if (v !== null) change({ mode: 'custom', customText: v });
}

// Ism va qurtni tanlash. Birinchi kirishda avtomatik ochiladi; "Keyinroq" bosilsa standart qurt qoladi.
async function profileModal(first = false) {
  const r = await openProfile({ name: S.name, skin: S.skin || DEFAULT_SKIN, hat: S.hat, first });
  if (r) await change({ name: r.name, skin: r.skin, hat: r.hat }, { restart: false });
  else if (first) await change({ skin: S.skin || DEFAULT_SKIN }, { restart: false });
  rooms?.syncName(); // havola bilan birinchi marta kirgan o'quvchi ismini ikki marta yozmasin
}

function setMode(m) {
  if (m === 'custom' && !S.customText) textModal();
  else change({ mode: m });
}

// ---------- ishga tushirish ----------
async function init() {
  applyTheme();
  applyFont();
  hydrateIcons();
  applyI18n();
  sound.setEnabled(S.sound);
  view = new TextView({ viewport: $('viewport'), words: $('words'), caret: $('caret') });
  track = new Track($('track'), { u: window.innerWidth < 640 ? 1 : 1.2 });
  track.setLanes([{ id: 'me', name: displayName(), skin: skinId(), onNameClick: () => profileModal() }]);
  me = track.lane('me');

  try {
    meta = await getJSON('data/meta.json');
    if (!meta.languages.some((l) => l.id === S.lang)) S.lang = meta.languages[0].id;
    await ensureLang(S.lang);
  } catch {
    notice(t('notice.load'));
    return;
  }

  panels = new Panels({
    bar: $('bar'),
    on: { change, mode: setMode, timeModal, wordsModal, textModal },
  });
  // Chiniqmoq darslarida haqiqiy so'zlar: lotin klaviaturasida yoziladigan til (ruscha bo'lsa inglizcha)
  train = initTrain({
    root: $('train'),
    getLook: skinId, // qurt (va shapka) xodalar sahnasida ham ko'rinadi
    onBack: () => closeTrain(), // zaif harflar mashqidan natijaga qaytish
    getWords: async () => {
      const id = S.lang === 'ru' && meta.languages.some((l) => l.id === 'en') ? 'en' : S.lang;
      return (await ensureLang(id)).words;
    },
  });
  panels.render(S);
  renderUser();
  startTest(true);

  // chap paneldagi bo'limlar (practice | compete | train): sarlavha va faol bo'lim almashadi
  const NAV = { practice: 'nav-solo', compete: 'btn-multi', train: 'nav-train' };
  let current = 'practice';
  const section = (key) => {
    current = key;
    for (const [k, id] of Object.entries(NAV)) {
      if (k === key) $(id).setAttribute('aria-current', 'page');
      else $(id).removeAttribute('aria-current');
    }
    $('page-title').textContent = t(`page.${key}.title`);
    $('page-sub').textContent = t(`page.${key}.sub`);
    if (key === 'train') document.body.dataset.view = 'train';
    else delete document.body.dataset.view;
    $('train').hidden = key !== 'train';
  };
  section('practice');
  const closeTrain = () => {
    if (current !== 'train') return;
    train.close();
    section('practice');
    // mashq yashirin turganda o'lchamlarni hisoblab bo'lmaydi (til, shrift yoki oyna o'zgargan bo'lishi mumkin)
    relayout();
    if (state === 'result') window.dispatchEvent(new Event('resize')); // grafik qayta chiziladi
  };
  // Xonadan boshqa bo'limga o'tish: zarari bo'lsa avval "Rostdan chiqasizmi?" deb so'raladi
  const leaveRoom = async () => {
    if (!rooms.isActive()) return true;
    if (!(await rooms.confirmLeave())) return false;
    rooms.exit();
    return true;
  };
  const openTrain = async () => {
    if (current === 'train' || !(await leaveRoom())) return;
    if (state === 'running') startTest(false); // fon rejimida yozuv to'xtatiladi
    stopTicker();
    document.body.classList.remove('typing');
    section('train');
    train.open();
  };
  // Natija ekranidan: eng ko'p xato qilingan tugmalardan Chiniqmoqda shaxsiy mashq
  practiceWeak = async () => {
    const keys = weakKeys(lastResult?.res.errList || []);
    if (!keys.length) return;
    // kirill harflari bo'lsa ruscha so'zlar, aks holda matn tilidagi so'zlar (ruscha matn tanlangan bo'lsa inglizcha)
    const cyrillic = keys.some((k) => /\p{Script=Cyrillic}/u.test(k));
    const wanted = cyrillic ? 'ru' : S.lang === 'ru' ? 'en' : S.lang;
    // so'zlar yuklanmasa (internet uzilgan) mashq harf namunalarining o'zi bilan ochiladi
    const words = await ensureLang(meta.languages.some((l) => l.id === wanted) ? wanted : S.lang).then((d) => d.words, () => []);
    if (state !== 'result' || current !== 'practice' || rooms.isActive()) return; // shu orada boshqa joyga o'tilgan
    document.body.classList.remove('typing');
    section('train');
    train.startWeak(keys, words);
  };
  rooms = initRooms({
    S,
    meta,
    hooks: {
      saveSettings: () => { saveSettings(S); renderUser(); me.setName(displayName()); me.setSkin(skinId()); },
      onEnter: () => { closeTrain(); stopTicker(); document.body.classList.remove('typing'); section('compete'); },
      onExit: () => { section('practice'); startTest(true); },
    },
  });
  // til almashganda butun sahifa qayta tarjima qilinadi
  mountLangSwitch($('lang-switch'));
  onLangChange(() => {
    applyI18n();
    section(current);
    me.setName(displayName());
    panels.render(S);
    refreshSettings();
    train.relang();
    renderUser();
    renderMeta();
    shownWords = -1;
    updateWords();
    if (state === 'result') renderResultScreen();
    rooms.relang();
  });
  $('btn-multi').addEventListener('click', () => rooms.open());
  $('nav-solo').addEventListener('click', async () => { if (await leaveRoom()) closeTrain(); });
  $('nav-train').addEventListener('click', openTrain);
  // logotip sahifani yangilaydi: xonada turganda buning o'rniga oddiy (so'raladigan) chiqish ishlaydi
  document.querySelector('.brand').addEventListener('click', (e) => {
    if (!rooms.isActive()) return;
    e.preventDefault();
    leaveRoom();
  });
  $('btn-settings').addEventListener('click', () => openSettings({ getS: () => S, languages: meta.languages, on: { change } }));
  $('user-chip').addEventListener('click', () => profileModal());
  // havola orqali kirgan o'quvchi yoki sahifasi yangilangan o'yinchi to'g'ri xonaga tushadi
  if (rooms.hashCode() || rooms.hasSession()) rooms.open();
  window.addEventListener('hashchange', () => { if (rooms.hashCode()) rooms.open(); });

  document.addEventListener('keydown', onKeyDown);
  // yopishtirish (paste) va nusxalash o'yin vaqtida bloklanadi
  for (const ev of ['paste', 'copy', 'cut', 'drop']) {
    document.addEventListener(ev, (e) => { if (!isModalOpen()) e.preventDefault(); });
  }
  // sichqoncha qimirlasa panel qaytadi
  document.addEventListener('mousemove', () => document.body.classList.remove('typing'));
  // tugma bosilgach fokus ketadi — Space/Enter tugmani qayta bosmasin
  document.addEventListener('click', (e) => { e.target.closest?.('button')?.blur(); });
  let resizeTimer;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(relayout, 100); });

  if (!S.skin) profileModal(true); // birinchi kirish: qurtini tanlaydi
}

init();
